import { useState } from 'react'
import { CloseOutlined } from '@ant-design/icons'
import type { RoomExpenseBook } from '../../api'
import { money } from './toolkit-types'

interface ExpenseLedgerModalProps {
  book: RoomExpenseBook | null
  onBeginEdit: (expense: RoomExpenseBook['expenses'][number]) => void
  onDeleteExpense: (expenseId: string) => void
  onConfirmTransfer: (transfer: {
    fromMembershipId: string
    toMembershipId: string
    amount: number
  }) => void
}

export function ExpenseLedgerModal({
  book,
  onBeginEdit,
  onDeleteExpense,
  onConfirmTransfer,
}: ExpenseLedgerModalProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <div className="expense-ledger-launcher">
        <span>
          <strong>{book?.expenses.length ?? 0} khoản chi</strong>
          <small>Xem khoản chi, gợi ý thanh toán và lịch sử của phòng.</small>
        </span>
        <button type="button" className="secondary-button" onClick={() => setIsOpen(true)}>
          Xem sổ chi tiêu
        </button>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => setIsOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-ledger-title"
            className="expense-ledger-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="expense-ledger-header">
              <div>
                <h2 id="expense-ledger-title">Sổ chi tiêu</h2>
                <p>Khoản chi, phân chia và lịch sử của cả phòng.</p>
              </div>
              <button
                type="button"
                aria-label="Đóng sổ chi tiêu"
                className="expense-ledger-close"
                onClick={() => setIsOpen(false)}
              >
                <CloseOutlined />
              </button>
            </header>
            <div className="expense-ledger-body">
              {book?.expenses.length ? (
                <div className="expense-table-scroll">
                  <table className="expense-ledger-table">
                    <thead>
                      <tr>
                        <th scope="col">Khoản chi</th>
                        <th scope="col">Tổng tiền</th>
                        <th scope="col">Người trả</th>
                        <th scope="col">Phân chia</th>
                        <th scope="col">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {book.expenses.map((expense) => (
                        <tr key={expense.id}>
                          <th scope="row">
                            <strong>{expense.title}</strong>
                            {expense.note && <small>{expense.note}</small>}
                          </th>
                          <td className="expense-table-amount">{money(expense.totalAmount)}</td>
                          <td>
                            {expense.payers.map((payer) => (
                              <span className="expense-table-person" key={payer.membershipId}>
                                {payer.displayName} · {money(payer.amount)}
                              </span>
                            ))}
                          </td>
                          <td>
                            {expense.shares.map((share) => (
                              <span className="expense-table-person" key={share.membershipId}>
                                {share.displayName} · {money(share.amount)}
                              </span>
                            ))}
                          </td>
                          <td>
                            <div className="expense-table-actions">
                              <button
                                type="button"
                                className="mini-action"
                                onClick={() => {
                                  onBeginEdit(expense)
                                  setIsOpen(false)
                                }}
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="mini-action danger"
                                onClick={() => {
                                  if (confirm('Xóa khoản chi?')) onDeleteExpense(expense.id)
                                }}
                              >
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="expense-ledger-empty">Chưa có khoản chi nào được ghi lại.</p>
              )}

              {(book?.balances?.suggestedTransfers.length ?? 0) > 0 && (
                <section className="expense-ledger-section">
                  <strong>Gợi ý thanh toán để cân bằng</strong>
                  <div className="expense-table-scroll">
                    <table className="expense-ledger-table expense-ledger-table-compact">
                      <thead>
                        <tr>
                          <th scope="col">Người chuyển</th>
                          <th scope="col">Người nhận</th>
                          <th scope="col">Số tiền</th>
                          <th scope="col">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {book?.balances.suggestedTransfers.map((transfer, index) => (
                          <tr
                            key={`${transfer.fromMembershipId}-${transfer.toMembershipId}-${index}`}
                          >
                            <td>{transfer.from}</td>
                            <td>{transfer.to}</td>
                            <td className="expense-table-amount">{money(transfer.amount)}</td>
                            <td>
                              <button
                                type="button"
                                className="mini-action"
                                onClick={() => onConfirmTransfer(transfer)}
                              >
                                Đã thanh toán
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {(book?.balances?.settlements.length ?? 0) > 0 && (
                <details>
                  <summary>Lịch sử chuyển tiền</summary>
                  <div className="expense-table-scroll">
                    <table className="expense-ledger-table expense-ledger-table-compact">
                      <thead>
                        <tr>
                          <th scope="col">Người chuyển</th>
                          <th scope="col">Người nhận</th>
                          <th scope="col">Số tiền</th>
                          <th scope="col">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {book?.balances.settlements.map((settlement) => (
                          <tr key={settlement.id}>
                            <td>{settlement.from}</td>
                            <td>{settlement.to}</td>
                            <td className="expense-table-amount">{money(settlement.amount)}</td>
                            <td>{settlement.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}

              <details>
                <summary>Lịch sử chỉnh sửa</summary>
                {book?.audit.length ? (
                  <div className="expense-table-scroll">
                    <table className="expense-ledger-table expense-ledger-table-compact">
                      <thead>
                        <tr>
                          <th scope="col">Thời gian</th>
                          <th scope="col">Người chỉnh sửa</th>
                          <th scope="col">Thao tác</th>
                          <th scope="col">Chi tiết</th>
                        </tr>
                      </thead>
                      <tbody>
                        {book.audit.map((entry) => (
                          <tr key={entry.id}>
                            <td>
                              {new Date(entry.createdAt).toLocaleString('vi-VN', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </td>
                            <td>{entry.actor}</td>
                            <td>{entry.action}</td>
                            <td>{entry.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="expense-ledger-empty">Chưa có lịch sử chỉnh sửa.</p>
                )}
              </details>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
