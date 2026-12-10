import { AppConfig } from '@/constants/app-config'
import { usd } from '@/lib/format'
import type { Job, TraitGroup } from '@/features/tx'

// Every marketplace action, the same as the website's (same server endpoints, same wording).

const sym = `$${AppConfig.tokenSymbol}`

export const jobs = {
  list: (n: { asset: string; name?: string | null }, royaltyPct: number): Job => ({
    title: `List ${n.name || 'your NFT'}`,
    body: { action: 'list', asset: n.asset },
    ask: {
      label: 'Price in USD',
      note: `Buyers pay this in ${sym} at the live price.${royaltyPct ? ` ${royaltyPct}% goes to the creator as royalty.` : ''}`,
    },
    actionLabel: 'List',
    doneText: "Listed! It's on the marketplace now.",
  }),
  delist: (l: { id: string }): Job => ({
    title: 'Cancel listing',
    body: { action: 'delist', listingId: l.id },
    actionLabel: 'Cancel listing',
    doneText: "Listing cancelled. It's back in your wallet.",
  }),
  buy: (l: { id: string; name?: string | null }): Job => ({
    title: `Buy ${l.name || 'this NFT'}`,
    body: { action: 'buy', listingId: l.id },
    actionLabel: 'Buy',
    doneText: "Bought! It's in your wallet.",
  }),
  offerNft: (asset: string, name?: string | null): Job => ({
    title: `Make an offer on ${name || 'this NFT'}`,
    body: { action: 'offer', asset },
    ask: {
      label: 'Your offer in USD',
      note: `We lock this much ${sym} (plus the fee) until the owner accepts, you cancel, or the offer ends.`,
      offer: true,
    },
    actionLabel: 'Make offer',
    doneText: 'Offer made! You can cancel it any time.',
  }),
  offerCollection: (c: { id: string; name: string; supply?: number | null }, traits: TraitGroup[] | null): Job => ({
    title: `Offer on ${c.name}`,
    body: { action: 'offer', collectionId: c.id },
    ask: {
      label: 'Your offer per NFT in USD',
      note: `Any holder can accept with an NFT from ${c.name}.`,
      offer: true,
      quantityMax: Number(c.supply) > 0 ? Number(c.supply) : 1_000_000,
      traits: traits?.length ? traits : null,
    },
    actionLabel: 'Make offer',
    doneText: 'Offer made! You can cancel it any time.',
  }),
  cancelOffer: (o: { id: string }): Job => ({
    title: 'Cancel your offer',
    body: { action: 'cancel_offer', offerId: o.id },
    actionLabel: 'Cancel offer',
    doneText: 'Offer cancelled. The tokens are back in your wallet.',
  }),
  accept: (o: { id: string }, asset: string): Job => ({
    title: 'Accept this offer',
    body: { action: 'accept', offerId: o.id, asset },
    actionLabel: 'Accept',
    doneText: 'Sold! The payment is in your wallet.',
  }),
  acceptPick: (o: { id: string; traits?: Record<string, string[]> | null }, collectionAddress: string): Job => ({
    title: 'Accept this offer',
    body: { action: 'accept', offerId: o.id },
    pick: { collectionAddress, traits: o.traits ?? null },
    actionLabel: 'Accept',
    doneText: 'Sold! The payment is in your wallet.',
  }),
  auction: (n: { asset: string; name?: string | null }, royaltyPct: number): Job => ({
    title: `Auction ${n.name || 'your NFT'}`,
    body: { action: 'auction', asset: n.asset },
    ask: {
      label: 'Starting price in USD',
      note: `Bids are paid in ${sym}. The highest bid when it ends wins.${royaltyPct ? ` ${royaltyPct}% goes to the creator as royalty.` : ''} You pay 0.01 SOL toward finishing it (back if you cancel).`,
      auction: true,
    },
    actionLabel: 'Start auction',
    doneText: 'Your auction is live!',
  }),
  bid: (a: { id: string; minNextUsd: number }, name?: string | null): Job => ({
    title: `Bid on ${name || 'this NFT'}`,
    body: { action: 'bid', auctionId: a.id },
    ask: {
      label: 'Your bid in USD',
      initial: a.minNextUsd.toFixed(2),
      note: `At least ${usd(a.minNextUsd)}. We lock it in ${sym} (plus the fee). If you're outbid it comes back to your wallet automatically.`,
    },
    actionLabel: 'Place bid',
    doneText: "Bid placed! We'll tell you if someone outbids you.",
  }),
  cancelAuction: (a: { id: string }): Job => ({
    title: 'Cancel your auction',
    body: { action: 'cancel_auction', auctionId: a.id },
    actionLabel: 'Cancel auction',
    doneText: "Auction cancelled. It's back in your wallet.",
  }),
  poolBuy: (collectionId: string, asset: string, name?: string | null): Job => ({
    title: `Buy ${name || 'NFT'} from the pool`,
    body: { collectionId, action: 'buy', asset },
    prepareUrl: '/api/pool/prepare',
    submitUrl: '/api/pool/submit',
    actionLabel: 'Buy',
    doneText: "Bought! It's in your wallet.",
  }),
  poolSell: (collectionId: string, asset: string, name?: string | null): Job => ({
    title: `Sell ${name || 'NFT'} to the pool`,
    body: { collectionId, action: 'sell', asset },
    prepareUrl: '/api/pool/prepare',
    submitUrl: '/api/pool/submit',
    actionLabel: 'Sell',
    doneText: 'Sold! The payout is in your wallet.',
  }),
  sweep: (c: { id: string; name: string }, count: number, sort: string, traits: Record<string, string[]>): Job => ({
    title: `Sweep ${c.name}`,
    body: { action: 'sweep', collectionId: c.id, count, sort, traits },
    actionLabel: 'Buy all',
    doneText: "Bought! They're in your wallet.",
  }),
  wallet: (title: string, body: Record<string, unknown>, actionLabel: string, doneText: string): Job => ({
    title,
    body,
    prepareUrl: '/api/wallet/prepare',
    submitUrl: '/api/wallet/submit',
    actionLabel,
    doneText,
  }),
  raffleBuy: (r: { id: string; title: string }, count: number, ticketUsd: number): Job => ({
    title: `Buy ${count} ${count === 1 ? 'ticket' : 'tickets'}`,
    body: { action: 'buy', raffleId: r.id, count },
    prepareUrl: '/api/raffles/prepare',
    submitUrl: '/api/raffles/submit',
    actionLabel: `Buy · ${usd(ticketUsd * count)}`,
    doneText: "You're in! Good luck in the draw.",
  }),
  raffle: (raffleId: string, action: 'refund' | 'proceeds' | 'reclaim', title: string, doneText: string): Job => ({
    title,
    body: { action, raffleId },
    prepareUrl: '/api/raffles/prepare',
    submitUrl: '/api/raffles/submit',
    actionLabel: title,
    doneText,
  }),
  raffleCreate: (body: Record<string, unknown>, onResult: (r: any) => void): Job => ({
    title: 'Start the raffle',
    body: { action: 'create', ...body },
    prepareUrl: '/api/raffles/prepare',
    submitUrl: '/api/raffles/submit',
    actionLabel: 'Start raffle',
    doneText: 'The prize is in the raffle wallet and tickets are on sale. Share the link!',
    onResult,
  }),
}
