import type { Metadata } from "next";
import { TripsClient } from "@/components/trips/TripsClient";

export const metadata: Metadata = { title: "My trips" };

export default function TripsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">My trips</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Boarding passes, cancellations and refunds, all in one place.</p>
      <TripsClient />
    </div>
  );
}
