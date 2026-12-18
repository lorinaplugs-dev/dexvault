"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { CATEGORIES } from "../lib/types";
import { contributorsOf, formatSol, isEnded, raisedOf, statusOf } from "../lib/logic";
import { CampaignCard } from "../components/CampaignCard";

type StatusFilter = "all" | "active" | "funded" | "refundable";
type Sort = "trending" | "ending" | "funded";

export default function ExplorerPage() {
  const { state, now, hydrated } = useStore();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<Sort>("trending");

  const t = now || 0;

  const stats = useMemo(() => {
    const totalRaised = state.contributions.reduce((s, c) => s + c.amountSol, 0);
    const funded = state.campaigns.filter((c) => raisedOf(c, state.contributions) >= c.goalSol).length;
    const contributors = new Set(state.contributions.map((c) => c.wallet)).size;
    return { totalRaised, funded, contributors, campaigns: state.campaigns.length };
  }, [state]);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    const rows = state.campaigns
      .map((c) => {
        const raised = raisedOf(c, state.contributions);
        const st = statusOf(c, state.contributions, t);
        const recent = state.contributions
          .filter((x) => x.campaignId === c.id && t - x.timestamp < 3 * 86400_000)
          .reduce((s, x) => s + x.amountSol, 0);
        return { c, raised, st, recent, contributors: contributorsOf(c, state.contributions) };
      })
      .filter(({ c, st }) => {
        if (query && !`${c.title} ${c.tagline} ${c.description} ${c.category}`.toLowerCase().includes(query)) return false;
        if (category !== "All" && c.category !== category) return false;
        if (status === "active" && st !== "active") return false;
        if (status === "funded" && st !== "funded" && st !== "claimed") return false;
        if (status === "refundable" && st !== "refundable" && st !== "refunded") return false;
        return true;
      });

    rows.sort((a, b) => {
      if (sort === "funded") return b.raised - a.raised;
      if (sort === "ending") {
        const aEnd = isEnded(a.c, t) ? 1 : 0;
        const bEnd = isEnded(b.c, t) ? 1 : 0;
        if (aEnd !== bEnd) return aEnd - bEnd;
        return a.c.deadline - b.c.deadline;
      }
      return b.recent + b.contributors * 2 - (a.recent + a.contributors * 2);
    });
    return rows;
  }, [state, q, category, status, sort, t]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="grid gap-8 py-12 md:grid-cols-[1.3fr_1fr] md:items-center md:py-16">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1 font-mono text-xs text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> ESCROW PROTOCOL · SOLANA
          </div>
          <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Fund bold ideas.
            <br />
            <span className="text-gradient">Locked by escrow, freed by goals.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/60 sm:text-lg">
            Launch a campaign with a funding goal and deadline. Contributions sit in a program-derived escrow vault. Hit
            the goal and the creator claims; miss it and every contributor gets an automatic refund.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/create" className="btn-primary inline-flex h-11 items-center rounded-lg px-5 text-sm">
              Launch a campaign
            </Link>
            <a href="#campaigns" className="btn-ghost inline-flex h-11 items-center rounded-lg px-5 text-sm">
              Explore campaigns
            </a>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Total raised" value={`${formatSol(stats.totalRaised, 1)} SOL`} accent />
          <Stat label="Campaigns" value={String(stats.campaigns)} />
          <Stat label="Funded" value={String(stats.funded)} />
          <Stat label="Contributors" value={String(stats.contributors)} />
        </div>
      </section>

      <section id="campaigns" className="scroll-mt-20 pb-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              className="input pl-9"
              placeholder="Search campaigns, categories, keywords…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select className="input md:w-52" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select className="input md:w-44" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="trending">Trending</option>
            <option value="ending">Ending Soon</option>
            <option value="funded">Most Funded</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["active", "Active"],
              ["funded", "Funded"],
              ["refundable", "Refundable"],
            ] as [StatusFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setStatus(key)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                status === key
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200"
                  : "border-white/10 text-white/60 hover:border-white/25 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto self-center text-xs text-white/40">{hydrated ? `${list.length} campaigns` : ""}</span>
        </div>

        {!hydrated ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card h-72 animate-pulse" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="card mt-6 p-12 text-center text-white/50">No campaigns match these filters.</div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map(({ c }) => (
              <CampaignCard key={c.id} campaign={c} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 py-10 md:grid-cols-3">
        {[
          ["01", "Start a campaign", "Set a goal, deadline and milestones. DEXVAULT derives a dedicated escrow vault PDA for the campaign."],
          ["02", "Community contributes", "Backers send SOL into the vault. Every contribution is recorded with its wallet, amount and signature."],
          ["03", "Settle automatically", "Goal reached: the creator claims the vault. Deadline passed without the goal: contributors refund themselves from escrow."],
        ].map(([n, title, body]) => (
          <div key={n} className="card p-6">
            <div className="font-mono text-xs text-cyan-300">{n}</div>
            <h3 className="mt-2 font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/50">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="card p-5">
      <div className="text-xs uppercase tracking-wider text-white/40">{label}</div>
      <div className={`mt-2 text-2xl font-bold sm:text-3xl ${accent ? "text-gradient" : ""}`}>{value}</div>
    </div>
  );
}
