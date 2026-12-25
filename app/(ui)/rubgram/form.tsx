"use client";

import { useProgress } from "@bprogress/next";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { useTransition } from "react";
import { toast } from "sonner";
import { Submitting } from "@/components/queue-submit-button";
import { submitEndgame, submitEndgamePayment } from "./api";

export function EndgameFormWrapper({
  type,
  ...props
}: React.ComponentProps<"form"> & { type: "registration" | "payment" }) {
  const router = useRouter();
  const { start, stop } = useProgress();
  const [pending, startTransition] = useTransition();

  async function submit(data: FormData) {
    start();
    try {
      posthog.capture(
        type === "registration"
          ? "rubgram_registration_submitted"
          : "rubgram_payment_submitted",
      );
      const result = await (type === "registration"
        ? submitEndgame(data)
        : submitEndgamePayment(data));
      if (typeof result === "string") {
        toast.error(result);
        return;
      }
      if (type === "registration") router.replace("/rubgram");
      else router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      stop();
    }
  }

  return (
    <Submitting value={pending}>
      <form
        {...props}
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          const data = new FormData(event.currentTarget);
          startTransition(() => submit(data));
        }}
      />
    </Submitting>
  );
}
