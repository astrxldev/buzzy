"use client";

import { createContext, use } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export const Submitting = createContext(false);

export function QueueSubmitButton({
  children,
  disabled,
  ...props
}: React.ComponentProps<typeof Button>) {
  const pending = use(Submitting);
  return (
    <Button
      {...props}
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
    >
      {pending ? <Spinner /> : children}
    </Button>
  );
}
