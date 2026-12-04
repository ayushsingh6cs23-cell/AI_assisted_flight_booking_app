"use client"; // error boundaries must be client components

import Link from "next/link";
import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

/** Friendly fallback for any unexpected runtime error in a page. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-coral-50 text-coral">
        <TriangleAlert className="h-7 w-7" />
      </span>
      <h1 className="mt-5 text-xl font-bold">Something went wrong on this page</h1>
      <p className="mt-2 text-sm text-muted">Your bookings and wallet are safe. Try again, or head back home.</p>
      <div className="mt-6 flex gap-3">
        <button onClick={() => retry()} className="btn-primary">
          <RotateCcw className="h-4 w-4" /> Try again
        </button>
        <Link href="/" className="btn-ghost">
          Go home
        </Link>
      </div>
    </div>
  );
}
