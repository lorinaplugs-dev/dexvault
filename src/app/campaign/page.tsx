"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useStore } from "../../lib/store";
import {
  contributorsOf,
  formatSol,
  goalMet,
  isEnded,
  raisedOf,
  statusOf,
  timeAgo,
} from "../../lib/logic";
import { explorerAddressUrl, explorerTxUrl, shortenAddress } from "../../lib/solana";
import { CampaignArt, Countdown, ProgressBar, StatusBadge } from "../../components/ui";
import { useToast } from "../../components/Toast";
import { DonationWallet, NetworkBadge } from "../../components/DonationWallet";

export default function CampaignPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 text-white/40">Loading campaign…</div>}>
      <CampaignDetail />
    </Suspense>
  );
}

function CampaignDetail() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const store = useStore();
  const { state, now, hydrated } = store;
  const toast = useToast();
  const [amount, setAmount] = useState("1");
  const [busy, setBusy] = useState<string | null>(null);

  const campaign = state.campaigns.find((c) => c.id === id);
  const contributions = useMemo(
    () =>
      state.contributions
        .filter((c) => c.campaignId === id)
        .sort((a, b) => b.timestamp - a.timestamp),
    [state.contributions, id],
  );

  if (!hydrated) return <div className="mx-auto max-w-7xl px-4 py-16 text-white/40">Loading campaign…</div>;

  if (!campaign) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold">Campaign not found</h1>
        <p className="mt-2 text-white/50">It may have been created in another browser, or demo data was reset.</p>
        <Link href="/" className="btn-primary mt-6 inline-flex rounded-lg px-5 py-2.5 text-sm">
          Back to explorer
        </Link>
      </div>
    );
  }

  const t = now;
  const raised = raisedOf(campaign, state.contributions);
  const pct = campaign.goalSol > 0 ? (raised / campaign.goalSol) * 100 : 0;
  const status = statusOf(campaign, state.contributions, t);
  const met = goalMet(campaign, state.contributions);
  const ended = isEnded(campaign, t);
  const contributors = contributorsOf(campaign, state.contributions);
  const isCreator = store.connected && store.address === campaign.creator;
  const myContribs = contributions.filter((c) => c.wallet === store.address);
  const myRefundable = myContribs.filter((c) => !c.refunded).reduce((s, c) => s + c.amountSol, 0);
  const myRefunded = myContribs.filter((c) => c.refunded).reduce((s, c) => s + c.amountSol, 0);
  const myTotal = myContribs.reduce((s, c) => s + c.amountSol, 0);
  const canContribute = !ended && !met;
  const acceptingLabel = met ? "Goal reached" : ended ? "Campaign ended" : null;

  async function fakeDelay(key: string) {
    setBusy(key);
    await new Promise((r) => setTimeout(r, 700));
    setBusy(null);
  }

  async function onContribute() {
    if (!store.connected) {
      await store.connect();
      return;
    }
    await fakeDelay("contribute");
    const res = store.contribute(campaign!.id, Number(amount));
    if (res.ok) toast(`Contributed ${formatSol(Number(amount), 3)} SOL to escrow`, "success", res.tx);
    else toast(res.error, "error");
  }

  async function onRefund() {
    await fakeDelay("refund");
    const res = store.refund(campaign!.id);
    if (res.ok) toast(`Refunded ${formatSol(res.amount ?? 0, 3)} SOL to your wallet`, "success", res.tx);
    else toast(res.error, "error");
  }

  async function onClaim() {
    await fakeDelay("claim");
    const res = store.claimFunds(campaign!.id);
    if (res.ok) toast(`Claimed ${formatSol(res.amount ?? 0, 3)} SOL payout`, "success", res.tx);
    else toast(res.error, "error");
  }

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied`, "info");
    } catch {
      toast("Copy failed", "error");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm text-white/50 hover:text-emerald-300">
        ← Back to explorer
      </Link>

      {/* Demo controls */}
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-3 py-2 text-xs">
        <span className="font-mono uppercase tracking-wider text-white/35">Demo controls</span>
        {!ended && !campaign.simulatedEnd && (
          <button
            className="btn-ghost rounded-md px-2.5 py-1"
            onClick={() => {
              store.simulateDeadline(campaign.id);
              toast("Deadline simulated as passed", "info");
            }}
          >
            Simulate deadline passed
          </button>
        )}
        {campaign.simulatedEnd && now > 0 && now < campaign.deadline && (
          <button className="btn-ghost rounded-md px-2.5 py-1" onClick={() => store.undoSimulateDeadline(campaign.id)}>
            Undo deadline simulation
          </button>
        )}
        {!met && (
          <button
            className="btn-ghost rounded-md px-2.5 py-1"
            onClick={() => {
              store.simulateGoalMet(campaign.id);
              toast("Goal simulated as reached", "info");
            }}
          >
            Simulate goal reached
          </button>
        )}
        {met && !isCreator && (
          <button
            className="btn-ghost rounded-md px-2.5 py-1"
            onClick={() => copy(campaign.creator, "Creator address")}
            title="Payouts can only be claimed by the creator wallet"
          >
            Creator: {shortenAddress(campaign.creator)}
          </button>
        )}
        <button
          className="ml-auto rounded-md px-2.5 py-1 text-white/40 hover:text-white"
          onClick={() => {
            store.resetDemo();
            toast("Demo data reset", "info");
          }}
        >
          Reset demo data
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <div className="space-y-6">
          <div className="card overflow-hidden">
            <CampaignArt campaign={campaign} className="h-44 sm:h-56" />
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={status} />
                <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] text-white/50">{campaign.category}</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{campaign.title}</h1>
              <p className="mt-2 text-white/60">{campaign.tagline}</p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-white/45">
                <span>
                  Creator{" "}
                  <a className="font-mono text-cyan-300 hover:underline" href={explorerAddressUrl(campaign.creator)} target="_blank" rel="noreferrer">
                    {shortenAddress(campaign.creator, 5)}
                  </a>
                  {campaign.creator === store.address && <span className="ml-1 text-emerald-300">(you)</span>}
                </span>
                <span>Launched {new Date(campaign.createdAt).toLocaleDateString()}</span>
                <span>Deadline {new Date(campaign.deadline).toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="card p-5 sm:p-7">
            <h2 className="font-semibold">About this campaign</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-white/65">
              {campaign.description || "No description provided."}
            </p>
            {campaign.milestones.length > 0 && (
              <>
                <h3 className="mt-6 text-sm font-semibold text-white/80">Milestones & use of funds</h3>
                <ul className="mt-3 space-y-2">
                  {campaign.milestones.map((m, i) => (
                    <li key={i} className="flex items-center gap-3 rounded-lg bg-white/[0.03] px-3 py-2.5 text-sm">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/10 font-mono text-xs text-emerald-300">
                        {i + 1}
                      </span>
                      <span className="flex-1">{m.title}</span>
                      <span className="font-mono text-xs text-white/50">
                        {m.share}% · {formatSol((campaign.goalSol * m.share) / 100)} SOL
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="card p-5 sm:p-7">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Contribution history</h2>
              <span className="text-xs text-white/40">{contributions.length} transactions</span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-white/35">
                    <th className="pb-2 font-medium">Wallet</th>
                    <th className="pb-2 font-medium">Amount</th>
                    <th className="pb-2 font-medium">When</th>
                    <th className="pb-2 font-medium">Tx</th>
                    <th className="pb-2 font-medium">State</th>
                  </tr>
                </thead>
                <tbody>
                  {contributions.map((c) => (
                    <tr key={c.id} className="border-t border-white/[0.05]">
                      <td className="py-2.5 font-mono text-xs">
                        {shortenAddress(c.wallet, 4)}
                        {c.wallet === store.address && <span className="ml-1.5 text-emerald-300">(you)</span>}
                      </td>
                      <td className="py-2.5 font-semibold text-emerald-300">{formatSol(c.amountSol, 3)} SOL</td>
                      <td className="py-2.5 text-xs text-white/50">{timeAgo(c.timestamp, t)}</td>
                      <td className="py-2.5 font-mono text-xs">
                        <a className="text-cyan-300 hover:underline" href={explorerTxUrl(c.txHash)} target="_blank" rel="noreferrer">
                          {shortenAddress(c.txHash, 5)}
                        </a>
                        {c.refunded && c.refundTx && (
                          <div className="text-amber-300/80">
                            ↩{" "}
                            <a className="hover:underline" href={explorerTxUrl(c.refundTx)} target="_blank" rel="noreferrer">
                              {shortenAddress(c.refundTx, 5)}
                            </a>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-xs">
                        {c.refunded ? (
                          <span className="text-amber-300">Refunded</span>
                        ) : (
                          <span className="text-white/50">In escrow</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {contributions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-white/40">
                        No contributions yet. Be the first backer.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5 sm:p-6">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-bold text-gradient">{formatSol(raised)}</span>
                <span className="text-white/45"> / {formatSol(campaign.goalSol)} SOL</span>
              </div>
              <span className="font-mono text-sm">{Math.round(pct)}%</span>
            </div>
            <div className="mt-3">
              <ProgressBar value={pct} status={status} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-white/[0.03] p-3">
                <div className="text-xs text-white/40">Contributors</div>
                <div className="mt-0.5 font-semibold">{contributors}</div>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-3">
                <div className="text-xs text-white/40">{ended ? "Status" : "Time left"}</div>
                <div className="mt-0.5 font-mono font-semibold">
                  <Countdown campaign={campaign} />
                </div>
              </div>
            </div>

            {/* Escrow vault */}
            <div className="mt-4 rounded-lg border border-white/[0.06] bg-black/30 p-3">
              <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-2">
                <span className="text-xs text-white/40">Network</span>
                <NetworkBadge />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/40">Escrow vault PDA</span>
                <EscrowBadge status={status} />
              </div>
              <div className="mt-1.5 flex items-start gap-2">
                <a
                  href={explorerAddressUrl(campaign.escrowPda)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 break-all font-mono text-[11px] text-emerald-300 hover:underline"
                >
                  {campaign.escrowPda}
                </a>
                <button className="text-xs text-white/40 hover:text-white" onClick={() => copy(campaign.escrowPda, "Vault address")}>
                  copy
                </button>
              </div>
              {campaign.claimTx && (
                <div className="mt-2 text-[11px] text-white/45">
                  Payout tx:{" "}
                  <a className="font-mono text-violet-300 hover:underline" href={explorerTxUrl(campaign.claimTx)} target="_blank" rel="noreferrer">
                    {shortenAddress(campaign.claimTx, 6)}
                  </a>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-5 space-y-3">
              {canContribute && (
                <>
                  <div className="grid grid-cols-4 gap-2">
                    {[0.5, 1, 5, 10].map((p) => (
                      <button
                        key={p}
                        onClick={() => setAmount(String(p))}
                        className={`rounded-lg border py-2 text-xs font-medium ${
                          Number(amount) === p ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200" : "border-white/10 text-white/60 hover:text-white"
                        }`}
                      >
                        {p} SOL
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      className="input pr-12"
                      type="number"
                      min="0"
                      step="0.1"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Custom amount"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/40">SOL</span>
                  </div>
                  <button onClick={onContribute} disabled={busy !== null || store.connecting} className="btn-primary w-full rounded-lg py-3 text-sm">
                    {busy === "contribute"
                      ? "Confirming…"
                      : !store.connected
                        ? "Connect Phantom to contribute"
                        : `Contribute ${formatSol(Number(amount) || 0, 3)} SOL`}
                  </button>
                  {store.connected && (
                    <p className="text-center text-[11px] text-white/35">Balance: {formatSol(store.balance, 3)} SOL</p>
                  )}
                </>
              )}

              {!canContribute && acceptingLabel && (
                <div className="rounded-lg bg-white/[0.03] p-3 text-center text-xs text-white/50">{acceptingLabel} — contributions closed</div>
              )}

              {met && !campaign.claimedAt && (
                <div className="rounded-lg border border-cyan-400/20 bg-cyan-400/5 p-3">
                  <div className="text-sm font-medium text-cyan-200">Goal reached — vault ready for payout</div>
                  {isCreator ? (
                    <button onClick={onClaim} disabled={busy !== null} className="btn-primary mt-3 w-full rounded-lg py-2.5 text-sm">
                      {busy === "claim" ? "Claiming…" : `Claim ${formatSol(raised)} SOL payout`}
                    </button>
                  ) : (
                    <p className="mt-1 text-xs text-white/50">
                      Only the creator wallet ({shortenAddress(campaign.creator)}) can claim these funds.
                      {!store.connected && " Connect a wallet to continue."}
                    </p>
                  )}
                </div>
              )}
              {campaign.claimedAt && (
                <div className="rounded-lg border border-violet-400/20 bg-violet-400/5 p-3 text-sm text-violet-200">
                  Paid out to creator on {new Date(campaign.claimedAt).toLocaleDateString()}.
                </div>
              )}

              {!met && ended && (
                <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-3">
                  <div className="text-sm font-medium text-amber-200">Goal missed — escrow refunds are open</div>
                  {!store.connected ? (
                    <button onClick={() => store.connect()} className="btn-ghost mt-3 w-full rounded-lg py-2.5 text-sm">
                      Connect Phantom to check refund
                    </button>
                  ) : myRefundable > 0 ? (
                    <button onClick={onRefund} disabled={busy !== null} className="btn-primary mt-3 w-full rounded-lg py-2.5 text-sm">
                      {busy === "refund" ? "Processing refund…" : `Claim automatic refund · ${formatSol(myRefundable, 3)} SOL`}
                    </button>
                  ) : myRefunded > 0 ? (
                    <p className="mt-1 text-xs text-white/60">You were refunded {formatSol(myRefunded, 3)} SOL. Balance restored.</p>
                  ) : (
                    <p className="mt-1 text-xs text-white/50">This wallet has no contributions in this campaign.</p>
                  )}
                </div>
              )}

              {store.connected && myTotal > 0 && (
                <p className="text-center text-xs text-white/40">Your contribution: {formatSol(myTotal, 3)} SOL</p>
              )}
            </div>
            <DonationWallet compact />
          </div>
        </aside>
      </div>
    </div>
  );
}

function EscrowBadge({ status }: { status: ReturnType<typeof statusOf> }) {
  const map = {
    active: ["Locked", "text-emerald-300"],
    funded: ["Releasable", "text-cyan-300"],
    claimed: ["Released", "text-violet-300"],
    refundable: ["Refunding", "text-amber-300"],
    refunded: ["Settled", "text-white/60"],
  } as const;
  const [label, cls] = map[status];
  return <span className={`text-[11px] font-semibold uppercase tracking-wider ${cls}`}>● {label}</span>;
}
