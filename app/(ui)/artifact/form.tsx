"use client";

import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Submitting } from "@/components/queue-submit-button";
import { checkEnkaStatus, submitArtifact } from "@/lib/api";
import { shared } from "@/lib/comms";

export function ArtifactFormWrapper({
  edit,
  enka,
  ...props
}: React.ComponentProps<"form"> & {
  edit?: { sub: string; token: string };
  enka: boolean;
}) {
  const router = useRouter();
  const [, setDialog] = shared.state("warning");
  const [, setWarningUid] = shared.state("warning.uid");
  const [warningSrc, setWarningSrc] = shared.state("warning.src");
  const held = useRef<FormData | null>(null);
  const [pending, startTransition] = useTransition();

  shared.signal("warningSolved", () => {
    if (held.current && warningSrc === "submit") submit(held.current, false);
  });

  function submit(data: FormData, doCheck: boolean) {
    held.current = null;
    startTransition(async () => {
      try {
        const character = data.get("character")?.toString();
        if (enka && doCheck) {
          const uid = data.get("uid")?.toString() ?? "";
          const warning = await checkEnkaStatus(uid, character ?? "");
          if (warning) {
            held.current = data;
            setWarningUid(uid);
            setWarningSrc("submit");
            setDialog(warning);
            return;
          }
        }
        posthog.capture("artifact_submitted", { character, is_edit: !!edit });
        const result = await submitArtifact(data, edit);
        if (typeof result === "string") {
          toast.error(result);
          return;
        }
        if (edit) router.replace("/artifact");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error));
      }
    });
  }

  return (
    <Submitting value={pending}>
      <form
        {...props}
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending) submit(new FormData(event.currentTarget), true);
        }}
      />
    </Submitting>
  );
}
