import type { Metadata } from "next";
import { Briefcase } from "lucide-react";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "My trips" };

export default function Page() {
  return <ComingSoon icon={Briefcase} title="My trips is on its way" text="Your bookings, e-tickets and boarding passes with QR codes will appear here." />;
}
