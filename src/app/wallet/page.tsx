import type { Metadata } from "next";
import { WalletClient } from "@/components/wallet/WalletClient";

export const metadata: Metadata = { title: "Wallet" };

export default function WalletPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">Wallet</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Add money, pay in one tap, get instant refunds and 2% cashback.</p>
      <WalletClient />
    </div>
  );
}
