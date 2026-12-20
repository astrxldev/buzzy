import { Dice5, PlusIcon, Trash2 } from "lucide-react";
import Link from "next/link";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { SidebarHeader } from "@/components/ui/sidebar";
import { CalendarButton } from "./client";

export function QueueAdminToolbar({
  basePath,
  randomAction,
  wipeAction,
  wipeDescription,
}: {
  basePath: "/rubgram/admin" | "/gacha/admin";
  randomAction: () => Promise<unknown>;
  wipeAction: () => Promise<unknown>;
  wipeDescription: string;
}) {
  return (
    <SidebarHeader>
      <div className="flex items-center justify-between">
        <b>Admin</b>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" className="size-8" asChild>
            <Link href={`${basePath}/manual`} aria-label="เพิ่มคิว">
              <PlusIcon size={24} className="size-6" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={randomAction}
            aria-label="สุ่มคิว"
          >
            <Dice5 size={24} className="size-6" />
          </Button>
          <CalendarButton href={`${basePath}/calendar`} />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="ล้างคิว"
              >
                <Trash2 size={24} className="size-6 text-red-500" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="z-101">
              <AlertDialogHeader>
                <AlertDialogTitle>คุณมั่นใจที่จะล้างข้อมูลทั้งหมดใช่ไหม?</AlertDialogTitle>
                <AlertDialogDescription>
                  {wipeDescription}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
                <AlertDialogAction onClick={wipeAction}>
                  ดำเนินการต่อ
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </SidebarHeader>
  );
}
