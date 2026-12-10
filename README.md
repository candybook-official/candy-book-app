# Candybook app

**Candybook for Android and the Solana Seeker.** A native app (Expo + React Native) for [Candybook](https://candybook.fun), the Solana NFT launchpad where every payment is in $CANDYBOOK. Every transaction is built by the Candybook server and signed on the phone, in the user's own wallet, over **Mobile Wallet Adapter** (Seeker's Seed Vault, Phantom, Solflare and any MWA wallet). The app never signs for anyone and holds no secrets.

## What's in it

- **Sign-in:** Privy, the same as candybook.fun, so it's the same account: a Solana wallet app (Phantom, Solflare, Seeker's Seed Vault, any Mobile Wallet Adapter wallet, via Sign-In With Solana), email, Google, X or Discord (these get a Privy embedded wallet, like on the website).
- **Explore:** featured drops and every collection launched on Candybook.
- **Collections:** details, mint phases, your eligibility, a preview, live auctions, listings, sweeping and collection / trait offers.
- **Minting:** any number at once, prepared in groups of 25, each group approved in one wallet prompt. Short on $CANDYBOOK? The app buys the difference with SOL first.
- **NFT pages:** buy, list, change the price, cancel, make and accept offers, start an auction, bid, buy from or sell to the pool, traits, sales.
- **Marketplace:** live auctions, the newest listings and offers, every collection's floor and volume.
- **Wallet:** balances, buy / sell $CANDYBOOK, send SOL or $CANDYBOOK, your NFTs, your watchlist, your listings, offers, auctions and bids.

## How it talks to Candybook

```
Candybook app (Expo / React Native, Android)
  │  Privy: email / Google / X / Discord (embedded wallet) or Sign-In With Solana (Mobile Wallet Adapter)
  │  Signing: the embedded wallet, or the wallet app over Mobile Wallet Adapter
  │  HTTPS with the Privy access token (the same as the website)
  ▼
candybook.fun API (Next.js)
  /api/me                                        the account and its wallet
  /api/market/* · /api/pool/* · /api/auctions    the marketplace
  /api/explore · /api/c/{slug}                   collections
  /api/mint/eligibility · /prepare · /submit     the same mint flow as the website
  /api/wallet/prepare · /submit                  buying $CANDYBOOK with SOL
```

## Run it on a phone

Needs Node 20+, Java 17, the Android SDK (Android Studio installs it) and a phone with USB debugging on.

```bash
npm install
cp .env.example .env
npx expo run:android --device
```

The first build takes a while. After that, code changes reload on the phone straight away.

## Build an APK

```bash
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
```

The APK is in `android/app/build/outputs/apk/release/`.

## Settings (`.env`)

| Name | What it is |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The Candybook server, `https://www.candybook.fun` (with www: the bare domain redirects, and a redirect turns sign-in and mint requests into GETs) |
| `EXPO_PUBLIC_SOLANA_CHAIN` | `solana:mainnet` or `solana:devnet` |
| `EXPO_PUBLIC_RPC_URL` | Optional RPC for the wallet connection |
| `EXPO_PUBLIC_TOKEN_SYMBOL` | `CANDYBOOK` |
| `EXPO_PUBLIC_PRIVY_APP_ID` | The Privy app ID (the same one the website uses) |
| `EXPO_PUBLIC_PRIVY_CLIENT_ID` | The Privy app client for this Android app (package `fun.candybook.app`) |
