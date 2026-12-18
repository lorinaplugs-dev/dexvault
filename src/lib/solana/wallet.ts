/**
 * Wallet abstraction.
 *
 * The UI only depends on the `WalletProvider` interface below. Today the app
 * ships `SimulatedPhantomProvider`, a demo wallet with a fake SOL balance.
 * To go live, implement the same interface with @solana/wallet-adapter-react
 * (PhantomWalletAdapter) — see README "Wiring up Phantom Wallet Adapter".
 */
import { deterministicPubkey } from "./index";

export interface WalletAccount {
  address: string;
  label: string;
}

export interface WalletProvider {
  readonly name: string;
  readonly icon: string;
  connect(): Promise<WalletAccount>;
  disconnect(): Promise<void>;
  /** Balance in SOL. */
  getBalance(address: string): Promise<number>;
}

export const DEMO_WALLET_ADDRESS = deterministicPubkey("dexvault-demo-phantom-user");
export const DEMO_WALLET_START_BALANCE = 25;

export class SimulatedPhantomProvider implements WalletProvider {
  readonly name = "Phantom";
  readonly icon = "👻";
  private latencyMs: number;

  constructor(opts: { latencyMs?: number } = {}) {
    this.latencyMs = opts.latencyMs ?? 650;
  }

  async connect(): Promise<WalletAccount> {
    await delay(this.latencyMs);
    return { address: DEMO_WALLET_ADDRESS, label: "Demo Wallet" };
  }

  async disconnect(): Promise<void> {
    await delay(120);
  }

  async getBalance(): Promise<number> {
    return DEMO_WALLET_START_BALANCE;
  }
}

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function createWalletProvider(): WalletProvider {
  return new SimulatedPhantomProvider();
}
