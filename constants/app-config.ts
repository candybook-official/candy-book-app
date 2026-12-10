import { clusterApiUrl } from '@solana/web3.js'
import type { Chain } from '@solana-mobile/mobile-wallet-adapter-protocol'

/**
 * Candybook app settings. The app talks only to the Candybook server (EXPO_PUBLIC_API_URL), which builds
 * every transaction; the phone's wallet signs them. No secret ships in the APK.
 */
export class AppConfig {
  static name = 'Candybook'
  static uri = 'https://candybook.fun'
  static apiUrl = (process.env.EXPO_PUBLIC_API_URL || 'https://www.candybook.fun').replace(/\/+$/, '')
  static chain: Chain = (process.env.EXPO_PUBLIC_SOLANA_CHAIN as Chain) || 'solana:mainnet'
  static rpcUrl =
    process.env.EXPO_PUBLIC_RPC_URL || clusterApiUrl(AppConfig.chain === 'solana:devnet' ? 'devnet' : 'mainnet-beta')
  static tokenSymbol = process.env.EXPO_PUBLIC_TOKEN_SYMBOL || 'CANDYBOOK'
  static privyAppId = process.env.EXPO_PUBLIC_PRIVY_APP_ID || ''
  static privyClientId = process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID || ''
  /** The app's deep-link scheme (app.json), used for sign-in redirects. */
  static scheme = 'candybook'
}
