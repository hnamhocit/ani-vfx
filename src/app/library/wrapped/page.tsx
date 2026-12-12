import type { Metadata } from "next";
import { WrappedClient } from "@/components/library/WrappedClient";

export const metadata: Metadata = { title: "Thống kê thư viện" };

export default function WrappedPage() {
  return <WrappedClient />;
}
