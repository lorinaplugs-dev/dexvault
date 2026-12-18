"use client";

import { useEffect, useState } from "react";
import type { Campaign, CampaignStatus } from "../lib/types";
import { formatCountdown, isEnded, STATUS_LABEL } from "../lib/logic";
import { useStore } from "../lib/store";

export function ProgressBar({ value, status, size = "md" }: { value: number; status?: CampaignStatus; size?: "sm" | "md" }) {
  const [w, setW] = useState(0);
  const pct = Math.max(0, Math.min(100, value));
  useEffect(() => {
    const t = setTimeout(() => setW(pct), 60);
    return () => clearTimeout(t);
  }, [pct]);
  const failed = status === "refundable" || status === "refunded";
  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/[0.07] ${size === "sm" ? "h-1.5" : "h-2.5"}`}>
      <div
        className={`progress-fill h-full rounded-full ${failed ? "!bg-none bg-gradient-to-r from-rose-500 to-amber-400" : ""}`}
        style={{
          width: `${w}%`,
          ...(failed ? { background: "linear-gradient(90deg,#f43f5e,#fbbf24)" } : {}),
        }}
      />
    </div>
  );
}

const STATUS_STYLE: Record<CampaignStatus, string> = {
  active: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  funded: "border-cyan-400/30 bg-cyan-400/10 text-cyan-300",
  claimed: "border-violet-400/30 bg-violet-400/10 text-violet-300",
  refundable: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  refunded: "border-white/15 bg-white/5 text-white/60",
};

export function StatusBadge({ status }: { status: CampaignStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${STATUS_STYLE[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Countdown({ campaign, className = "" }: { campaign: Campaign; className?: string }) {
  const { now } = useStore();
  if (!now) return <span className={className}>—</span>;
  if (isEnded(campaign, now)) return <span className={className}>Ended</span>;
  return <span className={className}>{formatCountdown(campaign.deadline - now)}</span>;
}

export function CampaignArt({ campaign, className = "" }: { campaign: Campaign; className?: string }) {
  const h = campaign.hue;
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(135deg, hsl(${h} 80% 18%), hsl(${(h + 50) % 360} 80% 10%) 60%, #05070d)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />
      <div
        className="absolute -right-8 -top-10 h-40 w-40 rounded-full blur-2xl"
        style={{ background: `hsl(${(h + 30) % 360} 90% 55% / 0.45)` }}
      />
      <div className="absolute bottom-3 left-4 font-mono text-[11px] uppercase tracking-[0.25em] text-white/70">
        {campaign.category}
      </div>
      <div className="absolute right-4 top-3 text-3xl font-black tracking-tight text-white/15">
        {campaign.title.slice(0, 2).toUpperCase()}
      </div>
    </div>
  );
}
