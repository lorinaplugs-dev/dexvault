/**
 * Solana helpers for DEXVAULT.
 *
 * Everything here is dependency-free so the prototype runs without a wallet or
 * RPC. The shapes intentionally mirror @solana/web3.js so swapping in the real
 * SDK later is mechanical (see README "Wiring up Phantom").
 */

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export const LAMPORTS_PER_SOL = 1_000_000_000;

export function solToLamports(sol: number): bigint {
  return BigInt(Math.round(sol * LAMPORTS_PER_SOL));
}

export function lamportsToSol(lamports: bigint | number): number {
  return Number(lamports) / LAMPORTS_PER_SOL;
}

export function base58Encode(bytes: Uint8Array): string {
  let n = BigInt(0);
  for (const b of bytes) n = (n << BigInt(8)) | BigInt(b);
  let out = "";
  while (n > BigInt(0)) {
    out = BASE58_ALPHABET[Number(n % BigInt(58))] + out;
    n /= BigInt(58);
  }
  for (const b of bytes) {
    if (b === 0) out = "1" + out;
    else break;
  }
  return out;
}

/** FNV-1a 32-bit, used to expand a seed string into deterministic bytes. */
function fnv1a(input: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function deterministicBytes(seed: string, length: number): Uint8Array {
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += 4) {
    const h = fnv1a(seed + ":" + i, 0x811c9dc5 ^ i);
    out[i] = h & 0xff;
    if (i + 1 < length) out[i + 1] = (h >>> 8) & 0xff;
    if (i + 2 < length) out[i + 2] = (h >>> 16) & 0xff;
    if (i + 3 < length) out[i + 3] = (h >>> 24) & 0xff;
  }
  return out;
}

/** 32-byte base58 public key derived deterministically from a seed. */
export function deterministicPubkey(seed: string): string {
  return base58Encode(deterministicBytes("pubkey:" + seed, 32));
}

/** 64-byte base58 transaction signature derived deterministically from a seed (+ entropy). */
export function mockTxSignature(seed: string): string {
  return base58Encode(deterministicBytes("tx:" + seed + ":" + Math.random(), 64));
}

/**
 * Program id placeholder for the Anchor escrow program in
 * programs/dexvault-escrow. Replace with the deployed program id.
 */
export const DEXVAULT_PROGRAM_ID = "8swi9YprjQEqpifjGr45o2GTN3NxCQVB2dBEQcgUJHKm";

/**
 * Deterministic mock of the escrow vault PDA.
 * On-chain equivalent: PublicKey.findProgramAddressSync(
 *   [Buffer.from("vault"), creator.toBuffer(), campaignIdLE], programId)
 */
export function deriveEscrowPda(creator: string, campaignId: string): string {
  return deterministicPubkey(`vault:${DEXVAULT_PROGRAM_ID}:${creator}:${campaignId}`);
}

export function deriveCampaignPda(creator: string, campaignId: string): string {
  return deterministicPubkey(`campaign:${DEXVAULT_PROGRAM_ID}:${creator}:${campaignId}`);
}

export function isValidSolanaAddress(value: string): boolean {
  if (value.length < 32 || value.length > 44) return false;
  for (const ch of value) if (!BASE58_ALPHABET.includes(ch)) return false;
  return true;
}

export function shortenAddress(address: string, chars = 4): string {
  if (!address) return "";
  if (address.length <= chars * 2 + 1) return address;
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}

export function explorerAddressUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

export function explorerTxUrl(sig: string): string {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}
