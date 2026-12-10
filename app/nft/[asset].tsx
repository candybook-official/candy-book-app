import { useState } from 'react'
import { Linking, Pressable, RefreshControl, View } from 'react-native'
import { Image } from 'expo-image'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api, withMe } from '@/lib/api'
import { useSession } from '@/lib/session'
import { useNeedSignIn } from '@/lib/need'
import { img, short, usd } from '@/lib/format'
import { Button, Card, ErrorBox, Loading, Muted, Pill, T } from '@/components/ui'
import { Field, Screen, Sheet } from '@/components/kit'
import { TxSheet, type Job } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { AuctionBox, type Auction } from '@/features/auction'
import { OfferRow, type Offer } from '@/features/offers'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { formatError } from '@/utils/format-error'

// One NFT: picture, traits, owner, and everything you can do with it on the marketplace.

type Nft = {
  id: string
  name: string
  image: string | null
  description: string | null
  attributes: { trait_type: string; value: unknown }[]
  owner: string
  collection: string | null
  collectionName: string | null
  slug: string | null
}
type Market = {
  tradable: boolean
  collectionId: string
  collectionName: string
  slug: string
  verified: boolean
  royaltyPct: number
  rarity: { rank: number; of: number } | null
  owner: string
  mine: boolean
  listing: { id: string; usd: number; seller: string; busy: boolean } | null
  offers: Offer[]
  collectionOffers: Offer[]
  auction: Auction | null
  sales: { usd: number; buyer: string; seller: string; at: string; signature: string }[]
  poolSale: { usd: number; busy: boolean } | null
  pool: { sellNetUsd: number | null; buyUsd: number } | null
}

export default function NftScreen() {
  const { asset } = useLocalSearchParams<{ asset: string }>()
  const { user } = useSession()
  const need = useNeedSignIn()
  const [job, setJob] = useState<Job | null>(null)
  const [reprice, setReprice] = useState(false)
  const nft = useQuery({
    queryKey: ['nft', asset],
    queryFn: () => api<{ nft: Nft }>(`/api/nft/${asset}`, { auth: false }),
  })
  const m = useQuery({
    queryKey: ['nft-market', asset, user?.wallet],
    queryFn: () => api<Market>(withMe(`/api/market/nft/${asset}`, user?.wallet), { auth: false }),
  })
  const n = nft.data?.nft
  const k = m.data
  const name = n?.name

  if (nft.isLoading) return <Loading label="Opening the NFT" />
  if (nft.error || !n) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorBox message={nft.error ? (nft.error as Error).message : 'NFT not found'} onRetry={() => nft.refetch()} />
      </View>
    )
  }
  const owner = Boolean(k?.mine)
  const done = (changed: boolean) => {
    setJob(null)
    if (changed) {
      m.refetch()
      nft.refetch()
    }
  }

  return (
    <Screen
      refresh={
        <RefreshControl
          refreshing={m.isRefetching}
          onRefresh={() => void Promise.all([m.refetch(), nft.refetch()])}
          tintColor={C.pinkDeep}
          colors={[C.pinkDeep]}
        />
      }
    >
      <Stack.Screen options={{ title: name || 'NFT' }} />
      <Card style={{ padding: 10, gap: 12 }}>
        <Image
          source={img(n.image) ? { uri: img(n.image) } : undefined}
          style={{ width: '100%', aspectRatio: 1, borderRadius: 18, backgroundColor: C.pinkSoft }}
          contentFit="cover"
          transition={150}
        />
        <View style={{ paddingHorizontal: 4, gap: 6, paddingBottom: 4 }}>
          <T w="bold" style={{ fontSize: 24 }}>
            {name}
          </T>
          {k?.slug || n.slug ? (
            <Pressable
              onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: (k?.slug || n.slug)! } })}
              accessibilityRole="link"
            >
              <T w="semibold" style={{ color: C.pinkDeep }}>
                {k?.collectionName || n.collectionName} ›
              </T>
            </Pressable>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {k?.rarity ? (
              <Pill tint={C.yellow}>{`Rank #${k.rarity.rank} of ${k.rarity.of.toLocaleString()}`}</Pill>
            ) : null}
            <Pill tint={C.lilacSoft}>{`Owner: ${owner ? 'you' : short(k?.owner || n.owner)}`}</Pill>
          </View>
          {n.description ? <Muted style={{ fontSize: 14 }}>{n.description}</Muted> : null}
        </View>
      </Card>

      {m.isLoading ? (
        <Loading />
      ) : !k?.tradable ? null : k.auction ? (
        <AuctionBox
          a={k.auction}
          name={name}
          onBid={() => need(() => setJob(jobs.bid(k.auction!, name)))}
          onCancel={() => setJob(jobs.cancelAuction(k.auction!))}
        />
      ) : (
        <Card style={{ gap: 12 }}>
          {k.poolSale ? (
            <>
              <Muted>For sale in the pool</Muted>
              <T w="bold" style={{ fontSize: 28 }}>
                {usd(k.poolSale.usd)}
              </T>
              <Muted>The curve price now, paid in ${AppConfig.tokenSymbol}, plus the fee.</Muted>
              <Button
                title={k.poolSale.busy ? 'Being bought…' : 'Buy from the pool'}
                disabled={k.poolSale.busy}
                onPress={() => need(() => setJob(jobs.poolBuy(k.collectionId, n.id, name)))}
              />
            </>
          ) : k.listing ? (
            <>
              <Muted>Listed for</Muted>
              <T w="bold" style={{ fontSize: 28 }}>
                {usd(k.listing.usd)}
              </T>
              <Muted>Paid in ${AppConfig.tokenSymbol} at the live price, plus the fee.</Muted>
              {owner ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button kind="ghost" title="Change price" style={{ flex: 1 }} onPress={() => setReprice(true)} />
                  <Button
                    kind="ghost"
                    title="Cancel listing"
                    style={{ flex: 1 }}
                    disabled={k.listing.busy}
                    onPress={() => setJob(jobs.delist(k.listing!))}
                  />
                </View>
              ) : (
                <Button
                  title={k.listing.busy ? 'Being bought…' : 'Buy now'}
                  disabled={k.listing.busy}
                  onPress={() => need(() => setJob(jobs.buy({ ...k.listing!, name })))}
                />
              )}
            </>
          ) : owner ? (
            <>
              <Muted>Not listed.</Muted>
              <Button title="List for sale" onPress={() => setJob(jobs.list({ asset: n.id, name }, k.royaltyPct))} />
              <Button
                kind="lilac"
                title="Start an auction"
                onPress={() => setJob(jobs.auction({ asset: n.id, name }, k.royaltyPct))}
              />
              {k.pool?.sellNetUsd ? (
                <Button
                  kind="mint"
                  title={`Sell to the pool · ${usd(k.pool.sellNetUsd)}`}
                  onPress={() => setJob(jobs.poolSell(k.collectionId, n.id, name))}
                />
              ) : null}
            </>
          ) : (
            <Muted>Not for sale right now. You can still make an offer.</Muted>
          )}
          {!owner && !k.poolSale ? (
            <Button kind="ghost" title="Make an offer" onPress={() => need(() => setJob(jobs.offerNft(n.id, name)))} />
          ) : null}
          {k.royaltyPct > 0 ? <Muted>{k.royaltyPct}% of every sale goes to the creator.</Muted> : null}
        </Card>
      )}

      {k?.offers.length ? (
        <Card style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 18, marginBottom: 4 }}>
            Offers on this NFT
          </T>
          {k.offers.map((o) => (
            <OfferRow
              key={o.id}
              o={o}
              action={
                o.mine ? (
                  <Button
                    small
                    kind="ghost"
                    title="Cancel"
                    disabled={o.busy}
                    onPress={() => setJob(jobs.cancelOffer(o))}
                  />
                ) : owner ? (
                  <Button small title="Accept" disabled={o.busy} onPress={() => setJob(jobs.accept(o, n.id))} />
                ) : null
              }
            />
          ))}
        </Card>
      ) : null}

      {k?.collectionOffers.length ? (
        <Card style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 18, marginBottom: 4 }}>
            Best collection offers
          </T>
          {k.collectionOffers.map((o) => (
            <OfferRow
              key={o.id}
              o={o}
              action={
                owner && !o.mine ? (
                  <Button small title="Accept" disabled={o.busy} onPress={() => setJob(jobs.accept(o, n.id))} />
                ) : null
              }
            />
          ))}
        </Card>
      ) : null}

      {n.attributes?.length ? (
        <Card style={{ gap: 10 }}>
          <T w="bold" style={{ fontSize: 18 }}>
            Traits
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {n.attributes.map((a, i) => (
              <View
                key={i}
                style={{
                  minWidth: '30%',
                  flexGrow: 1,
                  padding: 10,
                  borderRadius: 14,
                  borderWidth: 2,
                  borderColor: C.border,
                  backgroundColor: C.bg,
                }}
              >
                <Muted style={{ fontSize: 11 }}>{a.trait_type}</Muted>
                <T w="semibold">{String(a.value)}</T>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {k?.sales.length ? (
        <Card style={{ gap: 8 }}>
          <T w="bold" style={{ fontSize: 18 }}>
            Sales
          </T>
          {k.sales.map((s) => (
            <Pressable
              key={s.signature}
              onPress={() => Linking.openURL(`https://solscan.io/tx/${s.signature}`)}
              style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}
            >
              <Muted>
                {short(s.seller)} → {short(s.buyer)} · {new Date(s.at).toLocaleDateString()}
              </Muted>
              <T w="semibold">{usd(s.usd)}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {job ? <TxSheet job={job} onClose={done} /> : null}
      {reprice && k?.listing ? (
        <Reprice listing={k.listing} name={name} onClose={(changed) => (setReprice(false), changed && m.refetch())} />
      ) : null}
    </Screen>
  )
}

/** A new price for your listing (no transaction: the NFT stays where it is). */
function Reprice({
  listing,
  name,
  onClose,
}: {
  listing: { id: string; usd: number }
  name?: string
  onClose: (changed: boolean) => void
}) {
  const [price, setPrice] = useState(String(listing.usd))
  const [error, setError] = useState('')
  return (
    <Sheet title={`New price for ${name || 'your NFT'}`} onClose={() => onClose(false)}>
      <Field
        label="Price in USD"
        prefix="$"
        value={price}
        onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))}
        keyboardType="decimal-pad"
        autoFocus
      />
      {error ? <Muted style={{ color: C.down }}>{error}</Muted> : null}
      <Button
        title="Save price"
        disabled={!(Number(price) > 0)}
        onPress={async () => {
          setError('')
          try {
            await api('/api/market/price', { body: { listingId: listing.id, usd: price } })
            onClose(true)
          } catch (e) {
            setError(formatError(e))
          }
        }}
      />
    </Sheet>
  )
}
