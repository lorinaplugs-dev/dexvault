/**
 * DEXVAULT network & donation configuration.
 * Single source of truth for the network labels and the platform donation wallet.
 */

/** Platform donation wallet (receives SOL donations). */
export const DONATION_WALLET = "EoUWVhYZGYJpkKs9U6CymacohJnPAP9ScXPWFD6u2H8U";

/** Human-readable network name used in copy. */
export const SOLANA_NETWORK = "Solana Mainnet";

/** Short network label used in badges. */
export const NETWORK_LABEL = "SOLANA MAINNET";

/** Explorer cluster for links. Mainnet needs no ?cluster= param. */
export const SOLANA_CLUSTER = "mainnet-beta" as const;
