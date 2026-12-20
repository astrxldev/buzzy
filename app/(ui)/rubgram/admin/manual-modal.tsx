import { PlusIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { FormAction, FormProvider } from "@/components/form";
import { ModalBase } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

export function ManualQueueModal({
  children,
  ...props
}: ComponentProps<typeof FormProvider>) {
  return (
    <ModalBase title="Create Submission">
      <FormProvider {...props}>
        {children}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button asChild>
            <FormAction
              type="submit"
              loading={
                <>
                  <Spinner /> Creating...
                </>
              }
            >
              <PlusIcon /> Create
            </FormAction>
          </Button>
        </DialogFooter>
      </FormProvider>
    </ModalBase>
  );
}
