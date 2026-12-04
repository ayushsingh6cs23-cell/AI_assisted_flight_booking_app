import type { Metadata } from "next";
import { TicketClient } from "@/components/trips/TicketClient";

export const metadata: Metadata = { title: "Boarding pass" };

export default async function TicketPage(props: PageProps<"/trips/[pnr]">) {
  const { pnr } = await props.params;
  const sp = await props.searchParams;
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      <TicketClient pnr={pnr.toUpperCase()} justBooked={sp.new === "1"} />
    </div>
  );
}
