import { redirect } from "next/navigation";
import { adminCheck } from "@/lib/auth";
import { getRepairConfig } from "../../actions";
import { ServicesEditor } from "./client";

export const metadata = { title: "บริการซ่อมไอดี (แอดมิน)" };

export default async function RepairServicesPage() {
  if (!(await adminCheck()))
    redirect("/login?next=%2Frepair%2Fadmin%2Fservices");
  const { services } = await getRepairConfig();
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">รายการบริการและราคาต่อชั่วโมง</h1>
      <p className="text-sm text-muted-foreground">
        ลูกค้าเลือกบริการจากรายการนี้ ถ้ายังว่างอยู่ หน้า /repair จะไม่เปิดรับคิว
        รหัสเดิมที่บันทึกซ้ำจะเป็นการแก้ไข ตั๋วเก่าไม่เปลี่ยนราคา
      </p>
      <ServicesEditor services={services} />
    </div>
  );
}
