import { useLocalSearchParams } from 'expo-router'
import { Screen } from '@/components/kit'
import { CreateWizard } from '@/features/creator/wizard'

// Continue setting up a collection from the Dashboard.

export default function Setup() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <Screen>
      <CreateWizard id={String(id)} />
    </Screen>
  )
}
