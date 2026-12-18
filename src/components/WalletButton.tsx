"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { shortenAddress } from "../lib/solana";
import { formatSol } from "../lib/logic";
import { useToast } from "./Toast";
import { NetworkBadge, DonationWallet } from "./DonationWallet";

export function WalletButton() {
  const { connected, connecting, connect, disconnect, address, balance, hydrated } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!hydrated) {
    return <div className="h-10 w-36 rounded-lg bg-white/5 animate-pulse" />;
  }

  if (!connected) {
    return (
      <button
        onClick={async () => {
          await connect();
          toast("Phantom connected (simulated demo wallet)", "success");
        }}
        disabled={connecting}
        className="btn-primary inline-flex h-10 items-center gap-2 rounded-lg px-3 sm:px-4 text-sm"
      >
        <PhantomIcon />
        {connecting ? "Connecting…" : "Connect Phantom"}
      </button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10f0a0]" />
        <span className="font-mono text-emerald-300">{formatSol(balance, 3)} SOL</span>
        <span className="hidden sm:inline text-white/30">|</span>
        <span className="hidden sm:inline font-mono">{shortenAddress(address)}</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-72 card p-4 shadow-2xl z-50 bg-[#0a0f17]">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-white/50">
            <PhantomIcon /> Simulated Phantom
            <span className="ml-auto"><NetworkBadge /></span>
          </div>
          <div className="mt-3 text-2xl font-semibold">
            {formatSol(balance, 4)} <span className="text-sm text-white/50">SOL</span>
          </div>
          <div className="mt-3 rounded-lg bg-black/40 p-2 font-mono text-xs break-all text-white/80">{address}</div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              className="btn-ghost rounded-lg px-3 py-2 text-xs"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(address);
                  toast("Address copied", "info");
                } catch {
                  toast("Copy failed", "error");
                }
              }}
            >
              Copy address
            </button>
            <button
              className="rounded-lg border border-rose-400/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10"
              onClick={async () => {
                await disconnect();
                setOpen(false);
                toast("Wallet disconnected", "info");
              }}
            >
              Disconnect
            </button>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-white/40">
            Demo mode: no real transactions are signed. Balances are simulated in your browser.
          </p>
          <DonationWallet compact className="mt-3" />
        </div>
      )}
    </div>
  );
}

export function PhantomIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="64" cy="64" r="64" fill="#ab9ff2" />
      <path
        d="M110 64.7c0 22.5-18.3 40.8-40.8 40.8-17.6 0-28.4-9.2-36.3-19.8-1.6-2.1-4.4-1.4-4.9 1.2l-.9 5.1c-.7 3.8-4 6.5-7.9 6.5h-4.6c-4.5 0-8-3.9-7.5-8.4C10.6 60.3 26.3 24 64.4 24 90 24 110 42.5 110 64.7Z"
        fill="#fff"
      />
      <ellipse cx="52" cy="62" rx="6" ry="8" fill="#4b3f9e" />
      <ellipse cx="74" cy="62" rx="6" ry="8" fill="#4b3f9e" />
    </svg>
  );
}
