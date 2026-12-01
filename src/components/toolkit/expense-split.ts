export type PayerMode = 'single' | 'multiple'
export type ShareMode = 'equal' | 'weight' | 'exact'

/**
 * Splits `total` evenly across `memberIds`, distributing any remainder (+1)
 * to the first members so the integer sum always matches `Math.trunc(total)`.
 */
export function splitEqually(total: number, memberIds: string[]): Record<string, string> {
  const safeTotal = Math.trunc(total)
  if (!Number.isFinite(safeTotal) || safeTotal <= 0 || memberIds.length === 0) {
    return {}
  }

  const count = memberIds.length
  const each = Math.floor(safeTotal / count)
  const remainder = safeTotal - each * count

  return Object.fromEntries(
    memberIds.map((id, index) => [id, String(each + (index < remainder ? 1 : 0))])
  )
}

/**
 * Splits `total` proportionally by member weights using the largest-remainder method
 * so the integer sum always equals `Math.trunc(total)`.
 */
export function splitByWeights(
  total: number,
  weights: Record<string, number>,
  orderedMemberIds: string[]
): Record<string, string> {
  const safeTotal = Math.trunc(total)
  if (!Number.isFinite(safeTotal) || safeTotal <= 0) {
    return {}
  }

  const active = orderedMemberIds
    .map((id) => ({ id, weight: Math.max(0, Number(weights[id] ?? 0)) }))
    .filter((item) => Number.isFinite(item.weight) && item.weight > 0)

  const totalWeight = active.reduce((sum, item) => sum + item.weight, 0)
  if (totalWeight <= 0) {
    return {}
  }

  const exactParts = active.map((item, index) => {
    const raw = (safeTotal * item.weight) / totalWeight
    const floorVal = Math.floor(raw)
    return {
      id: item.id,
      index,
      floorVal,
      fraction: raw - floorVal,
    }
  })

  let remainder = safeTotal - exactParts.reduce((sum, item) => sum + item.floorVal, 0)
  const byRemainder = [...exactParts].sort(
    (a, b) => b.fraction - a.fraction || a.index - b.index
  )

  for (let i = 0; i < byRemainder.length && remainder > 0; i++) {
    byRemainder[i].floorVal += 1
    remainder -= 1
  }

  return Object.fromEntries(exactParts.map((item) => [item.id, String(item.floorVal)]))
}

export function sumAllocations(
  allocations: Record<string, string>,
  validMemberIds?: Set<string>
): number {
  return Object.entries(allocations).reduce((sum, [id, value]) => {
    if (validMemberIds && !validMemberIds.has(id)) return sum
    const num = Number(value)
    return sum + (Number.isFinite(num) && num > 0 ? Math.trunc(num) : 0)
  }, 0)
}

export function detectExpenseModes(
  totalAmount: number,
  payers: Array<{ membershipId: string; amount: number }>,
  shares: Array<{ membershipId: string; amount: number }>,
  fallbackMemberId: string
): {
  payerMode: PayerMode
  singlePayerId: string
  shareMode: ShareMode
  selectedShareIds: string[]
} {
  const positivePayers = payers.filter((p) => p.amount > 0)
  const payerMode: PayerMode = positivePayers.length <= 1 ? 'single' : 'multiple'
  const singlePayerId = positivePayers[0]?.membershipId ?? fallbackMemberId

  const positiveShares = shares.filter((s) => s.amount > 0)
  const selectedShareIds = positiveShares.map((s) => s.membershipId)

  let shareMode: ShareMode = 'exact'
  if (positiveShares.length > 0 && totalAmount > 0) {
    const expectedEqual = splitEqually(totalAmount, selectedShareIds)
    const matchesEqual = positiveShares.every(
      (s) => Number(expectedEqual[s.membershipId] ?? -1) === s.amount
    )
    if (matchesEqual) {
      shareMode = 'equal'
    }
  }

  return { payerMode, singlePayerId, shareMode, selectedShareIds }
}
