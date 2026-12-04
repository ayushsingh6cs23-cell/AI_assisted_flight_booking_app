import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Wallet" };

export default function Page() {
  return <ComingSoon icon={Wallet} title="Your SkyMate wallet is on its way" text="Add money, pay for bookings, get refunds and see a ledger mapped to every PNR." />;
}
