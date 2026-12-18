"use client";

import { useState } from "react";
import { DONATION_WALLET, NETWORK_LABEL, SOLANA_NETWORK } from "../lib/solana/config";
import { explorerAddressUrl } from "../lib/solana";
import { useToast } from "./Toast";

export function NetworkBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/5 px-2.5 py-1 font-mono text-[11px] tracking-wider text-cyan-300 ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
      {NETWORK_LABEL}
    </span>
  );
}

export function DonationWallet({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(DONATION_WALLET);
      setCopied(true);
      toast("Donation wallet address copied", "success", DONATION_WALLET);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Copy failed — please copy the address manually", "error");
    }
  }

  return (
    <div className={`rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] ${compact ? "p-3" : "p-4"} ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-emerald-200">Support DEXVAULT · Donate SOL</div>
        <NetworkBadge />
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-white/50">
        Send SOL on {SOLANA_NETWORK} to the DEXVAULT donation wallet:
      </p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
        <a
          href={explorerAddressUrl(DONATION_WALLET)}
          target="_blank"
          rel="noreferrer"
          className="flex-1 break-all rounded-lg bg-black/40 px-3 py-2 font-mono text-[11px] text-emerald-300 hover:underline sm:text-xs"
          title="View on Solana Explorer"
        >
          {DONATION_WALLET}
        </a>
        <button
          type="button"
          onClick={copyAddress}
          className="btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 text-xs"
          aria-label="Copy donation wallet address"
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
    </div>
  );
}
