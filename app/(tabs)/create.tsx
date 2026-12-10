import { useState } from 'react'
import { Screen } from '@/components/kit'
import { Button } from '@/components/ui'
import { TopBar } from '@/components/top-bar'
import { CreateWizard } from '@/features/creator/wizard'

// Create: launch a new collection on Solana (details → zip → pay → live).

export default function CreateTab() {
  const [run, setRun] = useState(0)
  return (
    <Screen top>
      <TopBar title="Create" sub="Upload your art, set your price and go live on Solana." />
      <CreateWizard key={run} />
      <Button kind="ghost" small title="Start another new collection" onPress={() => setRun((n) => n + 1)} />
    </Screen>
  )
}
