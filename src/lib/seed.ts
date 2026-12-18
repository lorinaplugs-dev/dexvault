import type { AppState, Campaign, Category, Contribution } from "./types";
import { DEMO_WALLET_ADDRESS, DEMO_WALLET_START_BALANCE } from "./solana/wallet";
import { base58Encode, deriveEscrowPda, deterministicPubkey } from "./solana";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const W = (seed: string) => deterministicPubkey("wallet:" + seed);

function sig(seed: string): string {
  const bytes = new Uint8Array(64);
  let h = 0x9e3779b9;
  for (let i = 0; i < 64; i++) {
    const ch = seed.charCodeAt(i % seed.length) + i * 31;
    h ^= ch;
    h = Math.imul(h, 0x01000193) >>> 0;
    bytes[i] = (h >>> ((i % 4) * 8)) & 0xff;
  }
  return base58Encode(bytes);
}

interface SeedCampaign {
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: Category;
  creatorSeed: string;
  goalSol: number;
  createdAgo: number;
  deadlineIn: number; // negative = already passed
  hue: number;
  claimedAgo?: number;
  milestones: { title: string; share: number }[];
  contribs: [walletSeed: string | "DEMO", amount: number, hoursAgo: number][];
}

const SEEDS: SeedCampaign[] = [
  {
    id: "pyronet-rpc-mesh",
    title: "PyroNet Community RPC Mesh",
    tagline: "Decentralized, rate-limit-free RPC endpoints run by node operators across 6 regions.",
    description:
      "PyroNet is a community-operated RPC layer for Solana. Node operators stake a small bond, serve JSON-RPC and gRPC traffic, and earn usage fees. Funds raised will cover bare-metal servers in Frankfurt, Singapore, Lagos, São Paulo, New York and Tokyo, an open-source load balancer, and a 12-month bug bounty. Every server invoice will be published with its transaction signature.",
    category: "Infrastructure",
    creatorSeed: "pyronet",
    goalSol: 420,
    createdAgo: 4 * DAY,
    deadlineIn: 6 * DAY + 5 * HOUR,
    hue: 160,
    milestones: [
      { title: "Provision 6 regional bare-metal nodes", share: 55 },
      { title: "Open-source geo load balancer + SDK", share: 25 },
      { title: "12-month bug bounty pool", share: 20 },
    ],
    contribs: [
      ["whale-1", 48, 80],
      ["dao-treasury", 35, 62],
      ["validator-alpha", 22.5, 50],
      ["anon-7", 12, 33],
      ["builder-k", 8.4, 21],
      ["DEMO", 3, 14],
      ["degen-99", 5.2, 6],
      ["sol-maxi", 2.1, 2],
    ],
  },
  {
    id: "helios-perps-sdk",
    title: "Helios Open Perps SDK",
    tagline: "A fully open-source TypeScript SDK and reference UI for Solana perpetuals.",
    description:
      "Helios gives builders a clean, audited SDK for perpetual futures on Solana: order placement, margin math, funding-rate streams and liquidation guards. The campaign funds two external audits, documentation, and a grants program for teams integrating the SDK.",
    category: "DeFi",
    creatorSeed: "DEMO",
    goalSol: 180,
    createdAgo: 9 * DAY,
    deadlineIn: 2 * DAY + 3 * HOUR,
    hue: 190,
    milestones: [
      { title: "Core SDK + margin engine", share: 40 },
      { title: "Two independent security audits", share: 40 },
      { title: "Integration grants", share: 20 },
    ],
    contribs: [
      ["fund-orbital", 90, 190],
      ["mm-desk", 55, 150],
      ["quant-labs", 40, 120],
      ["anon-2", 18.5, 70],
      ["dev-rita", 9.6, 30],
      ["DEMO", 4, 12],
    ],
  },
  {
    id: "lagos-pixel-arena",
    title: "Lagos Pixel Arena",
    tagline: "On-chain arcade tournaments with instant SOL prize settlement.",
    description:
      "Lagos Pixel Arena brings retro arcade tournaments on-chain. Players enter with a small SOL ticket, matches are verified by replay proofs, and prize pools settle automatically. Raised funds build the game client, the replay verifier program, and seed the first season's prize pool.",
    category: "Gaming",
    creatorSeed: "pixelarena",
    goalSol: 95,
    createdAgo: 2 * DAY,
    deadlineIn: 11 * DAY,
    hue: 280,
    milestones: [
      { title: "Browser game client (3 titles)", share: 45 },
      { title: "Replay verifier program", share: 30 },
      { title: "Season 1 prize pool", share: 25 },
    ],
    contribs: [
      ["gamer-1", 9, 40],
      ["gamer-2", 6.5, 30],
      ["arcade-guild", 12, 18],
      ["anon-11", 2.2, 5],
    ],
  },
  {
    id: "coral-reef-generative",
    title: "Coral Reef Generative Art Drop",
    tagline: "A 1,000-piece generative collection where 30% of proceeds restore real coral reefs.",
    description:
      "Coral Reef is a generative art collection minted with compressed NFTs. Each piece is seeded from live ocean temperature data. 30% of all proceeds go to verified reef restoration partners, with on-chain reporting every quarter.",
    category: "NFTs & Art",
    creatorSeed: "coralreef",
    goalSol: 60,
    createdAgo: 1 * DAY,
    deadlineIn: 18 * HOUR,
    hue: 20,
    milestones: [
      { title: "Generative engine + metadata hosting", share: 40 },
      { title: "Mint site and launch", share: 30 },
      { title: "Reef restoration donation escrow", share: 30 },
    ],
    contribs: [
      ["collector-a", 14, 20],
      ["collector-b", 7.5, 15],
      ["artist-dao", 10, 9],
      ["anon-4", 1.8, 3],
    ],
  },
  {
    id: "openledger-grants-index",
    title: "OpenLedger Grants Index",
    tagline: "Public dataset tracking every Solana ecosystem grant, milestone and payout.",
    description:
      "OpenLedger indexes grant programs across the Solana ecosystem and links each payout to its milestone deliverables. The index is free and open. Funding covers data engineering, hosting for two years, and a public API.",
    category: "Public Goods",
    creatorSeed: "openledger",
    goalSol: 140,
    createdAgo: 22 * DAY,
    deadlineIn: -3 * DAY,
    hue: 140,
    claimedAgo: 2 * DAY,
    milestones: [
      { title: "Ingestion pipelines for 12 grant programs", share: 50 },
      { title: "Public API + dashboard", share: 30 },
      { title: "Two years of hosting", share: 20 },
    ],
    contribs: [
      ["foundation-x", 60, 500],
      ["research-dao", 45, 420],
      ["indexer-co", 30, 360],
      ["anon-8", 12.5, 200],
      ["DEMO", 2, 150],
    ],
  },
  {
    id: "bonk-community-radio",
    title: "Meme Radio FM: 24/7 Community Stream",
    tagline: "Community-owned radio streaming Solana meme culture, spaces and artist sets.",
    description:
      "Meme Radio FM planned a 24/7 audio stream with community hosts, live spaces recaps and DJ sets from Solana artists. The campaign did not reach its goal before the deadline, so every contribution is refundable from escrow.",
    category: "Memecoins",
    creatorSeed: "memeradio",
    goalSol: 75,
    createdAgo: 16 * DAY,
    deadlineIn: -2 * DAY,
    hue: 330,
    milestones: [
      { title: "Streaming infrastructure", share: 50 },
      { title: "Host stipends (6 months)", share: 35 },
      { title: "Mobile player", share: 15 },
    ],
    contribs: [
      ["DEMO", 5, 340],
      ["meme-lord", 11, 300],
      ["radio-fan", 4.5, 250],
      ["anon-5", 3.3, 120],
      ["dj-sol", 6, 80],
    ],
  },
  {
    id: "swiftpay-merchant-pos",
    title: "SwiftPay Merchant POS Kit",
    tagline: "Open hardware + app kit letting small shops accept SOL and stablecoins.",
    description:
      "SwiftPay is a low-cost point-of-sale kit for small merchants: a QR terminal, receipt printer integration and automatic conversion to stablecoins. This campaign funded the first production batch of 500 terminals.",
    category: "Payments",
    creatorSeed: "swiftpay",
    goalSol: 210,
    createdAgo: 6 * DAY,
    deadlineIn: 4 * DAY + 9 * HOUR,
    hue: 210,
    milestones: [
      { title: "Hardware design finalization", share: 30 },
      { title: "Manufacture 500 terminals", share: 50 },
      { title: "Merchant onboarding app", share: 20 },
    ],
    contribs: [
      ["merchant-assoc", 40, 120],
      ["payments-vc", 52, 90],
      ["shop-owner", 6, 44],
      ["anon-3", 9.9, 12],
    ],
  },
  {
    id: "harbor-dao-voting",
    title: "Harbor DAO Private Voting",
    tagline: "Shielded governance votes for Solana DAOs using zero-knowledge ballots.",
    description:
      "Harbor DAO is building a shielded voting module so governance participants can vote without revealing their choice until tally. Funds cover circuit development, an audit and integration guides for Realms-style DAOs.",
    category: "DAO & Governance",
    creatorSeed: "harbor",
    goalSol: 160,
    createdAgo: 3 * DAY,
    deadlineIn: 9 * DAY + 2 * HOUR,
    hue: 250,
    milestones: [
      { title: "ZK ballot circuits", share: 45 },
      { title: "Circuit audit", share: 35 },
      { title: "DAO integration guides", share: 20 },
    ],
    contribs: [
      ["dao-1", 25, 60],
      ["dao-2", 18, 40],
      ["zk-researcher", 7, 22],
      ["anon-9", 3.1, 4],
    ],
  },
];

export function buildSeedState(now = Date.now()): AppState {
  const campaigns: Campaign[] = [];
  const contributions: Contribution[] = [];
  let demoSpent = 0;
  const demoRefunded = 0;

  for (const s of SEEDS) {
    const creator = s.creatorSeed === "DEMO" ? DEMO_WALLET_ADDRESS : W(s.creatorSeed);
    const createdAt = now - s.createdAgo;
    const campaign: Campaign = {
      id: s.id,
      title: s.title,
      tagline: s.tagline,
      description: s.description,
      category: s.category,
      creator,
      goalSol: s.goalSol,
      createdAt,
      deadline: now + s.deadlineIn,
      escrowPda: deriveEscrowPda(creator, s.id),
      milestones: s.milestones,
      hue: s.hue,
    };
    if (s.claimedAgo) {
      campaign.claimedAt = now - s.claimedAgo;
      campaign.claimTx = sig(s.id + ":claim");
    }
    campaigns.push(campaign);

    s.contribs.forEach(([walletSeed, amount, hoursAgo], i) => {
      const wallet = walletSeed === "DEMO" ? DEMO_WALLET_ADDRESS : W(walletSeed);
      contributions.push({
        id: `${s.id}-c${i}`,
        campaignId: s.id,
        wallet,
        amountSol: amount,
        timestamp: now - hoursAgo * HOUR,
        txHash: sig(`${s.id}:${i}`),
      });
      if (walletSeed === "DEMO") demoSpent += amount;
    });
  }

  void demoRefunded;

  return {
    version: 1,
    campaigns,
    contributions,
    wallet: {
      connected: false,
      address: DEMO_WALLET_ADDRESS,
      balances: { [DEMO_WALLET_ADDRESS]: round(DEMO_WALLET_START_BALANCE - demoSpent + demoRefunded) },
    },
  };
}

function round(n: number) {
  return Math.round(n * 1e6) / 1e6;
}
