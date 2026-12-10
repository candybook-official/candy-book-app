import type { Collection } from '@/lib/types'

// What the creator sees for their own collection (the server's ownerView).

export type PhaseView = {
  idx: number
  name: string
  startAt: string
  endAt: string | null
  priceUsd: number
  walletLimit: number | null
  supplyCap: number | null
  gate: 'public' | 'allowlist' | 'nft' | 'token'
  gateCollection: string | null
  gateMinUsd: number | null
  state: 'upcoming' | 'live' | 'ended'
}

export type Link = { icon: string | null; label: string; url: string }

export type Owned = Omit<Collection, 'phases' | 'symbol'> & {
  status: string
  symbol: string | null
  description: string | null
  website: string | null
  x: string | null
  links: Link[]
  royaltyPct: number
  maxPerWallet: number | null
  phases: PhaseView[]
  supply: number
  minted: number
  creator: string
  collectionAddress: string | null
  referralPct: number
  hiddenMint: boolean
  hiddenImage: string | null
  revealRequested: boolean
  revealed: boolean
  revealHash: string | null
  canAirdrop: boolean
  standard: 'core' | 'legacy' | 'compressed'
  mintMode: 'random' | 'pick'
  pricing: 'fixed' | 'curve'
  escrow: boolean
  verified: boolean
  external: boolean
  curveStartUsd: number | null
  curveStepPct: number | null
  statusMessage: string | null
  progress: number | null
  progressTotal: number | null
  refundLamports: string | null
  refundSignature: string | null
  verifyCode: string | null
  verifyTweet: string | null
  payouts?: { wallet: string; pct: number }[]
  allowlists?: Record<string, number>
  escrowInfo?: { stage: string; held: string; released: string; total: string; secondAt: string | null } | null
}

export const SETUP_LABEL: Record<string, string> = {
  DRAFT: 'Needs a zip',
  CHECKING: 'Checking zip',
  INVALID: 'Zip needs fixing',
  READY: 'Ready to pay',
  PAID: 'Starting',
  UPLOADING: 'Uploading',
  DEPLOYING: 'Deploying',
}

export const CANCELLABLE = ['DRAFT', 'INVALID', 'READY']

export const sol = (lamports: string | number | null | undefined, dp = 4) =>
  (Number(lamports ?? 0) / 1e9).toLocaleString('en-US', { maximumFractionDigits: dp })

/** For the shared collection card. */
export const asCard = (c: Owned) => c as unknown as Collection
