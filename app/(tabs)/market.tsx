import { RefreshControl } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Muted, T } from '@/components/ui'
import { Screen } from '@/components/kit'
import { AuctionStrip, ListingsFeed, OffersFeed, TopCollections } from '@/features/market-blocks'
import { C } from '@/constants/theme'

// Marketplace: live auctions, the newest listings and offers, and every collection's numbers.

export default function MarketTab() {
  const qc = useQueryClient()
  const [refreshing, setRefreshing] = useState(false)
  const refresh = async () => {
    setRefreshing(true)
    await qc.invalidateQueries()
    setRefreshing(false)
  }
  return (
    <Screen
      top
      refresh={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />
      }
    >
      <T w="bold" style={{ fontSize: 30 }}>
        Marketplace
      </T>
      <Muted style={{ fontSize: 14, marginTop: -10 }}>
        Buy, sell, bid and make offers. Every payment is in $CANDYBOOK.
      </Muted>
      <AuctionStrip />
      <ListingsFeed />
      <OffersFeed />
      <TopCollections />
    </Screen>
  )
}
