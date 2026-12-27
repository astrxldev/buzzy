"use client";

import { useProgress } from "@bprogress/next";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { useTransition } from "react";
import { toast } from "sonner";
import { Submitting } from "@/components/queue-submit-button";
import { submitEndgame } from "./api";

export function EndgameFormWrapper({ ...props }: React.ComponentProps<"form">) {
  const router = useRouter();
  const { start, stop } = useProgress();
  const [pending, startTransition] = useTransition();

  async function submit(data: FormData) {
    start();
    try {
      posthog.capture("rubgram_registration_submitted");
      const result = await submitEndgame(data);
      if (typeof result === "string") {
        toast.error(result);
        return;
      }
      router.replace("/rubgram");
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
