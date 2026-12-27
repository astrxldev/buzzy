import { sql } from "drizzle-orm";
import { SendIcon } from "lucide-react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import z from "zod";
import { th } from "zod/v4/locales";
import Cropper from "@/components/cropper";
import {
  FormAction,
  FormIf,
  FormInput,
  FormProvider,
  FormWrapper,
} from "@/components/form";
import { type FormSubmitResult, formParse } from "@/components/form-submit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { getArtifactConfig } from "@/lib/api";
import { startCheckout } from "@/lib/astral-checkout";
import { adminCheck } from "@/lib/auth";
import { uidRegex } from "@/lib/const";
import { db } from "@/lib/db";
import { redis } from "@/lib/db/redis";
import { donations, submissions } from "@/lib/db/schema";
import { sse } from "@/lib/db/sse-endpoints";
import {
  type DonationSound,
  prepareDonationSound,
  storeDonationSound,
} from "@/lib/donation-sound";
import { getPostHogClient } from "@/lib/posthog-server";
import { DonationAmountInput, DonationSoundField } from "./sound-upload";

z.config(th());

//#region Schema
const Schema = z
  .object({
    name: z.string().max(50, "ชื่อยาวสุด 50 ตัวอักษร").default("Anonymous"),
    message: z.string().max(500, "ข้อความยาวสุด 200 ตัวอักษร").default(""),
    amount: z.coerce
      .number("จำนวนต้องเป็นตัวเลข")
      .min(10, "โดเนทขั้นต่ำ 10 บาท")
      .max(99999.99, "โดเนทได้ไม่เกิน 99,999.99 บาท"),
    image: z.file().optional(),
    sound: z.file().optional(),
    sendAlert: z.enum(["true", "false"]).optional(),
  })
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
  const checkoutId = crypto.randomUUID();
  //#region Submit Handler
  async function submit(data: FormData): Promise<FormSubmitResult> {
    "use server";
    if (manual) {
      if (!(await adminCheck())) throw new Error("Unauthorized");
    }
    const { $, error } = formParse(Schema, data);
    if (error) return { error };
    if (!manual && !(await getArtifactConfig()).donatePromptpay)
      return { error: "ขณะนี้พร้อมเพย์ใช้ไม่ได้ชั่วคราว" };
    if (Number($.amount.toFixed(2)) !== $.amount)
      return { error: { where: "amount", what: "ระบุทศนิยมไม่เกิน 2 ตำแหน่ง" } };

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
    const sendAlert = !manual || $.sendAlert === "true";
    const { name, amount, message, image } = $;
    const downscaled = image
      ? await new Bun.Image(await image.arrayBuffer())
          .resize(512, 512)
          .webp()
          .toBuffer()
      : undefined;
    const sound = await storeDonationSound(redis, preparedSound);

    if (!manual) {
      await startCheckout({
        id: checkoutId,
        kind: "donation",
        target: checkoutId,
        amount,
        deadline: new Date(Date.now() + 20 * 60_000),
        donation: {
          name,
          message,
          uid: uid ?? null,
          image: downscaled?.toString("base64") ?? null,
          sound: sound ?? null,
        },
      });
      redirect(`/donate/pay/${checkoutId}`);
    }

    const result = await db.transaction(async (tx) => {
      const [donation] = await tx
        .insert(donations)
        .values({
          name,
          amount,
          message,
          image: downscaled,
          sound,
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
      values={manual ? { sendAlert: true, amount: "10" } : { amount: "10" }}
    >
      <section
        aria-label="ข้อมูลผู้โดเนท"
        className={
          manual
            ? "flex flex-col items-center gap-2 sm:flex-row sm:items-end"
            : "flex items-center gap-3 sm:items-end sm:gap-4"
        }
      >
        <FormInput name="image" className="flex w-fit shrink-0">
          <Cropper />
        </FormInput>
        <div className="grid min-w-0 w-full grow gap-4">
          <FormInput name="name" label="ชื่อ" subLabel="ไม่จำเป็น">
            <Input placeholder="Anonymous" />
          </FormInput>
          <FormInput name="amount" label="จำนวนโดเนท" subLabel="ขั้นต่ำ 10 บาท">
            <DonationAmountInput
              type="number"
              min={10}
              step="any"
              inputMode="decimal"
              placeholder="ขั้นต่ำ 10 บาท"
            />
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
            {manual ? "โดเนท" : "สร้าง QR PromptPay"}
          </FormAction>
        </Button>
      </div>
    </FormProvider>
  );
}
