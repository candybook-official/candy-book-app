import { useState } from 'react'
import { View } from 'react-native'
import { Button, Muted } from '@/components/ui'
import { Field, Segmented, Sheet } from '@/components/kit'
import { TxSheet, type Job } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { AppConfig } from '@/constants/app-config'

// Buy $CANDYBOOK with SOL, sell it for SOL, or send SOL / $CANDYBOOK to another wallet.

const sym = `$${AppConfig.tokenSymbol}`
type Kind = 'buy' | 'sell' | 'send'

export function WalletActions({ onChanged }: { onChanged: () => void }) {
  const [open, setOpen] = useState<Kind | null>(null)
  const [job, setJob] = useState<Job | null>(null)
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button small title={`Buy`} style={{ flex: 1 }} onPress={() => setOpen('buy')} />
        <Button small kind="lilac" title="Sell" style={{ flex: 1 }} onPress={() => setOpen('sell')} />
        <Button small kind="mint" title="Send" style={{ flex: 1 }} onPress={() => setOpen('send')} />
      </View>
      {open ? (
        <ActionSheet kind={open} onClose={() => setOpen(null)} onRun={(j) => (setOpen(null), setJob(j))} />
      ) : null}
      {job ? <TxSheet job={job} onClose={(changed) => (setJob(null), changed && onChanged())} /> : null}
    </>
  )
}

function ActionSheet({ kind, onClose, onRun }: { kind: Kind; onClose: () => void; onRun: (j: Job) => void }) {
  const [amount, setAmount] = useState('')
  const [asset, setAsset] = useState<'TOKEN' | 'SOL'>('TOKEN')
  const [to, setTo] = useState('')
  const cents = Math.round(Number(amount) * 100)
  if (kind === 'buy') {
    return (
      <Sheet title={`Buy ${sym}`} onClose={onClose}>
        <Field
          label="How much, in USD"
          prefix="$"
          value={amount}
          onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          autoFocus
          note={`Paid with SOL from your wallet, swapped to ${sym} at the live price.`}
        />
        <Button
          title="Continue"
          disabled={!(cents >= 100)}
          onPress={() =>
            onRun(
              jobs.wallet(
                `Buy ${sym}`,
                { action: 'buy', cents, exact: true },
                'Buy',
                `Done! The ${sym} is in your wallet.`,
              ),
            )
          }
        />
      </Sheet>
    )
  }
  if (kind === 'sell') {
    return (
      <Sheet title={`Sell ${sym}`} onClose={onClose}>
        <Field
          label="How much, in USD"
          prefix="$"
          value={amount}
          onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          autoFocus
          note="You get SOL at the live price."
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            kind="ghost"
            title="Sell all"
            style={{ flex: 1 }}
            onPress={() =>
              onRun(
                jobs.wallet(
                  `Sell all ${sym}`,
                  { action: 'sell', all: true },
                  'Sell',
                  'Sold! The SOL is in your wallet.',
                ),
              )
            }
          />
          <Button
            title="Continue"
            style={{ flex: 1.3 }}
            disabled={!(cents >= 100)}
            onPress={() =>
              onRun(jobs.wallet(`Sell ${sym}`, { action: 'sell', cents }, 'Sell', 'Sold! The SOL is in your wallet.'))
            }
          />
        </View>
      </Sheet>
    )
  }
  return (
    <Sheet title="Send" onClose={onClose}>
      <Segmented
        options={[
          ['TOKEN', sym],
          ['SOL', 'SOL'],
        ]}
        value={asset}
        onChange={setAsset}
      />
      <Field
        label="To (a Solana wallet address)"
        value={to}
        onChangeText={(v) => setTo(v.trim())}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Wallet address"
      />
      <Field
        label={`Amount in ${asset === 'SOL' ? 'SOL' : sym}`}
        value={amount}
        onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))}
        keyboardType="decimal-pad"
      />
      <Muted>Check the address: a transfer can&apos;t be undone.</Muted>
      <Button
        title="Continue"
        disabled={!to || !(Number(amount) > 0)}
        onPress={() => onRun(jobs.wallet('Send', { action: 'withdraw', asset, to, amount }, 'Send', 'Sent!'))}
      />
    </Sheet>
  )
}
