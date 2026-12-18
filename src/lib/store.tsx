"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { AppState, Campaign, Category, Contribution, Milestone } from "./types";
import { buildSeedState } from "./seed";
import { goalMet, isEnded, raisedOf, round, slugify } from "./logic";
import { deriveEscrowPda, mockTxSignature } from "./solana";
import { createWalletProvider, DEMO_WALLET_ADDRESS } from "./solana/wallet";

const STORAGE_KEY = "dexvault:state:v1";

export interface CreateCampaignInput {
  title: string;
  tagline: string;
  description: string;
  category: Category;
  goalSol: number;
  deadline: number;
  milestones: Milestone[];
}

export type ActionResult = { ok: true; tx?: string; id?: string } | { ok: false; error: string };

interface StoreValue {
  hydrated: boolean;
  state: AppState;
  now: number;
  connecting: boolean;
  connected: boolean;
  address: string;
  balance: number;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  createCampaign: (input: CreateCampaignInput) => ActionResult;
  contribute: (campaignId: string, amountSol: number) => ActionResult;
  refund: (campaignId: string) => ActionResult & { amount?: number };
  refundAll: () => ActionResult & { amount?: number; count?: number };
  claimFunds: (campaignId: string) => ActionResult & { amount?: number };
  simulateDeadline: (campaignId: string) => void;
  undoSimulateDeadline: (campaignId: string) => void;
  simulateGoalMet: (campaignId: string) => void;
  resetDemo: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.campaigns)) return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return buildSeedState();
}

/* ---- External store backed by localStorage (read via useSyncExternalStore) ---- */

const SERVER_SNAPSHOT: AppState = buildSeedState(0);
let clientState: AppState | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist(s: AppState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // storage unavailable
  }
}

function getClientSnapshot(): AppState {
  if (clientState === null) clientState = loadState();
  return clientState;
}

function getServerSnapshot(): AppState {
  return SERVER_SNAPSHOT;
}

function subscribeState(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      clientState = loadState();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function setStoreState(fn: (s: AppState) => AppState) {
  clientState = fn(getClientSnapshot());
  persist(clientState);
  emit();
}

/* ---- Clock (ticks every second on the client, 0 during SSR) ---- */

let clockNow = 0;
const clockListeners = new Set<() => void>();
let clockTimer: number | null = null;

function subscribeClock(cb: () => void) {
  clockListeners.add(cb);
  if (clockTimer === null) {
    clockNow = Date.now();
    clockTimer = window.setInterval(() => {
      clockNow = Date.now();
      clockListeners.forEach((l) => l());
    }, 1000);
    queueMicrotask(() => clockListeners.forEach((l) => l()));
  }
  return () => {
    clockListeners.delete(cb);
    if (clockListeners.size === 0 && clockTimer !== null) {
      window.clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}
const getClock = () => clockNow;
const getServerClock = () => 0;

const noopSubscribe = () => () => {};

export function StoreProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribeState, getClientSnapshot, getServerSnapshot);
  const now = useSyncExternalStore(subscribeClock, getClock, getServerClock);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [connecting, setConnecting] = useState(false);
  const provider = useRef<ReturnType<typeof createWalletProvider> | null>(null);
  const getProvider = () => (provider.current ??= createWalletProvider());

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setStoreState(fn);
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      const account = await getProvider().connect();
      update((s) => ({
        ...s,
        wallet: {
          ...s.wallet,
          connected: true,
          address: account.address,
          balances: {
            ...s.wallet.balances,
            [account.address]: s.wallet.balances[account.address] ?? 25,
          },
        },
      }));
    } finally {
      setConnecting(false);
    }
  }, [update]);

  const disconnect = useCallback(async () => {
    await getProvider().disconnect();
    update((s) => ({ ...s, wallet: { ...s.wallet, connected: false } }));
  }, [update]);

  const createCampaign = useCallback(
    (input: CreateCampaignInput): ActionResult => {
      const s = getClientSnapshot();
      if (!s.wallet.connected) return { ok: false, error: "Connect your wallet to launch a campaign." };
      const title = input.title.trim();
      if (title.length < 4) return { ok: false, error: "Title must be at least 4 characters." };
      if (!(input.goalSol > 0)) return { ok: false, error: "Funding goal must be greater than 0 SOL." };
      if (!(input.deadline > Date.now())) return { ok: false, error: "Deadline must be in the future." };
      let id = slugify(title);
      if (s.campaigns.some((c) => c.id === id)) id = `${id}-${Date.now().toString(36).slice(-4)}`;
      const creator = s.wallet.address;
      const campaign: Campaign = {
        id,
        title,
        tagline: input.tagline.trim(),
        description: input.description.trim(),
        category: input.category,
        creator,
        goalSol: round(input.goalSol),
        createdAt: Date.now(),
        deadline: input.deadline,
        escrowPda: deriveEscrowPda(creator, id),
        milestones: input.milestones,
        hue: Math.floor(Math.random() * 360),
      };
      update((prev) => ({ ...prev, campaigns: [campaign, ...prev.campaigns] }));
      return { ok: true, id, tx: mockTxSignature("create:" + id) };
    },
    [update],
  );

  const contribute = useCallback(
    (campaignId: string, amountSol: number): ActionResult => {
      const s = getClientSnapshot();
      const c = s.campaigns.find((x) => x.id === campaignId);
      if (!c) return { ok: false, error: "Campaign not found." };
      if (!s.wallet.connected) return { ok: false, error: "Connect your wallet to contribute." };
      if (isEnded(c, Date.now())) return { ok: false, error: "This campaign has ended." };
      if (goalMet(c, s.contributions)) return { ok: false, error: "This campaign is already fully funded." };
      const amount = round(amountSol);
      if (!(amount > 0)) return { ok: false, error: "Enter an amount greater than 0 SOL." };
      const wallet = s.wallet.address;
      const bal = s.wallet.balances[wallet] ?? 0;
      if (amount > bal + 1e-9) return { ok: false, error: "Insufficient demo SOL balance." };
      const tx = mockTxSignature("contribute:" + campaignId);
      const contribution: Contribution = {
        id: `${campaignId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        campaignId,
        wallet,
        amountSol: amount,
        timestamp: Date.now(),
        txHash: tx,
      };
      update((prev) => ({
        ...prev,
        contributions: [...prev.contributions, contribution],
        wallet: {
          ...prev.wallet,
          balances: { ...prev.wallet.balances, [wallet]: round(bal - amount) },
        },
      }));
      return { ok: true, tx };
    },
    [update],
  );

  const refund = useCallback(
    (campaignId: string): ActionResult & { amount?: number } => {
      const s = getClientSnapshot();
      const c = s.campaigns.find((x) => x.id === campaignId);
      if (!c) return { ok: false, error: "Campaign not found." };
      if (!s.wallet.connected) return { ok: false, error: "Connect your wallet to claim a refund." };
      if (goalMet(c, s.contributions)) return { ok: false, error: "Goal was met — contributions are not refundable." };
      if (!isEnded(c, Date.now())) return { ok: false, error: "Refunds unlock only after the deadline passes." };
      const wallet = s.wallet.address;
      const eligible = s.contributions.filter(
        (x) => x.campaignId === campaignId && x.wallet === wallet && !x.refunded,
      );
      if (eligible.length === 0) return { ok: false, error: "No refundable contributions from this wallet." };
      const amount = round(eligible.reduce((a, x) => a + x.amountSol, 0));
      const tx = mockTxSignature("refund:" + campaignId);
      const ids = new Set(eligible.map((x) => x.id));
      update((prev) => ({
        ...prev,
        contributions: prev.contributions.map((x) =>
          ids.has(x.id) ? { ...x, refunded: true, refundTx: tx, refundedAt: Date.now() } : x,
        ),
        wallet: {
          ...prev.wallet,
          balances: {
            ...prev.wallet.balances,
            [wallet]: round((prev.wallet.balances[wallet] ?? 0) + amount),
          },
        },
      }));
      return { ok: true, tx, amount };
    },
    [update],
  );

  const refundAll = useCallback((): ActionResult & { amount?: number; count?: number } => {
    const s = getClientSnapshot();
    if (!s.wallet.connected) return { ok: false, error: "Connect your wallet first." };
    const wallet = s.wallet.address;
    const nowTs = Date.now();
    const targets = s.campaigns.filter(
      (c) =>
        !goalMet(c, s.contributions) &&
        isEnded(c, nowTs) &&
        s.contributions.some((x) => x.campaignId === c.id && x.wallet === wallet && !x.refunded),
    );
    if (targets.length === 0) return { ok: false, error: "No refunds available." };
    let total = 0;
    const refunds = new Map<string, string>();
    for (const c of targets) {
      refunds.set(c.id, mockTxSignature("refund:" + c.id));
      total += s.contributions
        .filter((x) => x.campaignId === c.id && x.wallet === wallet && !x.refunded)
        .reduce((a, x) => a + x.amountSol, 0);
    }
    total = round(total);
    update((prev) => ({
      ...prev,
      contributions: prev.contributions.map((x) =>
        x.wallet === wallet && !x.refunded && refunds.has(x.campaignId)
          ? { ...x, refunded: true, refundTx: refunds.get(x.campaignId), refundedAt: Date.now() }
          : x,
      ),
      wallet: {
        ...prev.wallet,
        balances: {
          ...prev.wallet.balances,
          [wallet]: round((prev.wallet.balances[wallet] ?? 0) + total),
        },
      },
    }));
    return { ok: true, amount: total, count: targets.length };
  }, [update]);

  const claimFunds = useCallback(
    (campaignId: string): ActionResult & { amount?: number } => {
      const s = getClientSnapshot();
      const c = s.campaigns.find((x) => x.id === campaignId);
      if (!c) return { ok: false, error: "Campaign not found." };
      if (!s.wallet.connected) return { ok: false, error: "Connect your wallet to claim funds." };
      if (s.wallet.address !== c.creator) return { ok: false, error: "Only the campaign creator can claim funds." };
      if (!goalMet(c, s.contributions)) return { ok: false, error: "Goal not reached yet." };
      if (c.claimedAt) return { ok: false, error: "Funds already claimed." };
      const amount = raisedOf(c, s.contributions);
      const tx = mockTxSignature("claim:" + campaignId);
      update((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((x) =>
          x.id === campaignId ? { ...x, claimedAt: Date.now(), claimTx: tx } : x,
        ),
        wallet: {
          ...prev.wallet,
          balances: {
            ...prev.wallet.balances,
            [c.creator]: round((prev.wallet.balances[c.creator] ?? 0) + amount),
          },
        },
      }));
      return { ok: true, tx, amount };
    },
    [update],
  );

  const simulateDeadline = useCallback(
    (campaignId: string) => {
      update((s) => ({
        ...s,
        campaigns: s.campaigns.map((c) => (c.id === campaignId ? { ...c, simulatedEnd: true } : c)),
      }));
    },
    [update],
  );

  const undoSimulateDeadline = useCallback(
    (campaignId: string) => {
      update((s) => ({
        ...s,
        campaigns: s.campaigns.map((c) => (c.id === campaignId ? { ...c, simulatedEnd: false } : c)),
      }));
    },
    [update],
  );

  /** Demo-only: top the campaign up to its goal with a contribution from a mock backer. */
  const simulateGoalMet = useCallback(
    (campaignId: string) => {
      const s = getClientSnapshot();
      const c = s.campaigns.find((x) => x.id === campaignId);
      if (!c) return;
      const raised = raisedOf(c, s.contributions);
      const gap = round(c.goalSol - raised);
      update((prev) => ({
        ...prev,
        contributions:
          gap > 0
            ? [
                ...prev.contributions,
                {
                  id: `${campaignId}-demo-${Date.now().toString(36)}`,
                  campaignId,
                  wallet: "DemoBacker" + c.creator.slice(0, 6),
                  amountSol: gap,
                  timestamp: Date.now(),
                  txHash: mockTxSignature("demo-goal:" + campaignId),
                },
              ]
            : prev.contributions,
      }));
    },
    [update],
  );

  const resetDemo = useCallback(() => {
    setStoreState(() => buildSeedState());
  }, []);

  const value = useMemo<StoreValue>(() => {
    const address = state.wallet.address || DEMO_WALLET_ADDRESS;
    return {
      hydrated,
      state,
      now,
      connecting,
      connected: state.wallet.connected,
      address,
      balance: state.wallet.balances[address] ?? 0,
      connect,
      disconnect,
      createCampaign,
      contribute,
      refund,
      refundAll,
      claimFunds,
      simulateDeadline,
      undoSimulateDeadline,
      simulateGoalMet,
      resetDemo,
    };
  }, [
    state,
    hydrated,
    now,
    connecting,
    connect,
    disconnect,
    createCampaign,
    contribute,
    refund,
    refundAll,
    claimFunds,
    simulateDeadline,
    undoSimulateDeadline,
    simulateGoalMet,
    resetDemo,
  ]);

  return createElement(StoreContext.Provider, { value }, children);
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
