import { sql } from "drizzle-orm";
import { CircleX, QrCodeIcon, SendIcon } from "lucide-react";
import z from "zod";
import { th } from "zod/v4/locales";
import TruemoneyIcon from "#/assets/tmn.webp";
import Cropper from "@/components/cropper";
import {
  FormAction,
  FormChoice,
  FormIf,
  FormInput,
  FormProvider,
  FormTab,
  FormWrapper,
} from "@/components/form";
import { type FormSubmitResult, formParse } from "@/components/form-submit";
import Image from "@/components/image";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { AnimatedTestimonials } from "@/components/ui/animated-testimonials";
import { getArtifactConfig } from "@/lib/api";
import { uidRegex } from "@/lib/const";
import { db } from "@/lib/db";
import { redis } from "@/lib/db/redis";
import { donations, endgameSlips, submissions } from "@/lib/db/schema";
import { sse } from "@/lib/db/sse-endpoints";
import {
  type DonationSound,
  prepareDonationSound,
  storeDonationSound,
} from "@/lib/donation-sound";
import { checkSlip } from "@/lib/payment";
import { getPostHogClient } from "@/lib/posthog-server";
import { adminCheck } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { SlipUpload } from "../rubgram/admin/@modal/manual/client";
import { DownloadButton } from "../rubgram/client";
import { DynamicPPQR } from "./ppqr";
import { DonationAmountInput, DonationSoundField } from "./sound-upload";

const { TMN_DEST_PHONE_NUM, SASTIFY_API_PRIVKEY } = process.env as Record<
  string,
  string
>;

type SastifyApiResponse =
  | {
      success: true;
      data: {
        amount: number;
        status: "SUCCESS";
      };
    }
  | {
      success: false;
      code?: string | number;
      message: string;
    };

z.config(th());

//#region Schema
const Schema = z
  .object({
    name: z.string().max(50, "ชื่อยาวสุด 50 ตัวอักษร").default("Anonymous"),
    message: z.string().max(500, "ข้อความยาวสุด 200 ตัวอักษร").default(""),
    amount: z.coerce
      .number("จำนวนต้องเป็นตัวเลข")
      .min(1, "โดเนทขั้นต่ำ 1 บาท")
      .max(100000, "โดเนทได้ไม่เกิน 1 แสนบาท"),
    image: z.file().optional(),
    sound: z.file().optional(),
  })
  .and(
    z.discriminatedUnion(
      "type",
      [
        z.object({
          type: z.literal("tmn"),
          link: z.httpUrl("ใส่ลิ้งค์อั่งเปา TrueMoney ก่อน"),
        }),
        z.object({
          type: z.literal("pp"),
          slip: z.file("อัพโหลดสลิปโอนเงินด้วย"),
        }),
        z.object({
          type: z.literal("manual"),
          sendAlert: z.enum(["true", "false"]).optional(),
        }),
      ],
      // impossible but edge case
      "internal: ประเภท donate ไม่ถูกต้อง",
    ),
  )
  .and(
    z.discriminatedUnion("artifact", [
      z.object({
        artifact: z.literal("false").optional(),
      }),
      z.object({
        artifact: z.literal("true"),
        uid: z
          .string("ใส่ UID สำหรับการดูแฟกต์ด้วย")
          .regex(uidRegex, "รูปแบบ UID ไม่ถูกต้อง"),
      }),
    ]),
  );

export default async function DonationForm({
  manual = false,
}: {
  manual?: boolean;
}) {
  if (manual && !(await adminCheck())) throw new Error("Unauthorized");
  //#region Server Data Load
  const artifactConfig = await getArtifactConfig();
  //#region Submit Handler
  async function submit(data: FormData): Promise<FormSubmitResult> {
    "use server";
    if (manual) {
      if (!(await adminCheck())) throw new Error("Unauthorized");
    }
    if (data.getAll("type").length > 1) {
      return {
        error: { where: "type", what: "เลือกวิธีการชำระเงินได้เพียงรายการเดียว" },
      };
    }
    if (manual) {
      data.set("type", "manual");
    }
    const { $, error } = formParse(Schema, data);
    if (error) return { error };
    if (!manual && $.type === "manual") throw new Error("Unauthorized");

    let preparedSound: DonationSound | null;
    try {
      preparedSound = await prepareDonationSound($.sound, $.amount);
    } catch (error) {
      return {
        error: {
          where: "sound",
          what: error instanceof Error ? error.message : "เสียงไม่ถูกต้อง",
        },
      };
    }

    const ph = getPostHogClient();
    const distinctId = crypto.randomUUID();

    const uid =
      $.artifact === "true"
        ? $.uid
        : $.artifact === "false"
          ? $.message.match(/\b(?:[0-35-9]|18)\d{8}\b/)?.[0]
          : undefined;
    const sendAlert =
      $.amount >= 10 && ($.type !== "manual" || $.sendAlert === "true");

    const result = await db.transaction(async (tx) => {
      if ($.type === "pp") {
        const arrayBuffer = await $.slip.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const processed = await checkSlip(buffer, $.slip.type, $.amount);
        if (!processed.success) {
          ph.capture({
            distinctId,
            event: "donation_slip_check_failed",
            properties: {
              amount: $.amount,
              code: processed.code,
              message: processed.message,
            },
          });
          return {
            error: {
              where: "slip",
              what: `${processed.code}: ${processed.message}`,
            },
          };
        }
        const [check] = await tx
          .insert(endgameSlips)
          .values({
            slip: buffer,
            amount: $.amount.toString(),
            data: processed,
            ref: processed.data.transRef,
          })
          .returning({ id: endgameSlips.id })
          .catch((e) => {
            console.log(e);
            return [{ id: "conflict" }];
          });
        if (check.id === "conflict") {
          ph.capture({
            distinctId,
            event: "donation_slip_conflict",
            properties: { amount: $.amount },
          });
          return { error: { where: "slip", what: "สลิปนี้ถูกใช้ไปแล้ว" } };
        }
      } else if ($.type === "tmn") {
        const res: SastifyApiResponse = await fetch(
          "https://api.sastify.xyz/v1/gateway/tmn",
          {
            method: "POST",
            headers: {
              authorization: `Bearer ${SASTIFY_API_PRIVKEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              amount: $.amount,
              phone_number: TMN_DEST_PHONE_NUM,
              voucher_url: $.link,
            }),
            signal: AbortSignal.timeout(30_000),
          },
        )
          .then((r) => r.json())
          .catch((e) => e);
        if (!res.success) {
          ph.capture({
            distinctId,
            event: "donation_payment_failed",
            properties: { amount: $.amount, message: res.message },
          });
          return { error: { where: "link", what: res.message } };
        }
      }

      const { name, amount, message, image } = $;

      const downscaled = image
        ? await new Bun.Image(await image.arrayBuffer())
            .resize(512, 512)
            .webp()
            .toBuffer()
        : undefined;

      const sound = await storeDonationSound(redis, preparedSound);
      const [donation] = await tx
        .insert(donations)
        .values({
          name,
          amount,
          message,
          image: downscaled,
          sound,
          method: $.type === "manual" ? undefined : $.type,
          uid: uid || null,
          // dont send on screen if less than 10
          sent: !sendAlert,
          lastPing: new Date(),
        })
        .returning();
      if (uid) {
        await tx
          .insert(submissions)
          .values({
            name,
            comment: message,
            uid,
            queue: null as unknown as undefined,
          })
          .onConflictDoUpdate({
            target: submissions.uid,
            set: {
              comment: sql`${submissions.comment} || ${"\n"}::text || ${message}::text`,
              promoted: true,
            },
          });
      }
      return { donation };
    });
    if (result.error) return { error: result.error };
    const donation = result.donation;
    if (sendAlert) {
      sse.donate.pub("ping", {
        id: donation.id,
        name: donation.name,
        amount: donation.amount,
        message: donation.message ?? "",
        sound: donation.sound,
        image: donation.image
          ? `data:image/webp;base64,${donation.image.toString("base64")}`
          : undefined,
      });
    } else sse.donate.pub("update", null);
    if (manual) revalidatePath("/donate/admin");

    ph.capture({
      distinctId,
      event: manual ? "donation_admin_manual_create" : "donation_completed",
      properties: {
        amount: $.amount,
        payment_method: $.type === "manual" ? undefined : $.type,
        artifact: !!uid,
        has_image: !!$.image,
        on_screen: sendAlert,
      },
    });

    return { toast: "ส่งเรียบร้อย", reset: true, close: manual };
  }

  return (
    <FormProvider
      id={manual ? "donate-admin-manual" : "tip"}
      inDialog={manual}
      onSubmit={submit}
      values={manual ? { sendAlert: true } : undefined}
    >
      <section
        aria-label="ข้อมูลผู้โดเนท"
        className={
          manual
            ? "flex flex-col items-center gap-2 sm:flex-row sm:items-end"
            : "flex flex-col items-center gap-4 sm:flex-row sm:items-end"
        }
      >
        <FormInput name="image" className="w-fit">
          <Cropper />
        </FormInput>
        <div className="grid w-full grow gap-4 [&>label]:-mb-2">
          <FormInput name="name" label="ชื่อ" subLabel="ไม่จำเป็น">
            <Input placeholder="Anonymous" />
          </FormInput>
          <FormInput
            name="amount"
            label="จำนวนโดเนท"
            subLabel="ขึ้นจอขั้นต่ำ 10 บาท"
          >
            <DonationAmountInput placeholder="ขั้นต่ำ 1 บาท" />
          </FormInput>
        </div>
      </section>
      <FormInput name="message" label="ข้อความ" subLabel="สูงสุด 200 ตัวอักษร">
        <Textarea placeholder="ข้อความ" />
      </FormInput>
      <DonationSoundField />
      {(manual || !artifactConfig.locked) && (
        <>
          <FormInput name="artifact">
            <FormWrapper className="flex items-center gap-2">
              <Checkbox />
              ลัดคิวเสือกไอดีชาวบ้าน
            </FormWrapper>
          </FormInput>
          <FormIf artifact={true}>
            <FormInput name="uid" label="UID สำหรับเสือกไอดีชาวบ้าน">
              <Input placeholder="814006303" />
            </FormInput>
          </FormIf>
        </>
      )}
      {!manual && (
        <FormTab
          label="วิธีการโอนเงิน"
          name="type"
          tabs={[
            {
              label: (
                <span className="flex items-center gap-1">
                  <QrCodeIcon className="size-6" />
                  PromptPay
                </span>
              ),
              value: "pp",
            },
            {
              label: (
                <span className="flex items-center gap-1">
                  <Image
                    src={TruemoneyIcon}
                    alt="Truemoney"
                    className="h-6 w-12 object-cover"
                  />
                  TrueMoney
                </span>
              ),
              value: "tmn",
            },
          ]}
        >
          <FormChoice value="tmn">
            {artifactConfig.donateTruemoney ? (
              <FormInput name="link" label="ลิ้งค์อั่งเปา">
                <Input placeholder="https://gift.truemoney.com/campaign/?v=..." />
              </FormInput>
            ) : (
              <div className="flex gap-2">
                <CircleX className="text-red-500" />{" "}
                ขณะนี้การโอนเงินด้วยทรูมันนี่ใช้ไม่ได้ชั่วคราว
              </div>
            )}
          </FormChoice>
          <FormChoice value="pp">
            {artifactConfig.donatePromptpay ? (
              <div className="grid min-w-0 items-stretch gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(14rem,0.8fr)]">
                <div className="flex h-full min-w-0 flex-col gap-6">
                  <div className="grid min-w-0 items-center gap-6">
                  <div
                    className={
                      manual
                        ? "flex w-full gap-2 pb-2"
                        : "flex w-fit min-w-0 max-w-full items-center justify-center justify-self-center gap-4 rounded-xl border bg-card/50 p-6 sm:gap-6 sm:p-8"
                    }
                  >
                    <DynamicPPQR />
                    <div
                      className={
                        manual
                          ? "relative flex shrink-0 flex-col"
                          : "relative flex min-w-0 flex-col gap-1"
                      }
                    >
                      <span className="text-sm font-bold">บัญชีรับโดเนท</span>
                      <span className="text-sm text-muted-foreground">
                        ผู้รับ: นาย พัชรพล พลพันธุ์
                      </span>
                      <span className="text-sm text-muted-foreground">
                        บัญชี: xxx-x-x8666-x
                      </span>
                      <span className="text-sm text-muted-foreground">
                        เลขที่อ้างอิง: 004999056945438
                      </span>
                      <DownloadButton />
                    </div>
                  </div>
                  <section
                    aria-labelledby="mobile-banking-instructions"
                    className="flex min-w-0 flex-col gap-3 sm:hidden"
                  >
                    <h3
                      id="mobile-banking-instructions"
                      className="text-sm font-semibold"
                    >
                      วิธีโอนผ่านแอปธนาคารและแนบสลิป
                    </h3>
                    <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
                      <li>
                        ใส่จำนวนโดเนท แล้วกดดาวน์โหลด QR Code เพื่อบันทึกรูปลงมือถือ
                      </li>
                      <li>
                        เปิดแอปธนาคาร เลือกสแกน QR แล้วเลือกรูป QR Code ที่บันทึกไว้
                      </li>
                      <li>
                        ตรวจสอบชื่อผู้รับและยอดเงินก่อนยืนยันการโอน จากนั้นบันทึกสลิปที่มี QR
                        Code
                      </li>
                      <li>
                        กลับมาหน้านี้ แนบสลิปด้านล่าง แล้วกดโดเนท หากเปิดหน้านี้บนคอมพิวเตอร์
                        ให้กดอัพโหลดสลิปจากมือถือ
                      </li>
                    </ol>
                  </section>
                  </div>
                  <div className="min-w-0 rounded-xl border bg-card/50 p-4">
                    <h3 className="mb-3 text-sm font-semibold">
                      โอนและส่งสลิปยังไง?
                    </h3>
                    <AnimatedTestimonials
                      autoplay
                      compact
                      testimonials={[
                        {
                          name: "1. เตรียมยอดและ QR",
                          designation: "เริ่มจากเลือกจำนวนโดเนท",
                          quote:
                            "ใส่จำนวนเงินในฟอร์ม แล้วดาวน์โหลด QR Code เพื่อใช้สแกนจ่ายผ่านแอปธนาคาร",
                          src: "/donate_tutorial/input.webp",
                        },
                        {
                          name: "2. โอนผ่านธนาคาร",
                          designation: "เช็กข้อมูลก่อนยืนยัน",
                          quote:
                            "เปิดแอปธนาคาร เลือกสแกน QR จากรูป ตรวจชื่อผู้รับและยอดเงินให้ถูกต้องก่อนโอน",
                          src: "/donate_tutorial/pay.webp",
                        },
                        {
                          name: "3. แนบสลิป",
                          designation: "ยืนยันโดเนทให้เรียบร้อย",
                          quote:
                            "บันทึกสลิปหลังโอน กลับมาแนบในช่องอัพโหลด แล้วกดปุ่มโดเนทเพื่อส่งรายการ",
                          src: "/donate_tutorial/upload.webp",
                        },
                      ]}
                    />
                  </div>
                </div>
                <FormInput name="slip" label="แนบสลิป" className="min-w-0">
                  <SlipUpload variant="dropzone" className="flex-1" />
                </FormInput>
              </div>
            ) : (
              <div className="flex gap-2">
                <CircleX className="text-red-500" />{" "}
                ขณะนี้การโอนเงินด้วยพร้อมเพย์ใช้ไม่ได้ชั่วคราว
              </div>
            )}
          </FormChoice>
        </FormTab>
      )}
      {manual && (
        <FormInput
          name="sendAlert"
          label="ส่งแจ้งเตือนขึ้นจอทันที"
          subLabel="ขั้นต่ำ 10 บาท"
        >
          <Checkbox />
        </FormInput>
      )}
      <div className="flex justify-end">
        <Button asChild>
          <FormAction
            disabled
            type="submit"
            loading={
              <>
                <Spinner />
                กำลังโดเนท
              </>
            }
          >
            <SendIcon />
            โดเนท
          </FormAction>
        </Button>
      </div>
    </FormProvider>
  );
}
