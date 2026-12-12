import type { Metadata } from "next";
import { ScheduleClient } from "@/components/schedule/ScheduleClient";

export const metadata: Metadata = { title: "Lịch phát sóng tuần" };

export default function SchedulePage() {
  return <ScheduleClient />;
}
