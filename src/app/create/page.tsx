"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useStore } from "../../lib/store";
import { CATEGORIES, type Category, type Milestone } from "../../lib/types";
import { deriveEscrowPda } from "../../lib/solana";
import { slugify, formatSol } from "../../lib/logic";
import { useToast } from "../../components/Toast";
import { campaignHref } from "../../components/CampaignCard";

const PRESETS = [
  { label: "3 days", days: 3 },
  { label: "7 days", days: 7 },
  { label: "14 days", days: 14 },
  { label: "30 days", days: 30 },
];

function toLocalInput(ts: number) {
  const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

export default function CreatePage() {
  const router = useRouter();
  const store = useStore();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("DeFi");
  const [goal, setGoal] = useState("100");
  const [preset, setPreset] = useState<number | "custom">(14);
  const [custom, setCustom] = useState(() => "");
  const [milestones, setMilestones] = useState<Milestone[]>([
    { title: "Build & development", share: 60 },
    { title: "Launch & growth", share: 40 },
  ]);
  const [error, setError] = useState<string | null>(null);

  const previewPda = useMemo(() => {
    const creator = store.connected ? store.address : "YourWallet";
    return deriveEscrowPda(creator, slugify(title || "your-campaign"));
  }, [store.connected, store.address, title]);

  const shareTotal = milestones.reduce((s, m) => s + (Number(m.share) || 0), 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!store.connected) {
      setError("Connect your wallet to launch a campaign.");
      return;
    }
    let deadline: number;
    if (preset === "custom") {
      deadline = custom ? new Date(custom).getTime() : NaN;
      if (!deadline) {
        setError("Pick a custom deadline date and time.");
        return;
      }
    } else {
      deadline = Date.now() + preset * 86400_000;
    }
    const res = store.createCampaign({
      title,
      tagline,
      description,
      category,
      goalSol: Number(goal),
      deadline,
      milestones: milestones.filter((m) => m.title.trim()),
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast("Campaign launched into escrow", "success", res.tx);
    router.push(campaignHref(res.id!));
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <div className="font-mono text-xs text-cyan-300">{"// CREATE_CAMPAIGN"}</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Launch a campaign</h1>
        <p className="mt-2 text-white/50">Set your goal and deadline. An escrow vault is derived the moment you launch.</p>
      </div>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="card space-y-5 p-5 sm:p-7">
          <Field label="Campaign title">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Open Source Solana Indexer" maxLength={80} />
          </Field>
          <Field label="Tagline">
            <input className="input" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="One sentence that sells the idea" maxLength={140} />
          </Field>
          <Field label="Description / pitch">
            <textarea className="input min-h-36 resize-y" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What are you building, why does it matter, and how will funds be used?" />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Category">
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Funding goal (SOL)">
              <input className="input" type="number" min="0.1" step="0.1" value={goal} onChange={(e) => setGoal(e.target.value)} />
            </Field>
          </div>

          <Field label="Deadline">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.days}
                  onClick={() => setPreset(p.days)}
                  className={`rounded-lg border px-3.5 py-2 text-sm ${preset === p.days ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200" : "border-white/10 text-white/60 hover:text-white"}`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPreset("custom");
                  if (!custom) setCustom(toLocalInput(Date.now() + 10 * 86400_000));
                }}
                className={`rounded-lg border px-3.5 py-2 text-sm ${preset === "custom" ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200" : "border-white/10 text-white/60 hover:text-white"}`}
              >
                Custom
              </button>
            </div>
            {preset === "custom" && (
              <input type="datetime-local" className="input mt-3" value={custom} onChange={(e) => setCustom(e.target.value)} />
            )}
          </Field>

          <Field label={`Milestones / use of funds (${shareTotal}% allocated)`}>
            <div className="space-y-2">
              {milestones.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    className="input flex-1"
                    value={m.title}
                    placeholder={`Milestone ${i + 1}`}
                    onChange={(e) => setMilestones((ms) => ms.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                  />
                  <div className="relative w-24">
                    <input
                      className="input pr-7"
                      type="number"
                      min="0"
                      max="100"
                      value={m.share}
                      onChange={(e) => setMilestones((ms) => ms.map((x, j) => (j === i ? { ...x, share: Number(e.target.value) } : x)))}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/40">%</span>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost w-10 rounded-lg text-white/50"
                    onClick={() => setMilestones((ms) => ms.filter((_, j) => j !== i))}
                    aria-label="Remove milestone"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button type="button" className="text-sm text-cyan-300 hover:underline" onClick={() => setMilestones((ms) => [...ms, { title: "", share: 0 }])}>
                + Add milestone
              </button>
            </div>
          </Field>
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <div className="text-xs uppercase tracking-wider text-white/40">Preview</div>
            <h3 className="mt-2 text-lg font-semibold">{title || "Untitled campaign"}</h3>
            <p className="mt-1 text-sm text-white/50">{tagline || "Your tagline appears here."}</p>
            <dl className="mt-4 space-y-2 text-sm">
              <Row k="Category" v={category} />
              <Row k="Goal" v={`${formatSol(Number(goal) || 0)} SOL`} />
              <Row k="Duration" v={preset === "custom" ? "Custom date" : `${preset} days`} />
            </dl>
            <div className="mt-4">
              <div className="text-xs text-white/40">Escrow vault PDA (derived)</div>
              <div className="mt-1 rounded-lg bg-black/40 p-2 font-mono text-[11px] break-all text-emerald-300">{previewPda}</div>
            </div>
          </div>

          {!store.connected && store.hydrated && (
            <button
              type="button"
              onClick={() => store.connect()}
              disabled={store.connecting}
              className="btn-ghost w-full rounded-lg py-2.5 text-sm"
            >
              {store.connecting ? "Connecting…" : "Connect Phantom to continue"}
            </button>
          )}
          {error && <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</div>}
          <button type="submit" className="btn-primary w-full rounded-lg py-3 text-sm">
            Launch campaign
          </button>
          <p className="text-center text-[11px] text-white/35">Demo mode — launches are stored locally in your browser.</p>
        </aside>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-white/70">{label}</span>
      {children}
    </label>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-white/40">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
