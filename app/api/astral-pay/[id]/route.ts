import { z } from "zod";
import { settleCheckout } from "@/lib/astral-checkout";
import { verifyAstralEvent } from "@/lib/astral-pay";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const key = process.env.ASTRAL_PAY_CALLBACK_KEY;
  if (!key) return new Response(null, { status: 503 });
  const event = verifyAstralEvent(await request.text(), request.headers, key);
  if (!event) return new Response(null, { status: 401 });
  if (!(await settleCheckout(id, event)))
    return new Response(null, { status: 409 });
  return new Response(null, { status: 204 });
}
