export const CATEGORIES = [
  "DeFi",
  "Infrastructure",
  "Gaming",
  "NFTs & Art",
  "Public Goods",
  "Memecoins",
  "Payments",
  "DAO & Governance",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Milestone {
  title: string;
  share: number; // percent of goal
}

export interface Campaign {
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: Category;
  creator: string;
  goalSol: number;
  createdAt: number;
  deadline: number;
  escrowPda: string;
  milestones: Milestone[];
  /** Demo-only: deadline forced to "passed" via Demo Controls */
  simulatedEnd?: boolean;
  /** Set when the creator claimed a successful campaign's funds */
  claimedAt?: number;
  claimTx?: string;
  /** Hue used for the card artwork gradient */
  hue: number;
}

export interface Contribution {
  id: string;
  campaignId: string;
  wallet: string;
  amountSol: number;
  timestamp: number;
  txHash: string;
  refunded?: boolean;
  refundTx?: string;
  refundedAt?: number;
}

export type CampaignStatus = "active" | "funded" | "refundable" | "claimed" | "refunded";

export interface AppState {
  version: number;
  campaigns: Campaign[];
  contributions: Contribution[];
  wallet: {
    connected: boolean;
    address: string;
    balances: Record<string, number>;
  };
}
