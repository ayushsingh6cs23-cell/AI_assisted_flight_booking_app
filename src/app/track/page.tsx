import type { Metadata } from "next";
import { Navigation } from "lucide-react";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata: Metadata = { title: "Track a flight" };

export default function Page() {
  return <ComingSoon icon={Navigation} title="Live flight tracking is on its way" text="Enter a PNR or flight number to watch your plane move on a live map." />;
}
