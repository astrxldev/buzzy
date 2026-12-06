import { ManualQueueModal } from "../../../../rubgram/admin/manual-modal";
import { redirect } from "next/navigation";
import { getDiscordUsers } from "@/app/api/discord/users/api";
import { FormInput } from "@/components/form";
import { QueueServerSelect } from "@/components/queue-server-select";
import { Input } from "@/components/ui/input";
import { revalidatePath } from "next/cache";
import { adminCheck } from "@/lib/auth";
import { db } from "@/lib/db";
import { endgameDiscord, endgameServer, gachaEntries } from "@/lib/db/schema";
import { sse } from "@/lib/db/sse-endpoints";
import { UserSelect } from "../../../../rubgram/admin/@modal/manual/client";
import { GachaCharacterPicker } from "../../../character-picker";
import { getCharacterOptions } from "@/lib/character-options";
import { getCharacterSelection } from "../../../catalog";
import { MAX_ROLL_COUNT, readRollCount } from "../../../roll-count";

async function submit(data: FormData) {
  "use server";
  if (!(await adminCheck())) throw new Error("Unauthorized");
  const name = data.get("name");
  const user = data.get("discord");
  const server = endgameServer.enumValues.find(
    (value) => value === data.get("server"),
  );
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 32 ||
    typeof user !== "string" ||
    !/^\d{17,20}$/.test(user) ||
    !server
  ) {
    return { error: "กรุณาตรวจสอบชื่อ เซิร์ฟเวอร์ และผู้ใช้ Discord" };
  }
  const rollCount = readRollCount(data);
  if (rollCount === undefined)
    return { error: "กรุณากรอกจำนวนโรลเป็นจำนวนเต็มบวก" };

  const selection = await getCharacterSelection(data);
  if (typeof selection === "string") return { error: selection };
  const member = (await getDiscordUsers()).find(({ uid }) => uid === user);
  if (!member) return { error: "ไม่พบผู้ใช้ Discord" };

  const [entry] = await db.transaction(async (tx) => {
    await tx.insert(endgameDiscord).values(member).onConflictDoNothing();
    return tx
      .insert(gachaEntries)
      .values({
        name: name.trim(),
        user,
        server,
        rollCount,
        ...selection,
      })
      .onConflictDoNothing()
      .returning({ ticket: gachaEntries.ticket });
  });
  if (!entry) return { error: "บัญชีนี้มีคิวที่รออยู่แล้ว" };
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
  return { toast: "Submission added successfully.", close: true };
}

export default async function GachaManualCreateModal() {
  if (!(await adminCheck())) redirect("/login?next=%2Fgacha%2Fadmin%2Fmanual");
  const characterOptions = await getCharacterOptions();

  return (
    <ManualQueueModal id="gacha-create" onSubmit={submit}>
      <FormInput name="name" label="Name">
        <Input placeholder="Dreamgineer" maxLength={32} autoFocus />
      </FormInput>
      <FormInput name="character" label="ตัวละคร">
        <GachaCharacterPicker options={characterOptions} />
      </FormInput>
      <FormInput name="server">
        <QueueServerSelect />
      </FormInput>
      <FormInput name="rollCount" label="จำนวนโรล (ไม่บังคับ)">
        <Input type="number" min={1} max={MAX_ROLL_COUNT} step={1} />
      </FormInput>
      <FormInput name="discord" label="User">
        <UserSelect />
      </FormInput>
    </ManualQueueModal>
  );
}
