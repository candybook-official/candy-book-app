import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { Button, Card, Muted, Pill, T } from '@/components/ui'
import { NftTile } from '@/components/kit'
import { TxSheet, type Job } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { OfferRow, type Offer } from '@/features/offers'
import { AuctionCardView, type AuctionCard } from '@/features/market-blocks'
import { C } from '@/constants/theme'

// Your marketplace activity: listings, offers you made, offers for your NFTs, your auctions and bids.

type Mine = {
  listings: {
    id: string
    asset: string
    name: string | null
    image: string | null
    usd: number
    busy: boolean
    collectionName: string
  }[]
  offers: Offer[]
  received: Offer[]
  auctions: AuctionCard[]
  bids: AuctionCard[]
}

export function MyMarket() {
  const { user } = useSession()
  const qc = useQueryClient()
  const [job, setJob] = useState<Job | null>(null)
  const q = useQuery({
    queryKey: ['market-mine', user?.wallet],
    enabled: Boolean(user?.wallet),
    queryFn: () => api<Mine>('/api/market/mine'),
  })
  const d = q.data
  if (!d || (!d.listings.length && !d.offers.length && !d.received.length && !d.auctions.length && !d.bids.length))
    return null
  const done = (changed: boolean) => {
    setJob(null)
    if (changed) qc.invalidateQueries()
  }
  return (
    <>
      {d.received.length ? (
        <Card style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 19, marginBottom: 4 }}>
            Offers for you ({d.received.length})
          </T>
          {d.received.map((o) => (
            <View key={o.id}>
              <Muted style={{ marginTop: 6 }}>
                {o.asset
                  ? `For ${o.nftName ?? 'your NFT'}`
                  : `${o.traits ? 'Trait offer' : 'Any NFT'} · ${o.collectionName}`}
              </Muted>
              <OfferRow
                o={o}
                action={
                  <Button
                    small
                    title="Accept"
                    disabled={o.busy}
                    onPress={() => setJob(o.asset ? jobs.accept(o, o.asset) : jobs.acceptPick(o, o.collectionAddress!))}
                  />
                }
              />
            </View>
          ))}
        </Card>
      ) : null}
      {d.listings.length ? (
        <Card style={{ gap: 10 }}>
          <T w="bold" style={{ fontSize: 19 }}>
            Your listings ({d.listings.length})
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {d.listings.map((l) => (
              <View key={l.id} style={{ width: 130, gap: 6 }}>
                <NftTile
                  asset={l.asset}
                  name={l.name}
                  image={l.image}
                  price={l.usd}
                  sub={l.collectionName}
                  width={130}
                />
                <Button small kind="ghost" title="Cancel" disabled={l.busy} onPress={() => setJob(jobs.delist(l))} />
              </View>
            ))}
          </ScrollView>
        </Card>
      ) : null}
      {d.offers.length ? (
        <Card style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 19, marginBottom: 4 }}>
            Your offers ({d.offers.length})
          </T>
          {d.offers.map((o) => (
            <View key={o.id}>
              <Muted style={{ marginTop: 6 }}>
                {o.asset
                  ? `For ${o.nftName ?? 'an NFT'}`
                  : `${o.traits ? '' : 'Any '}${o.collectionName}${o.left > 1 ? ` · wants ${o.left}` : ''}`}
              </Muted>
              <OfferRow
                o={o}
                action={
                  <Button
                    small
                    kind="ghost"
                    title="Cancel"
                    disabled={o.busy}
                    onPress={() => setJob(jobs.cancelOffer(o))}
                  />
                }
              />
            </View>
          ))}
        </Card>
      ) : null}
      {d.auctions.length || d.bids.length ? (
        <Card style={{ gap: 12 }}>
          {d.auctions.length ? (
            <>
              <T w="bold" style={{ fontSize: 19 }}>
                Your auctions ({d.auctions.length})
              </T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {d.auctions.map((a) => (
                  <AuctionCardView key={a.id} a={a} width={150} />
                ))}
              </ScrollView>
            </>
          ) : null}
          {d.bids.length ? (
            <>
              <T w="bold" style={{ fontSize: 19 }}>
                Your bids ({d.bids.length})
              </T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {d.bids.map((a) => (
                  <View key={a.id} style={{ gap: 6 }}>
                    <AuctionCardView a={a} width={150} />
                    <Pill tint={a.leading ? C.mintSoft : C.pinkSoft}>
                      {a.leading ? "You're winning" : 'Outbid: bid again'}
                    </Pill>
                  </View>
                ))}
              </ScrollView>
            </>
          ) : null}
        </Card>
      ) : null}
      {job ? <TxSheet job={job} onClose={done} /> : null}
    </>
  )
}
