import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "./primitives";

/** Placeholder for pages that are built in a later phase. */
export function ComingSoon({ icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <EmptyState icon={icon} title={title} action={<Link href="/" className="btn-primary">Search flights</Link>}>
        {text}
      </EmptyState>
    </div>
  );
}
