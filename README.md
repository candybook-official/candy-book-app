# Candybook app

**Candybook for Android and the Solana Seeker.** A native app (Expo + React Native) for [Candybook](https://candybook.fun), the Solana NFT launchpad where every payment is in $CANDYBOOK. Every transaction is built by the Candybook server and signed on the phone, in the user's own wallet, over **Mobile Wallet Adapter** (Seeker's Seed Vault, Phantom, Solflare and any MWA wallet). The app never signs for anyone and holds no secrets.

## What's in it

- **Explore:** featured drops and every collection launched on Candybook.
- **Collections:** details, mint phases, your eligibility and a preview.
- **Minting:** any number at once. They're prepared in groups of 25 and each group is approved in one wallet prompt. Short on $CANDYBOOK? The app buys the difference with SOL first (one more approval).
- **Wallet:** sign in with your wallet (a free signed message, nothing onchain), your SOL and $CANDYBOOK balances, and the NFTs you hold.

Coming next: the marketplace (listings, offers, auctions), raffles, notifications, creating collections and the AI generator.

## How it talks to Candybook

```
Candybook app (Expo / React Native, Android)
  │  Mobile Wallet Adapter: connect, signMessage (sign-in), signTransactions (mints, purchases)
  │  HTTPS with a session token
  ▼
candybook.fun API (Next.js)
  /api/mobile/auth/challenge · /verify · /me   wallet sign-in (ed25519) and session tokens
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
