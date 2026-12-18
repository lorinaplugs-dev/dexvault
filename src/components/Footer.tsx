import Link from "next/link";
import { Logo } from "./Logo";
import { DonationWallet } from "./DonationWallet";
import { SOLANA_NETWORK } from "../lib/solana/config";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <DonationWallet className="mx-auto max-w-3xl" />
      </div>
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <Logo size={26} />
          <p className="max-w-md text-xs leading-relaxed text-white/40">
            Crowdfunding with escrow rules enforced by code. Reach the goal and funds unlock for the creator; miss it and
            contributors reclaim their SOL automatically.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/50">
          <Link href="/" className="hover:text-emerald-300">Explore</Link>
          <Link href="/create" className="hover:text-emerald-300">Create</Link>
          <Link href="/dashboard" className="hover:text-emerald-300">My Activity</Link>
        </div>
      </div>
      <div className="border-t border-white/[0.04] py-4 text-center font-mono text-[11px] text-white/30">
        © 2026 DEXVAULT · {SOLANA_NETWORK} · Prototype with simulated escrow · Campaign contributions are simulated
      </div>
    </footer>
  );
}
