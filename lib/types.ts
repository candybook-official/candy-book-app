export type Phase = {
  idx: number
  name: string
  state: 'live' | 'upcoming' | 'ended'
  priceUsd: number
  startAt: string | null
  endAt: string | null
  walletLimit: number | null
  gate: string
}

export type Collection = {
  id: string
  slug: string
  name: string
  symbol: string
  description: string | null
  image: string | null
  banner: string | null
  status: string
  phase: 'live' | 'upcoming' | 'ended' | 'setup'
  phases: Phase[]
  supply: number
  minted: number
  priceUsd: number
  royaltyPct: number
  verified: boolean
  featured: boolean
  hidden: boolean
  hiddenImage: string | null
  mintMode: 'random' | 'pick'
  pricing: 'fixed' | 'curve'
  external: boolean
  suspended: boolean
  suspendedReason: string | null
  x: string | null
  website: string | null
  collectionAddress: string | null
}

export type Pool = { buyUsd: number; startUsd: number; stepPct: number } | null

export type Elig = { idx: number; ok: boolean; reason: string | null; limit: number | null; minted: number }

export type Prepared = { id: string; transaction: string; summary: string; asset?: string }

export type Nft = {
  id: string
  name: string
  image: string | null
  collectionName?: string | null
  thirdParty?: boolean
}
