import type { Metadata } from "next";
import { User } from "lucide-react";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return <ComingSoon icon={User} title="Saved travellers are coming soon" text="Manage the travellers SkyMate autofills into booking forms." />;
}
