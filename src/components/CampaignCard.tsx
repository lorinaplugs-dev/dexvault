"use client";

import Link from "next/link";
import type { Campaign } from "../lib/types";
import { useStore } from "../lib/store";
import { contributorsOf, formatSol, raisedOf, statusOf } from "../lib/logic";
import { shortenAddress } from "../lib/solana";
import { CampaignArt, Countdown, ProgressBar, StatusBadge } from "./ui";

export function campaignHref(id: string) {
  return `/campaign?id=${encodeURIComponent(id)}`;
}

export function CampaignCard({ campaign }: { campaign: Campaign }) {
  const { state, now } = useStore();
  const raised = raisedOf(campaign, state.contributions);
  const pct = campaign.goalSol > 0 ? (raised / campaign.goalSol) * 100 : 0;
  const status = statusOf(campaign, state.contributions, now);
  const contributors = contributorsOf(campaign, state.contributions);

  return (
    <Link href={campaignHref(campaign.id)} className="card card-hover flex flex-col overflow-hidden">
      <div className="relative">
        <CampaignArt campaign={campaign} className="h-32" />
        <div className="absolute left-3 top-3">
          <StatusBadge status={status} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="line-clamp-1 text-base font-semibold">{campaign.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-white/50">{campaign.tagline}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/40">
          <span>by</span>
          <span className="font-mono text-white/60">{shortenAddress(campaign.creator, 4)}</span>
        </div>
        <div className="mt-auto space-y-2">
          <div className="flex items-baseline justify-between text-sm">
            <span>
              <span className="font-semibold text-emerald-300">{formatSol(raised)}</span>
              <span className="text-white/40"> / {formatSol(campaign.goalSol)} SOL</span>
            </span>
            <span className="font-mono text-xs text-white/70">{Math.round(pct)}%</span>
          </div>
          <ProgressBar value={pct} status={status} />
          <div className="flex items-center justify-between pt-1 text-xs text-white/50">
            <span>
              {contributors} contributor{contributors === 1 ? "" : "s"}
            </span>
            <span className="inline-flex items-center gap-1 font-mono">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <Countdown campaign={campaign} />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
