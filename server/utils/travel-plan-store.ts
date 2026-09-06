export type StoredTravelPlan = {
  destination: string
  end_date: string
  highlights: string[]
  id: string
  start_date: string
  status: 'draft' | 'ready'
  title: string
}

const plans = new Map<string, StoredTravelPlan>([
  ['demo', {
    destination: '瀬戸内・直島',
    end_date: '2026-10-14',
    highlights: ['朝のフェリー', '地中美術館', '海辺の夕食'],
    id: 'demo',
    start_date: '2026-10-11',
    status: 'draft',
    title: '島とアートをめぐる秋休み',
  }],
])

export function findStoredTravelPlan(id: string): StoredTravelPlan | undefined {
  const plan = plans.get(id)
  return plan === undefined ? undefined : structuredClone(plan)
}

export function renameStoredTravelPlan(id: string, title: string): StoredTravelPlan | undefined {
  const plan = plans.get(id)

  if (plan === undefined) {
    return undefined
  }

  const updatedPlan: StoredTravelPlan = {
    ...plan,
    title,
  }
  plans.set(id, updatedPlan)

  return structuredClone(updatedPlan)
}

