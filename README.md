# DEXVAULT

**Solana crowdfunding & escrow** — launch campaigns with a funding goal and deadline, let the community contribute SOL into a program-derived escrow vault, and settle automatically: the creator claims when the goal is met, contributors get refunded when it isn't.

> Prototype status: the frontend runs entirely in the browser with a **simulated Phantom wallet** and **mock escrow**. No real funds move. State persists in `localStorage`. The Anchor program in `programs/dexvault-escrow` is the on-chain scaffold to wire in next.

## Features

- **Campaign Explorer (`/`)** — search, category filter, status filter (All / Active / Funded / Refundable), sorting (Trending / Ending Soon / Most Funded). Cards show title, creator wallet, raised vs goal in SOL, animated progress bar, percentage, contributor count and a live countdown.
- **Create Campaign (`/create`)** — title, tagline, pitch, category, goal (SOL), deadline (3/7/14/30-day presets or custom date & time) and milestones / use-of-funds. The new campaign appears in the explorer immediately with a deterministic escrow vault PDA.
- **Campaign Detail (`/campaign/?id=...`)** — full pitch, milestones, escrow vault PDA with status (Locked / Releasable / Released / Refunding / Settled), progress, countdown, contribution form with 0.5 / 1 / 5 / 10 SOL presets plus custom amount, and live contribution history (wallet, amount, time, mock tx signature, refund state).
- **Refunds & payouts**
  - Seed data includes active campaigns, a **funded** campaign created by the demo wallet (Helios Open Perps SDK — ready for creator payout), a paid-out campaign, and an **expired, unfunded** campaign (Meme Radio FM) where the demo wallet can claim its refund.
  - **Demo Controls** on each campaign detail page: *Simulate deadline passed*, *Undo deadline simulation*, *Simulate goal reached*, *Reset demo data*.
  - When a campaign misses its goal after the deadline, contributors claim the escrow refund; their demo SOL balance is restored and the refund tx is logged in the history.
- **My Activity (`/dashboard`)** — wallet balance, contributions made, campaigns created, one-click refund / claim buttons, and *Refund all eligible*.
- **Wallet layer** — *Connect Phantom* connects a simulated Phantom wallet with a demo SOL balance, disconnect and copy-address. Built behind a `WalletProvider` interface in `src/lib/solana/wallet.ts` so `@solana/wallet-adapter-react` can be swapped in.
- Dark Solana/DeFi design with emerald/cyan accents, responsive on mobile and desktop.

## Network & donation wallet

The frontend is configured for **Solana Mainnet**. The settings live in one place, [`src/lib/solana/config.ts`](src/lib/solana/config.ts):

| Constant | Value |
| --- | --- |
| `DONATION_WALLET` | `EoUWVhYZGYJpkKs9U6CymacohJnPAP9ScXPWFD6u2H8U` |
| `SOLANA_NETWORK` | `Solana Mainnet` |
| `NETWORK_LABEL` | `SOLANA MAINNET` |
| `SOLANA_CLUSTER` | `mainnet-beta` |

- The `SOLANA MAINNET` badge appears in the header, in the connected-wallet dropdown, and in the escrow vault panel on each campaign page.
- The donation wallet is shown with a one-click **Copy** button in the footer of every page, in the campaign detail sidebar (under the contribution panel), and in the connected-wallet dropdown.
- Note: campaign contributions, refunds and payouts in this prototype are still simulated in the browser. Only SOL sent directly to the donation wallet is a real on-chain transfer.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · static export (`output: "export"`)

Campaign details use a query parameter (`/campaign/?id=<slug>`) instead of a dynamic `/campaign/[id]` route, so campaigns created by users at runtime work on any static host. `public/_redirects` also maps legacy `/campaign/<id>` links to the campaign page on Cloudflare Pages.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static site written to ./out
npx serve out      # preview the static export
```

## Deploy to Cloudflare Pages

**Option A — Git integration (dashboard):** connect this GitHub repo in Cloudflare Pages with:

| Setting | Value |
| --- | --- |
| Framework preset | Next.js (Static HTML Export) |
| Build command | `npm run build` |
| Build output directory | `out` |
| Environment variable | `NODE_VERSION=22` |

**Option B — Wrangler CLI:**

```bash
npm run build
npx wrangler pages deploy out --project-name dexvault
```

(`wrangler.toml` already sets `pages_build_output_dir = "out"`.)

## Project layout

```
src/app/                 pages: / (explorer), /create, /campaign, /dashboard
src/components/          header, wallet button, cards, progress bar, toasts
src/lib/store.tsx        app state + localStorage persistence + escrow actions
src/lib/seed.ts          demo campaigns & contributions
src/lib/logic.ts         status, progress, countdown helpers
src/lib/solana/          base58, deterministic PDAs, mock tx signatures
src/lib/solana/config.ts network labels (SOLANA MAINNET) + donation wallet
src/lib/solana/wallet.ts WalletProvider interface + SimulatedPhantomProvider
programs/dexvault-escrow Anchor escrow program (Rust)
Anchor.toml              Anchor workspace config (devnet)
```

## Anchor escrow program

`programs/dexvault-escrow/src/lib.rs` implements:

| Instruction | Who | Rule |
| --- | --- | --- |
| `create_campaign(campaign_id, title, metadata_uri, goal_lamports, deadline)` | creator | deadline in the future, goal > 0; creates `["campaign", creator, id]` PDA and `["vault", creator, id]` escrow PDA |
| `contribute(amount)` | contributor | before deadline and goal not yet reached; records `["contribution", campaign, contributor]` |
| `claim_funds()` | creator only | raised ≥ goal and not already claimed; vault pays creator |
| `refund()` | contributor (or anyone cranking on their behalf) | after deadline and raised < goal; vault returns the contributor's amount |

### Build & deploy to devnet

Prerequisites: Rust, Solana CLI, Anchor CLI 0.31.x.

```bash
# install (if needed)
sh -c "$(curl -sSfL https://release.anza.xyz/install)"
cargo install --git https://github.com/coral-xyz/anchor avm --locked && avm install 0.31.1 && avm use 0.31.1

solana config set --url devnet
solana-keygen new            # if you don't have a keypair
solana airdrop 2             # devnet SOL for deployment fees

anchor build
anchor keys sync             # writes the real program id into lib.rs and Anchor.toml
anchor build                 # rebuild with the synced id
anchor deploy --provider.cluster devnet
```

Then copy the generated IDL (`target/idl/dexvault_escrow.json`) and types (`target/types/dexvault_escrow.ts`) into the frontend, e.g. `src/lib/solana/idl/`, and set `DEXVAULT_PROGRAM_ID` in `src/lib/solana/index.ts` to the deployed id.

### Wiring up Phantom Wallet Adapter

```bash
npm install @solana/wallet-adapter-react @solana/wallet-adapter-react-ui \
  @solana/wallet-adapter-wallets @solana/web3.js @coral-xyz/anchor
```

1. Wrap the app in providers (client component):

```tsx
"use client";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl } from "@solana/web3.js";
import "@solana/wallet-adapter-react-ui/styles.css";

export function SolanaProviders({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={clusterApiUrl("devnet")}>
      <WalletProvider wallets={[]} autoConnect>{/* Phantom is auto-detected via Wallet Standard */}
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
```

2. Implement the `WalletProvider` interface from `src/lib/solana/wallet.ts` on top of `useWallet()` (`connect`, `disconnect`, `publicKey`), and read the balance with `connection.getBalance(publicKey)`.
3. Replace the store actions with on-chain calls via Anchor:

```ts
const program = new Program<DexvaultEscrow>(idl, provider);
const [campaignPda] = PublicKey.findProgramAddressSync(
  [Buffer.from("campaign"), creator.toBuffer(), campaignIdLe], program.programId);
const [vaultPda] = PublicKey.findProgramAddressSync(
  [Buffer.from("vault"), creator.toBuffer(), campaignIdLe], program.programId);

await program.methods.contribute(new BN(lamports)).accounts({ contributor, campaign: campaignPda, vault: vaultPda }).rpc();
await program.methods.refund().accounts({ cranker, contributor, campaign: campaignPda, vault: vaultPda, contribution }).rpc();
await program.methods.claimFunds().accounts({ creator, campaign: campaignPda, vault: vaultPda }).rpc();
```

4. Replace the mock `deriveEscrowPda` with the real `findProgramAddressSync` result, and index campaigns/contributions from program accounts (`program.account.campaign.all()`) or an indexer.

### Automatic refunds in production

`refund` can be called by anyone as a crank, and funds always return to the original contributor. A scheduled keeper (e.g. a Cloudflare Worker cron or backend job) can scan ended, under-funded campaigns and submit refunds automatically; contributors can also self-refund from the UI.
