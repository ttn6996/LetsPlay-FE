import type React from 'react'
import { CheckOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons'
import { money } from './toolkit-types'
import type { RoomExpenseBook } from '../../api'
import type { Room } from '../../types'
import { type PayerMode, type ShareMode, sumAllocations } from './expense-split'

interface ExpensesPanelProps {
  room: Room
  book: RoomExpenseBook | null
  busy: boolean
  expenseId: string
  expenseTitle: string
  setExpenseTitle: (val: string) => void
  expenseTotal: string
  setExpenseTotal: (val: string) => void
  expenseNote: string
  setExpenseNote: (val: string) => void
  payerMode: PayerMode
  onChangePayerMode: (mode: PayerMode) => void
  singlePayerId: string
  setSinglePayerId: (id: string) => void
  payers: Record<string, string>
  setPayers: React.Dispatch<React.SetStateAction<Record<string, string>>>
  effectivePayers: Record<string, string>
  shareMode: ShareMode
  onChangeShareMode: (mode: ShareMode) => void
  selectedShareIds: string[]
  setSelectedShareIds: React.Dispatch<React.SetStateAction<string[]>>
  shareWeights: Record<string, string>
  setShareWeights: React.Dispatch<React.SetStateAction<Record<string, string>>>
  shares: Record<string, string>
  setShares: React.Dispatch<React.SetStateAction<Record<string, string>>>
  effectiveShares: Record<string, string>
  expenseMembers: Array<{ id: string; displayName: string }>
  onSaveExpense: (e: React.FormEvent) => void
  onBeginEdit: (e: RoomExpenseBook['expenses'][number]) => void
  onCancelEdit: () => void
  onDeleteExpense: (expenseId: string) => void
  onConfirmTransfer: (transfer: {
    fromMembershipId: string
    toMembershipId: string
    amount: number
  }) => void
}

function AllocationStatus({ total, current }: { total: number; current: number }) {
  if (total <= 0) return null
  const diff = total - current
  if (diff === 0) {
    return <span className="expense-status-pill ok">Khớp {money(total)} ✓</span>
  }
  if (diff > 0) {
    return <span className="expense-status-pill warn">Thiếu {money(diff)}</span>
  }
  return <span className="expense-status-pill err">Vượt {money(-diff)}</span>
}

export function ExpensesPanel({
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
  onChangePayerMode,
  singlePayerId,
  setSinglePayerId,
  payers,
  setPayers,
  effectivePayers,
  shareMode,
  onChangeShareMode,
  selectedShareIds,
  setSelectedShareIds,
  shareWeights,
  setShareWeights,
  shares,
  setShares,
  effectiveShares,
  expenseMembers,
  onSaveExpense,
  onBeginEdit,
  onCancelEdit,
  onDeleteExpense,
  onConfirmTransfer,
}: ExpensesPanelProps) {
  const validMemberIds = new Set(expenseMembers.map((m) => m.id))
  const parsedTotal = Math.max(0, Math.trunc(Number(expenseTotal) || 0))
  const payerSum = sumAllocations(effectivePayers, validMemberIds)
  const shareSum = sumAllocations(effectiveShares, validMemberIds)
  const payerRemaining = parsedTotal - payerSum
  const shareRemaining = parsedTotal - shareSum

  const activeSinglePayer =
    expenseMembers.find((m) => m.id === singlePayerId) ?? expenseMembers[0]

  const allShareIds = expenseMembers.map((m) => m.id)
  const selectedSet = new Set(selectedShareIds.filter((id) => validMemberIds.has(id)))
  const allSelected = expenseMembers.length > 0 && selectedSet.size === expenseMembers.length

  const totalWeights = expenseMembers.reduce((sum, m) => {
    const w = Number(shareWeights[m.id] ?? 0)
    return sum + (Number.isFinite(w) && w > 0 ? w : 0)
  }, 0)

  const toggleShareMember = (memberId: string) => {
    setSelectedShareIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    )
  }

  const adjustWeight = (memberId: string, delta: number) => {
    setShareWeights((prev) => {
      const current = Math.max(0, Math.trunc(Number(prev[memberId] ?? 0) || 0))
      return { ...prev, [memberId]: String(Math.max(0, current + delta)) }
    })
  }

  const fillRemainingPayer = (memberId: string) => {
    if (payerRemaining <= 0) return
    const current = Math.max(0, Math.trunc(Number(payers[memberId] || 0)))
    setPayers({ ...payers, [memberId]: String(current + payerRemaining) })
  }

  const fillRemainingShare = (memberId: string) => {
    if (shareRemaining <= 0) return
    const current = Math.max(0, Math.trunc(Number(shares[memberId] || 0)))
    setShares({ ...shares, [memberId]: String(current + shareRemaining) })
  }

  const applyEqualToExact = () => {
    const count = expenseMembers.length
    if (parsedTotal <= 0 || count === 0) return
    const each = Math.floor(parsedTotal / count)
    const remainder = parsedTotal - each * count
    setShares(
      Object.fromEntries(
        expenseMembers.map((m, i) => [m.id, String(each + (i < remainder ? 1 : 0))])
      )
    )
  }

  return (
    <div className="toolkit-panel">
      <h2>Sổ chi tiêu · minh bạch cho cả phòng</h2>
      <p className="toolkit-muted">
        Ai trong phòng cũng có thể thêm, sửa hoặc xóa khoản chi. Lịch sử ghi nhận người chỉnh
        sửa.
      </p>
      <form className="toolkit-form" onSubmit={onSaveExpense}>
        <label>
          Nội dung khoản chi
          <input
            required
            maxLength={160}
            value={expenseTitle}
            onChange={(e) => setExpenseTitle(e.target.value)}
            placeholder="Ví dụ: tiền ăn tối"
          />
        </label>
        <div className="toolkit-fields">
          <label>
            Tổng tiền (₫)
            <input
              required
              type="number"
              min="1"
              step="1"
              placeholder="Ví dụ: 400000"
              value={expenseTotal}
              onChange={(e) => setExpenseTotal(e.target.value)}
            />
          </label>
          <label>
            Ghi chú
            <input
              maxLength={1000}
              placeholder="Không bắt buộc"
              value={expenseNote}
              onChange={(e) => setExpenseNote(e.target.value)}
            />
          </label>
        </div>

        {/* Ai đã trả? */}
        <div className="expense-allocation">
          <div className="expense-section-header">
            <div>
              <strong>Ai đã trả?</strong>
              <p className="expense-hint">
                {payerMode === 'single'
                  ? 'Chọn người đã rút ví trả cho hóa đơn này.'
                  : 'Nhập số tiền thực tế từng người đã góp trả.'}
              </p>
            </div>
            {payerMode === 'multiple' && (
              <AllocationStatus total={parsedTotal} current={payerSum} />
            )}
          </div>

          <div className="expense-mode-tabs" role="tablist" aria-label="Cách chọn người trả">
            <button
              type="button"
              role="tab"
              aria-selected={payerMode === 'single'}
              className={payerMode === 'single' ? 'expense-mode-tab active' : 'expense-mode-tab'}
              onClick={() => onChangePayerMode('single')}
            >
              1 người trả hết
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={payerMode === 'multiple'}
              className={payerMode === 'multiple' ? 'expense-mode-tab active' : 'expense-mode-tab'}
              onClick={() => onChangePayerMode('multiple')}
            >
              Nhiều người cùng trả
            </button>
          </div>

          {payerMode === 'single' ? (
            <>
              <div className="expense-payer-chips">
                {expenseMembers.map((m) => {
                  const selected = activeSinglePayer?.id === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={selected ? 'expense-payer-chip active' : 'expense-payer-chip'}
                      onClick={() => setSinglePayerId(m.id)}
                    >
                      {selected && <CheckOutlined />}
                      <span>
                        {m.displayName}
                        {m.id === room.member.id ? ' (Bạn)' : ''}
                      </span>
                    </button>
                  )
                })}
              </div>
              {activeSinglePayer && (
                <div className="expense-summary-bar">
                  <span>
                    <strong>{activeSinglePayer.displayName}</strong> trả toàn bộ
                  </span>
                  <strong>{parsedTotal > 0 ? money(parsedTotal) : 'Nhập tổng tiền ở trên'}</strong>
                </div>
              )}
            </>
          ) : (
            <div className="expense-member-rows">
              {expenseMembers.map((m) => (
                <div className="expense-input-row" key={m.id}>
                  <span className="expense-member-name">
                    {m.displayName}
                    {m.id === room.member.id ? ' (Bạn)' : ''}
                  </span>
                  <div className="expense-input-actions">
                    {payerRemaining > 0 && (
                      <button
                        type="button"
                        className="expense-mini-btn"
                        onClick={() => fillRemainingPayer(m.id)}
                        title="Cộng phần còn thiếu vào người này"
                      >
                        + Bù thiếu
                      </button>
                    )}
                    <div className="expense-currency-input">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        aria-label={`Số tiền ${m.displayName} đã trả`}
                        value={payers[m.id] ?? ''}
                        onChange={(e) => setPayers({ ...payers, [m.id]: e.target.value })}
                      />
                      <span>₫</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Ai cùng chia khoản này? */}
        <div className="expense-allocation">
          <div className="expense-section-header">
            <div>
              <strong>Ai cùng chia khoản này?</strong>
              <p className="expense-hint">
                {shareMode === 'equal' &&
                  'Tick chọn những người cùng tham gia — hệ thống tự chia đều số tiền.'}
                {shareMode === 'weight' &&
                  'Chọn số phần mỗi người chịu (ví dụ: ăn gấp đôi thì tăng lên 2 phần).'}
                {shareMode === 'exact' &&
                  'Nhập chính xác số tiền (₫) từng người chịu sao cho khớp tổng tiền.'}
              </p>
            </div>
            {shareMode === 'exact' && <AllocationStatus total={parsedTotal} current={shareSum} />}
          </div>

          <div className="expense-mode-tabs" role="tablist" aria-label="Cách chia tiền">
            <button
              type="button"
              role="tab"
              aria-selected={shareMode === 'equal'}
              className={shareMode === 'equal' ? 'expense-mode-tab active' : 'expense-mode-tab'}
              onClick={() => onChangeShareMode('equal')}
            >
              Chia đều
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={shareMode === 'weight'}
              className={shareMode === 'weight' ? 'expense-mode-tab active' : 'expense-mode-tab'}
              onClick={() => onChangeShareMode('weight')}
            >
              Theo phần
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={shareMode === 'exact'}
              className={shareMode === 'exact' ? 'expense-mode-tab active' : 'expense-mode-tab'}
              onClick={() => onChangeShareMode('exact')}
            >
              Nhập số tiền riêng
            </button>
          </div>

          {shareMode === 'equal' && (
            <>
              <div className="expense-toolbar">
                <span className="expense-toolbar-info">
                  Đã chọn <strong>{selectedSet.size}</strong>/{expenseMembers.length} người
                  {selectedSet.size > 0 && parsedTotal > 0 && (
                    <> · ~{money(Math.floor(parsedTotal / selectedSet.size))}/người</>
                  )}
                </span>
                <button
                  type="button"
                  className="expense-mini-btn"
                  onClick={() => setSelectedShareIds(allSelected ? [] : allShareIds)}
                >
                  {allSelected ? 'Bỏ chọn tất cả' : 'Chọn cả phòng'}
                </button>
              </div>

              <div className="expense-member-rows">
                {expenseMembers.map((m) => {
                  const checked = selectedSet.has(m.id)
                  const amount = Number(effectiveShares[m.id] ?? 0)
                  return (
                    <label
                      key={m.id}
                      className={checked ? 'expense-check-row active' : 'expense-check-row'}
                    >
                      <span className="expense-check-left">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleShareMember(m.id)}
                        />
                        <span className="expense-member-name">
                          {m.displayName}
                          {m.id === room.member.id ? ' (Bạn)' : ''}
                        </span>
                      </span>
                      <span className={checked ? 'expense-share-amount' : 'expense-share-muted'}>
                        {checked
                          ? parsedTotal > 0
                            ? money(amount)
                            : 'Tham gia chia'
                          : 'Không tham gia'}
                      </span>
                    </label>
                  )
                })}
              </div>

              {selectedSet.size === 0 && (
                <p className="expense-warning-text">
                  Chọn ít nhất 1 thành viên để chia khoản chi này.
                </p>
              )}
            </>
          )}

          {shareMode === 'weight' && (
            <>
              <div className="expense-toolbar">
                <span className="expense-toolbar-info">
                  Tổng: <strong>{totalWeights}</strong> phần
                </span>
                <button
                  type="button"
                  className="expense-mini-btn"
                  onClick={() =>
                    setShareWeights(Object.fromEntries(expenseMembers.map((m) => [m.id, '1'])))
                  }
                >
                  Đặt tất cả 1 phần
                </button>
              </div>

              <div className="expense-member-rows">
                {expenseMembers.map((m) => {
                  const weight = Math.max(0, Math.trunc(Number(shareWeights[m.id] ?? 0) || 0))
                  const amount = Number(effectiveShares[m.id] ?? 0)
                  return (
                    <div
                      key={m.id}
                      className={weight > 0 ? 'expense-input-row active' : 'expense-input-row'}
                    >
                      <span className="expense-member-name">
                        {m.displayName}
                        {m.id === room.member.id ? ' (Bạn)' : ''}
                      </span>
                      <div className="expense-weight-controls">
                        <div className="expense-stepper">
                          <button
                            type="button"
                            aria-label={`Giảm phần của ${m.displayName}`}
                            onClick={() => adjustWeight(m.id, -1)}
                            disabled={weight <= 0}
                          >
                            <MinusOutlined />
                          </button>
                          <span>{weight} phần</span>
                          <button
                            type="button"
                            aria-label={`Tăng phần của ${m.displayName}`}
                            onClick={() => adjustWeight(m.id, 1)}
                          >
                            <PlusOutlined />
                          </button>
                        </div>
                        <span
                          className={
                            weight > 0 ? 'expense-share-amount fixed-w' : 'expense-share-muted fixed-w'
                          }
                        >
                          {weight > 0 ? (parsedTotal > 0 ? money(amount) : '—') : '0 ₫'}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {totalWeights === 0 && (
                <p className="expense-warning-text">
                  Cần ít nhất 1 thành viên có từ 1 phần trở lên.
                </p>
              )}
            </>
          )}

          {shareMode === 'exact' && (
            <>
              <div className="expense-toolbar">
                <span className="expense-toolbar-info">
                  Đã chia: <strong>{money(shareSum)}</strong>
                  {parsedTotal > 0 ? ` / ${money(parsedTotal)}` : ''}
                </span>
                <button
                  type="button"
                  className="expense-mini-btn"
                  onClick={applyEqualToExact}
                  disabled={parsedTotal <= 0}
                >
                  Chia đều cả phòng
                </button>
              </div>

              <div className="expense-member-rows">
                {expenseMembers.map((m) => (
                  <div className="expense-input-row" key={m.id}>
                    <span className="expense-member-name">
                      {m.displayName}
                      {m.id === room.member.id ? ' (Bạn)' : ''}
                    </span>
                    <div className="expense-input-actions">
                      {shareRemaining > 0 && (
                        <button
                          type="button"
                          className="expense-mini-btn"
                          onClick={() => fillRemainingShare(m.id)}
                          title="Cộng phần còn thiếu vào người này"
                        >
                          + Bù thiếu
                        </button>
                      )}
                      <div className="expense-currency-input">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          aria-label={`Số tiền ${m.displayName} chịu`}
                          value={shares[m.id] ?? ''}
                          onChange={(e) => setShares({ ...shares, [m.id]: e.target.value })}
                        />
                        <span>₫</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <button className="primary-button" disabled={busy}>
          {expenseId ? 'Lưu sửa khoản chi' : 'Thêm khoản chi'}
        </button>
        {expenseId && (
          <button type="button" className="secondary-button" onClick={onCancelEdit}>
            Hủy sửa
          </button>
        )}
      </form>

      {book?.expenses.map((e) => (
        <article className="expense-card" key={e.id}>
          <div className="toolkit-heading">
            <strong>
              {e.title} · {money(e.totalAmount)}
            </strong>
            <span>
              <button type="button" onClick={() => onBeginEdit(e)}>
                Sửa
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm('Xóa khoản chi?')) onDeleteExpense(e.id)
                }}
              >
                Xóa
              </button>
            </span>
          </div>
          <p>
            Trả: {e.payers.map((p) => `${p.displayName} ${money(p.amount)}`).join(' · ')}
          </p>
          <p>
            Chia: {e.shares.map((s) => `${s.displayName} ${money(s.amount)}`).join(' · ')}
          </p>
        </article>
      ))}

      {(book?.balances?.suggestedTransfers?.length ?? 0) > 0 && (
        <div className="expense-balance">
          <strong>Gợi ý thanh toán để cân bằng</strong>
          {book?.balances?.suggestedTransfers.map((t, i) => (
            <p key={i}>
              {t.from} chuyển {money(t.amount)} cho {t.to}{' '}
              <button type="button" onClick={() => onConfirmTransfer(t)}>
                Đã thanh toán
              </button>
            </p>
          ))}
        </div>
      )}

      {(book?.balances?.settlements?.length ?? 0) > 0 && (
        <details>
          <summary>Lịch sử chuyển tiền</summary>
          {book?.balances?.settlements.map((s) => (
            <p key={s.id}>
              {s.from} → {s.to} · {money(s.amount)} · {s.status}
            </p>
          ))}
        </details>
      )}

      <details>
        <summary>Lịch sử chỉnh sửa</summary>
        {book?.audit.map((a) => (
          <p key={a.id}>
            {a.actor} · {a.action} · {a.description}
          </p>
        ))}
      </details>
    </div>
  )
}
