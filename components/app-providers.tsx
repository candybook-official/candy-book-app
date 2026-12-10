import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PropsWithChildren } from 'react'
import { MobileWalletProvider } from '@wallet-ui/react-native-web3js'
import { AppConfig } from '@/constants/app-config'
import { SessionProvider } from '@/lib/session'

// The identity Mobile Wallet Adapter shows when the app asks the wallet to connect or sign.
const identity = { name: AppConfig.name, uri: AppConfig.uri, icon: 'icons/icon-192.png' }
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 20_000 } } })

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <MobileWalletProvider chain={AppConfig.chain} endpoint={AppConfig.rpcUrl} identity={identity}>
        <SessionProvider>{children}</SessionProvider>
      </MobileWalletProvider>
    </QueryClientProvider>
  )
}
