import { useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import {
  createRoomExpense,
  createRoomSettlement,
  deleteRoomExpense,
  updateRoomExpense,
  type RoomExpenseBook,
} from '../../api'
import type { Room } from '../../types'
import { detectExpenseModes, splitByWeights, splitEqually, type PayerMode, type ShareMode } from './expense-split'

type Expense = RoomExpenseBook['expenses'][number]
type Transfer = { fromMembershipId: string; toMembershipId: string; amount: number }

export interface RoomExpenseEditorProps {
  expenseId: string
  expenseTitle: string
  setExpenseTitle: (value: string) => void
  expenseTotal: string
  setExpenseTotal: (value: string) => void
  expenseNote: string
  setExpenseNote: (value: string) => void
  payerMode: PayerMode
  onChangePayerMode: (mode: PayerMode) => void
  singlePayerId: string
  setSinglePayerId: (id: string) => void
  payers: Record<string, string>
  setPayers: Dispatch<SetStateAction<Record<string, string>>>
  effectivePayers: Record<string, string>
  shareMode: ShareMode
  onChangeShareMode: (mode: ShareMode) => void
  selectedShareIds: string[]
  setSelectedShareIds: Dispatch<SetStateAction<string[]>>
  shareWeights: Record<string, string>
  setShareWeights: Dispatch<SetStateAction<Record<string, string>>>
  shares: Record<string, string>
  setShares: Dispatch<SetStateAction<Record<string, string>>>
  effectiveShares: Record<string, string>
  expenseMembers: Array<{ id: string; displayName: string }>
  onSaveExpense: (event: FormEvent) => void
  onBeginEdit: (expense: Expense) => void
  onCancelEdit: () => void
  onDeleteExpense: (expenseId: string) => void
  onConfirmTransfer: (transfer: Transfer) => void
}

interface UseRoomExpensesArgs {
  room: Room
  roomId: string
  token: string
  book: RoomExpenseBook | null
  busy: boolean
  action: (run: () => Promise<unknown>) => Promise<boolean>
  refresh: () => Promise<void>
  setError: (message: string) => void
}

export function useRoomExpenses({
  room,
  roomId,
  token,
  book,
  busy,
  action,
  refresh,
  setError,
}: UseRoomExpensesArgs): RoomExpenseEditorProps & { busy: boolean; room: Room; book: RoomExpenseBook | null } {
  const [expenseId, setExpenseId] = useState('')
  const [expenseTitle, setExpenseTitle] = useState('')
  const [expenseTotal, setExpenseTotal] = useState('')
  const [expenseNote, setExpenseNote] = useState('')
  const [payerMode, setPayerMode] = useState<PayerMode>('single')
  const [singlePayerId, setSinglePayerId] = useState('')
  const [payers, setPayers] = useState<Record<string, string>>({})
  const [shareMode, setShareMode] = useState<ShareMode>('equal')
  const [selectedShareIds, setSelectedShareIds] = useState<string[] | null>(null)
  const [shareWeights, setShareWeights] = useState<Record<string, string> | null>(null)
  const [shares, setShares] = useState<Record<string, string>>({})

  const expenseMembers = useMemo(() => {
    const members = new globalThis.Map(
      room.members.map((member) => [member.id, { id: member.id, displayName: member.displayName }])
    )
    const oldExpense = book?.expenses.find((expense) => expense.id === expenseId)
    ;[...(oldExpense?.payers ?? []), ...(oldExpense?.shares ?? [])].forEach((member) => {
      if (!members.has(member.membershipId)) {
        members.set(member.membershipId, {
          id: member.membershipId,
          displayName: `${member.displayName} (đã rời phòng)`,
        })
      }
    })
    return [...members.values()]
  }, [room.members, book, expenseId])

  const resolvedSinglePayerId = useMemo(() => {
    if (singlePayerId && expenseMembers.some((member) => member.id === singlePayerId)) {
      return singlePayerId
    }
    return room.member.id
  }, [singlePayerId, expenseMembers, room.member.id])

  const resolvedSelectedShareIds = useMemo(() => {
    const baseIds = selectedShareIds ?? room.members.map((member) => member.id)
    const valid = new Set(expenseMembers.map((member) => member.id))
    return baseIds.filter((id) => valid.has(id))
  }, [selectedShareIds, room.members, expenseMembers])

  const resolvedShareWeights = useMemo(
    () => shareWeights ?? Object.fromEntries(expenseMembers.map((member) => [member.id, '1'])),
    [shareWeights, expenseMembers]
  )
  const parsedExpenseTotal = Math.max(0, Math.trunc(Number(expenseTotal) || 0))

  const effectivePayers = useMemo(() => {
    if (payerMode === 'single') {
      return parsedExpenseTotal > 0 ? { [resolvedSinglePayerId]: String(parsedExpenseTotal) } : {}
    }
    return payers
  }, [payerMode, parsedExpenseTotal, resolvedSinglePayerId, payers])

  const effectiveShares = useMemo(() => {
    if (shareMode === 'equal') {
      const orderedSelected = expenseMembers
        .map((member) => member.id)
        .filter((id) => resolvedSelectedShareIds.includes(id))
      return splitEqually(parsedExpenseTotal, orderedSelected)
    }
    if (shareMode === 'weight') {
      const numericWeights = Object.fromEntries(
        Object.entries(resolvedShareWeights).map(([id, value]) => [id, Number(value) || 0])
      )
      return splitByWeights(parsedExpenseTotal, numericWeights, expenseMembers.map((member) => member.id))
    }
    return shares
  }, [shareMode, expenseMembers, resolvedSelectedShareIds, parsedExpenseTotal, resolvedShareWeights, shares])

  function resetExpenseForm() {
    setExpenseId('')
    setExpenseTitle('')
    setExpenseTotal('')
    setExpenseNote('')
    setPayerMode('single')
    setSinglePayerId('')
    setPayers({})
    setShareMode('equal')
    setSelectedShareIds(null)
    setShareWeights(null)
    setShares({})
  }

  function handleChangePayerMode(nextMode: PayerMode) {
    if (nextMode === payerMode) return
    if (nextMode === 'multiple') {
      setPayers(effectivePayers)
    } else {
      const topPayer = Object.entries(effectivePayers)
        .filter(([, value]) => Number(value) > 0)
        .sort((a, b) => Number(b[1]) - Number(a[1]))[0]?.[0]
      if (topPayer) setSinglePayerId(topPayer)
    }
    setPayerMode(nextMode)
  }

  function handleChangeShareMode(nextMode: ShareMode) {
    if (nextMode === shareMode) return
    if (nextMode === 'exact') {
      setShares(effectiveShares)
    } else if (nextMode === 'equal') {
      const activeIds = Object.entries(effectiveShares)
        .filter(([, value]) => Number(value) > 0)
        .map(([id]) => id)
      setSelectedShareIds(activeIds.length > 0 ? activeIds : expenseMembers.map((member) => member.id))
    } else if (nextMode === 'weight') {
      const activeSet = new Set(
        Object.entries(effectiveShares)
          .filter(([, value]) => Number(value) > 0)
          .map(([id]) => id)
      )
      setShareWeights(
        Object.fromEntries(
          expenseMembers.map((member) => [member.id, activeSet.size === 0 || activeSet.has(member.id) ? '1' : '0'])
        )
      )
    }
    setShareMode(nextMode)
  }

  function beginEdit(expense: Expense) {
    setExpenseId(expense.id)
    setExpenseTitle(expense.title)
    setExpenseTotal(String(expense.totalAmount))
    setExpenseNote(expense.note)
    setPayers(Object.fromEntries(expense.payers.map((payer) => [payer.membershipId, String(payer.amount)])))
    setShares(Object.fromEntries(expense.shares.map((share) => [share.membershipId, String(share.amount)])))
    const detected = detectExpenseModes(expense.totalAmount, expense.payers, expense.shares, room.member.id)
    setPayerMode(detected.payerMode)
    setSinglePayerId(detected.singlePayerId)
    setShareMode(detected.shareMode)
    setSelectedShareIds(detected.selectedShareIds)
    setShareWeights(null)
  }

  async function saveExpense(event: FormEvent) {
    event.preventDefault()
    const total = Math.trunc(Number(expenseTotal))
    if (!Number.isFinite(total) || total <= 0) {
      setError('Tổng tiền phải là số nguyên dương.')
      return
    }

    const payerRows = Object.entries(effectivePayers)
      .filter(([, value]) => Number(value) > 0)
      .map(([membershipId, value]) => ({ membershipId, amount: Math.trunc(Number(value)) }))
    const shareRows = Object.entries(effectiveShares)
      .filter(([, value]) => Number(value) > 0)
      .map(([membershipId, value]) => ({ membershipId, amount: Math.trunc(Number(value)) }))

    if (
      payerRows.length === 0 ||
      shareRows.length === 0 ||
      payerRows.reduce((sum, row) => sum + row.amount, 0) !== total ||
      shareRows.reduce((sum, row) => sum + row.amount, 0) !== total
    ) {
      setError('Tổng tiền người trả và phần chia phải bằng tổng khoản chi.')
      return
    }

    const payload = {
      title: expenseTitle,
      totalAmount: total,
      note: expenseNote || undefined,
      payers: payerRows,
      shares: shareRows,
    }
    const saved = await action(() =>
      expenseId
        ? updateRoomExpense(roomId, expenseId, payload, token)
        : createRoomExpense(roomId, payload, token)
    )
    if (saved) {
      resetExpenseForm()
      void refresh()
    }
  }

  async function deleteExpense(id: string) {
    if (await action(() => deleteRoomExpense(roomId, id, token))) void refresh()
  }

  async function confirmTransfer(transfer: Transfer) {
    if (await action(() => createRoomSettlement(roomId, transfer, token))) void refresh()
  }

  return {
    room,
    book,
    busy,
    expenseId,
    expenseTitle,
    setExpenseTitle,
    expenseTotal,
    setExpenseTotal,
    expenseNote,
    setExpenseNote,
    payerMode,
    onChangePayerMode: handleChangePayerMode,
    singlePayerId: resolvedSinglePayerId,
    setSinglePayerId,
    payers,
    setPayers,
    effectivePayers,
    shareMode,
    onChangeShareMode: handleChangeShareMode,
    selectedShareIds: resolvedSelectedShareIds,
    setSelectedShareIds: (updater) =>
      setSelectedShareIds((previous) => {
        const base = previous ?? room.members.map((member) => member.id)
        return typeof updater === 'function' ? updater(base) : updater
      }),
    shareWeights: resolvedShareWeights,
    setShareWeights: (updater) =>
      setShareWeights((previous) => {
        const base = previous ?? Object.fromEntries(expenseMembers.map((member) => [member.id, '1']))
        return typeof updater === 'function' ? updater(base) : updater
      }),
    shares,
    setShares,
    effectiveShares,
    expenseMembers,
    onSaveExpense: saveExpense,
    onBeginEdit: beginEdit,
    onCancelEdit: resetExpenseForm,
    onDeleteExpense: (id) => void deleteExpense(id),
    onConfirmTransfer: (transfer) => void confirmTransfer(transfer),
  }
}
