"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "../../lib/store";
import { formatSol, goalMet, isEnded, raisedOf, statusOf, timeAgo } from "../../lib/logic";
import { explorerTxUrl, shortenAddress } from "../../lib/solana";
import { CampaignCard, campaignHref } from "../../components/CampaignCard";
import { ProgressBar, StatusBadge } from "../../components/ui";
import { useToast } from "../../components/Toast";

export default function DashboardPage() {
  const store = useStore();
  const { state, now, hydrated, connected, address } = store;
  const toast = useToast();
  const [tab, setTab] = useState<"backed" | "created">("backed");
  const t = now;

  const created = useMemo(() => state.campaigns.filter((c) => c.creator === address), [state.campaigns, address]);

  const backed = useMemo(() => {
    const map = new Map<string, { total: number; refunded: number; pending: number; last: number; refundTx?: string }>();
    for (const x of state.contributions) {
      if (x.wallet !== address) continue;
      const e = map.get(x.campaignId) ?? { total: 0, refunded: 0, pending: 0, last: 0 };
      e.total += x.amountSol;
      if (x.refunded) {
        e.refunded += x.amountSol;
        e.refundTx = x.refundTx;
      } else e.pending += x.amountSol;
      e.last = Math.max(e.last, x.timestamp);
      map.set(x.campaignId, e);
    }
    return [...map.entries()]
      .map(([id, e]) => ({ campaign: state.campaigns.find((c) => c.id === id), ...e }))
      .filter((r) => r.campaign)
      .sort((a, b) => b.last - a.last);
  }, [state, address]);

  const refundableRows = backed.filter(
    (r) => r.campaign && r.pending > 0 && !goalMet(r.campaign, state.contributions) && isEnded(r.campaign, t),
  );
  const claimable = created.filter((c) => goalMet(c, state.contributions) && !c.claimedAt);
  const totalBacked = backed.reduce((s, r) => s + r.total, 0);

  if (!hydrated) return <div className="mx-auto max-w-7xl px-4 py-16 text-white/40">Loading…</div>;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="font-mono text-xs text-cyan-300">{"// MY_ACTIVITY"}</div>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Dashboard</h1>

      {!connected ? (
        <div className="card mt-8 p-10 text-center">
          <h2 className="text-xl font-semibold">Connect your wallet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-white/50">
            Connect the simulated Phantom wallet to see campaigns you created, contributions you made, and any refunds or
            payouts you can claim.
          </p>
          <button onClick={() => store.connect()} disabled={store.connecting} className="btn-primary mt-6 rounded-lg px-6 py-2.5 text-sm">
            {store.connecting ? "Connecting…" : "Connect Phantom"}
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Wallet balance" value={`${formatSol(store.balance, 3)} SOL`} accent />
            <Tile label="Total contributed" value={`${formatSol(totalBacked, 3)} SOL`} />
            <Tile label="Campaigns backed" value={String(backed.length)} />
            <Tile label="Campaigns created" value={String(created.length)} />
          </div>
          <div className="mt-2 font-mono text-xs text-white/35 break-all">{address}</div>

          {(refundableRows.length > 0 || claimable.length > 0) && (
            <div className="card mt-6 border-amber-400/20 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Action needed</h2>
                  <p className="text-sm text-white/50">
                    {refundableRows.length} refund{refundableRows.length === 1 ? "" : "s"} available · {claimable.length} payout
                    {claimable.length === 1 ? "" : "s"} ready
                  </p>
                </div>
                {refundableRows.length > 0 && (
                  <button
                    className="btn-primary rounded-lg px-4 py-2 text-sm"
                    onClick={() => {
                      const res = store.refundAll();
                      if (res.ok) toast(`Refunded ${formatSol(res.amount ?? 0, 3)} SOL across ${res.count} campaign(s)`, "success");
                      else toast(res.error, "error");
                    }}
                  >
                    Refund all eligible
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="mt-8 flex gap-2">
            {(
              [
                ["backed", `Contributions (${backed.length})`],
                ["created", `Created (${created.length})`],
              ] as ["backed" | "created", string][]
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`rounded-lg border px-4 py-2 text-sm ${tab === k ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200" : "border-white/10 text-white/60"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "backed" && (
            <div className="mt-4 space-y-3">
              {backed.length === 0 && <Empty text="You haven't backed any campaigns yet." cta="Explore campaigns" />}
              {backed.map((r) => {
                const c = r.campaign!;
                const st = statusOf(c, state.contributions, t);
                const raised = raisedOf(c, state.contributions);
                const eligible = r.pending > 0 && !goalMet(c, state.contributions) && isEnded(c, t);
                return (
                  <div key={c.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={campaignHref(c.id)} className="font-semibold hover:text-emerald-300">
                          {c.title}
                        </Link>
                        <StatusBadge status={st} />
                      </div>
                      <div className="mt-2 max-w-md">
                        <ProgressBar value={(raised / c.goalSol) * 100} status={st} size="sm" />
                      </div>
                      <div className="mt-2 text-xs text-white/45">
                        You contributed <span className="text-emerald-300">{formatSol(r.total, 3)} SOL</span> · last {timeAgo(r.last, t)}
                        {r.refunded > 0 && (
                          <>
                            {" "}
                            · refunded {formatSol(r.refunded, 3)} SOL{" "}
                            {r.refundTx && (
                              <a className="font-mono text-amber-300 hover:underline" href={explorerTxUrl(r.refundTx)} target="_blank" rel="noreferrer">
                                {shortenAddress(r.refundTx, 4)}
                              </a>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {eligible && (
                        <button
                          className="btn-primary rounded-lg px-4 py-2 text-sm"
                          onClick={() => {
                            const res = store.refund(c.id);
                            if (res.ok) toast(`Refunded ${formatSol(res.amount ?? 0, 3)} SOL`, "success", res.tx);
                            else toast(res.error, "error");
                          }}
                        >
                          Refund {formatSol(r.pending, 3)} SOL
                        </button>
                      )}
                      <Link href={campaignHref(c.id)} className="btn-ghost rounded-lg px-4 py-2 text-sm">
                        View
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "created" && (
            <div className="mt-4">
              {created.length === 0 ? (
                <Empty text="You haven't launched a campaign with this wallet yet." cta="Create a campaign" href="/create" />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {created.map((c) => {
                    const ready = goalMet(c, state.contributions) && !c.claimedAt;
                    return (
                      <div key={c.id} className="flex flex-col gap-2">
                        <CampaignCard campaign={c} />
                        {ready && (
                          <button
                            className="btn-primary rounded-lg py-2.5 text-sm"
                            onClick={() => {
                              const res = store.claimFunds(c.id);
                              if (res.ok) toast(`Claimed ${formatSol(res.amount ?? 0, 3)} SOL payout`, "success", res.tx);
                              else toast(res.error, "error");
                            }}
                          >
                            Claim payout · {formatSol(raisedOf(c, state.contributions))} SOL
                          </button>
                        )}
                        {c.claimedAt && <div className="text-center text-xs text-violet-300">Payout claimed</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="card p-4">
      <div className="text-xs uppercase tracking-wider text-white/40">{label}</div>
      <div className={`mt-1.5 text-xl font-bold ${accent ? "text-gradient" : ""}`}>{value}</div>
    </div>
  );
}

function Empty({ text, cta, href = "/" }: { text: string; cta: string; href?: string }) {
  return (
    <div className="card p-10 text-center">
      <p className="text-white/50">{text}</p>
      <Link href={href} className="btn-ghost mt-4 inline-flex rounded-lg px-4 py-2 text-sm">
        {cta}
      </Link>
    </div>
  );
}
