import type { Campaign, CampaignStatus, Contribution } from "./types";

export function effectiveDeadline(c: Campaign): number {
  return c.simulatedEnd ? Math.min(c.deadline, 0) : c.deadline;
}

export function isEnded(c: Campaign, now: number): boolean {
  return Boolean(c.simulatedEnd) || now >= c.deadline;
}

export function raisedOf(c: Campaign, contributions: Contribution[]): number {
  return round(
    contributions.filter((x) => x.campaignId === c.id).reduce((s, x) => s + x.amountSol, 0),
  );
}

export function goalMet(c: Campaign, contributions: Contribution[]): boolean {
  return raisedOf(c, contributions) >= c.goalSol - 1e-9;
}

export function statusOf(c: Campaign, contributions: Contribution[], now: number): CampaignStatus {
  const met = goalMet(c, contributions);
  if (met) return c.claimedAt ? "claimed" : "funded";
  if (isEnded(c, now)) {
    const mine = contributions.filter((x) => x.campaignId === c.id);
    const allRefunded = mine.length > 0 && mine.every((x) => x.refunded);
    return allRefunded ? "refunded" : "refundable";
  }
  return "active";
}

export const STATUS_LABEL: Record<CampaignStatus, string> = {
  active: "Active",
  funded: "Funded",
  claimed: "Paid Out",
  refundable: "Refundable",
  refunded: "Refunded",
};

export function contributorsOf(c: Campaign, contributions: Contribution[]): number {
  return new Set(contributions.filter((x) => x.campaignId === c.id).map((x) => x.wallet)).size;
}

export function round(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export function formatSol(n: number, digits = 2): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "Ended";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  return `${m}m ${sec}s`;
}

export function timeAgo(ts: number, now: number): string {
  const diff = Math.max(0, now - ts);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "campaign"
  );
}
