import { useEffect, useMemo, useState } from 'react'
import { SakugaButton } from './SakugaButton'
import {
  CheckOutlined,
  CloseOutlined,
  PlusOutlined,
  ClockCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import {
  addAvailabilitySlots,
  commentOnAvailabilitySlot,
  getApiError,
  updateAvailability,
  updateAvailabilityOptions,
  type Room,
} from '../api'

type Props = {
  room: Room
  roomId: string
  token: string
  onRoom: (room: Room) => void
}

const DEFAULT_TITLE = 'Giờ nào mọi người đều rảnh?'

function localSlot(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const timeStr = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  const dateStr = date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })
  return `${timeStr} · ${dateStr}`
}

export function AvailabilityPanel({ room, roomId, token, onRoom }: Props) {
  const [draftTime, setDraftTime] = useState('')
  const [newSlotTime, setNewSlotTime] = useState('')
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [draftSlots, setDraftSlots] = useState<string[]>([])
  const [draftTitle, setDraftTitle] = useState(room.availabilityTitle || DEFAULT_TITLE)
  const [editing, setEditing] = useState(false)
  const [editModalError, setEditModalError] = useState('')
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [modalError, setModalError] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [draftSelection, setDraftSelection] = useState<{ signature: string; ids: string[] } | null>(null)

  const isHost = room.member.role === 'HOST'
  const locked = room.phase === 'FINALIZED' || room.status === 'CANCELLED'
  const slots = useMemo(() => room.availabilitySlots ?? [], [room.availabilitySlots])
  const slotSignature = slots.map(slot => slot.id).join(',')
  const savedSelection = slots.filter(slot => slot.availableByMe).map(slot => slot.id)
  const selection = draftSelection?.signature === slotSignature ? draftSelection.ids : savedSelection

  const recommendation = useMemo(
    () => slots.reduce<(typeof slots)[number] | null>((best, slot) => (!best || slot.availableCount > best.availableCount ? slot : best), null),
    [slots]
  )

  useEffect(() => {
    if (!addModalOpen && !editing) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        setAddModalOpen(false)
        setEditing(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [addModalOpen, editing, busy])

  async function saveOptions() {
    const title = draftTitle.trim()
    if (!title) {
      setEditModalError('Vui lòng nhập tiêu đề bình chọn.')
      return
    }
    const current = slots.map(slot => slot.startsAt.slice(0, 16)).sort()
    const next = [...draftSlots].sort()
    const timesChanged = JSON.stringify(current) !== JSON.stringify(next)
    if (
      timesChanged &&
      slots.some(slot => slot.availableCount > 0 || (slot.comments?.length ?? 0) > 0) &&
      !window.confirm('Thay đổi danh sách giờ sẽ xóa phiếu và bình luận trên các khung giờ hiện tại. Tiếp tục?')
    )
      return

    setBusy(true)
    setMessage('')
    setEditModalError('')
    try {
      const result = await updateAvailabilityOptions(roomId, title, draftSlots, token)
      onRoom(result.data)
      setDraftSlots([])
      setDraftTitle(result.data.availabilityTitle || title)
      setEditing(false)
      setMessage('Đã lưu tiêu đề và các khung giờ.')
    } catch (error) {
      setEditModalError(getApiError(error))
    } finally {
      setBusy(false)
    }
  }

  async function toggleSlot(slotId: string, checked: boolean) {
    if (busy || locked) return
    const next = new Set(selection)
    if (checked) next.add(slotId)
    else next.delete(slotId)
    const nextIds = [...next]
    setDraftSelection({ signature: slotSignature, ids: nextIds })
    setBusy(true)
    setMessage('')
    try {
      const result = await updateAvailability(roomId, nextIds, token)
      onRoom(result.data)
      setDraftSelection(null)
    } catch (error) {
      setDraftSelection(null)
      setMessage(getApiError(error))
    } finally {
      setBusy(false)
    }
  }

  async function addSlot() {
    if (!newSlotTime || busy || locked) return
    setBusy(true)
    setMessage('')
    setModalError('')
    try {
      const result = await addAvailabilitySlots(roomId, [newSlotTime], token)
      onRoom(result.data)
      setNewSlotTime('')
      setAddModalOpen(false)
      setMessage('Đã thêm khung giờ mới.')
    } catch (error) {
      setModalError(getApiError(error))
    } finally {
      setBusy(false)
    }
  }

  async function sendComment(slotId: string) {
    const content = (commentDrafts[slotId] ?? '').trim()
    if (!content || busy) return
    setBusy(true)
    setMessage('')
    try {
      const result = await commentOnAvailabilitySlot(roomId, slotId, content, token)
      onRoom(result.data)
      setCommentDrafts(values => ({ ...values, [slotId]: '' }))
    } catch (error) {
      setMessage(getApiError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="availability-panel" aria-labelledby="availability-title">
      <div className="availability-heading">
        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="eyebrow !my-0">
              <span className="status-dot" /> TÌM GIỜ HẸN PHÙ HỢP
            </p>
            <h4
              id="availability-title"
              className="!text-sm sm:!text-base md:!text-lg !font-bold !text-stone-900 !my-0 font-display tracking-tight"
            >
              {room.availabilityTitle || DEFAULT_TITLE}
            </h4>
          </div>
          <p className="availability-desc !text-xs sm:!text-sm text-stone-500 !mt-0.5">
            Mọi thành viên có thể thêm khung giờ và chọn nhiều thời điểm phù hợp. Phiếu bình chọn luôn ẩn danh để mọi người thoải mái biểu quyết.
          </p>
        </div>
        {!locked && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              className="primary-button !h-10 !px-4 !justify-center !gap-2"
              onClick={() => {
                setModalError('')
                setAddModalOpen(true)
              }}
            >
              <PlusOutlined style={{ fontSize: 14 }} />
              Thêm khung giờ
            </button>
            {isHost && (
              <button
                type="button"
                className="secondary-button availability-edit-toggle"
                onClick={() => {
                  setDraftSlots(slots.map(slot => slot.startsAt.slice(0, 16)))
                  setDraftTitle(room.availabilityTitle || DEFAULT_TITLE)
                  setDraftTime('')
                  setEditModalError('')
                  setEditing(true)
                  setMessage('')
                }}
              >
                Sửa tiêu đề & danh sách giờ
              </button>
            )}
          </div>
        )}
      </div>

      {!slots.length ? (
        <div className="availability-empty">
          <ClockCircleOutlined style={{ fontSize: 24 }} className="empty-icon" />
          <strong>Chưa có khung giờ nào được tạo</strong>
          <p>{locked ? 'Chưa có khung giờ nào được đề xuất.' : 'Hãy bấm nút "Thêm khung giờ" ở phía trên để đề xuất ngày giờ cho cả nhóm cùng chọn.'}</p>
        </div>
      ) : (
        <>
          {recommendation && (
            <div className="availability-recommendation">
              <div className="recommendation-badge-wrap">
                <span className="recommendation-badge">
                  <ThunderboltOutlined style={{ fontSize: 13 }} className="badge-sparkle" /> ĐANG ĐƯỢC CHỌN NHIỀU NHẤT
                </span>
                <strong className="recommendation-time">{localSlot(recommendation.startsAt)}</strong>
              </div>
              <div className="recommendation-stats">
                <span className="recommendation-count">
                  <strong>{recommendation.availableCount}</strong> / {room.memberCount} thành viên rảnh
                </span>
              </div>
            </div>
          )}

          <div
            className="availability-list !max-h-[460px] md:!max-h-[500px] !overflow-y-auto !pr-2 overscroll-contain"
            style={{ scrollbarWidth: 'thin', scrollbarColor: '#d6d3d1 transparent' }}
            role="group"
            aria-label="Danh sách khung giờ bình chọn"
          >
            {slots.map(slot => {
              const percent = room.memberCount ? Math.round((slot.availableCount / room.memberCount) * 100) : 0
              const isSelected = selection.includes(slot.id)

              return (
                <div className={`availability-option ${isSelected ? 'is-selected' : ''}`} key={slot.id}>
                  {/* Top Bar: Primary Voting Control */}
                  <div className="availability-slot-main">
                    <label htmlFor={`availability-${slot.id}`} className="availability-slot-label">
                      <input
                        id={`availability-${slot.id}`}
                        type="checkbox"
                        checked={isSelected}
                        disabled={busy || locked}
                        onChange={event => void toggleSlot(slot.id, event.target.checked)}
                        className="slot-checkbox"
                      />
                      <div className="availability-slot-info">
                        <div className="availability-slot-time-row">
                          <span className="slot-time-text">{localSlot(slot.startsAt)}</span>
                          {slot.selected && <span className="slot-badge-selected">GIỜ DỰ KIẾN ĐÃ CHỌN</span>}
                        </div>
                        <div className="availability-slot-meta">
                          <span className="slot-counter">
                            <strong>{slot.availableCount}</strong> / {room.memberCount} người rảnh ({percent}%)
                          </span>
                          <div className="slot-progress-track" aria-hidden="true">
                            <div className="slot-progress-fill" style={{ width: `${percent}%` }} />
                          </div>
                        </div>
                      </div>
                    </label>
                  </div>

                  {/* Bottom Bar: Collaborative Discussion */}
                  <div className="discussion-thread">
                    <div className="discussion-header">
                      <span className="discussion-title">Trao đổi về khung giờ này</span>
                      <span className="discussion-subnote">bình luận ẩn danh</span>
                    </div>

                    {slot.comments && slot.comments.length > 0 && (
                      <div className="discussion-comments-list">
                        {slot.comments.map(comment => (
                          <div className="discussion-comment" key={comment.id}>
                            <span className={`comment-author ${comment.writtenByMe ? 'author-me' : ''}`}>
                              {comment.writtenByMe ? 'Bạn' : 'Ẩn danh'}
                            </span>
                            <span className="comment-text">{comment.content}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      className="discussion-form"
                      onSubmit={event => {
                        event.preventDefault()
                        void sendComment(slot.id)
                      }}
                    >
                      <input
                        maxLength={500}
                        value={commentDrafts[slot.id] ?? ''}
                        onChange={event => setCommentDrafts(values => ({ ...values, [slot.id]: event.target.value }))}
                        placeholder="Thêm ý kiến hoặc lưu ý về giờ này…"
                        className="discussion-input"
                      />
                      <SakugaButton
                        type="submit"
                        className="sakuga-mini-btn"
                        disabled={busy || !(commentDrafts[slot.id] ?? '').trim()}
                      >
                        Gửi
                      </SakugaButton>
                    </form>
                  </div>
                </div>
              )
            })}
          </div>

          {!locked && (
            <div className="availability-vote-actions">
              <span className="vote-status-text">
                {busy
                  ? 'Đang cập nhật lựa chọn…'
                  : `Đã chọn ${selection.length} khung giờ phù hợp · Tích vào ô để chọn, tích lại để bỏ chọn.`}
              </span>
            </div>
          )}
        </>
      )}

      {message && <p className="availability-message" role="status">{message}</p>}

      {editing && isHost && !locked && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 backdrop-blur-xs p-4"
          onClick={() => {
            if (!busy) setEditing(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-options-modal-title"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200">
              <div>
                <h3 id="edit-options-modal-title" className="font-display text-lg font-bold text-stone-900 m-0">
                  Sửa tiêu đề & danh sách giờ
                </h3>
                <p className="text-xs text-stone-500 mt-1 mb-0">
                  Thiết lập câu hỏi bình chọn và các khung giờ dự kiến cho phòng.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                disabled={busy}
                onClick={() => setEditing(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer shrink-0"
              >
                <CloseOutlined style={{ fontSize: 14 }} />
              </button>
            </div>

            <form
              className="availability-editor !m-0 !mt-4 !p-0 !border-0 !bg-transparent"
              onSubmit={event => {
                event.preventDefault()
                void saveOptions()
              }}
            >
              <label className="availability-title-field">
                Tiêu đề bình chọn
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={100}
                  value={draftTitle}
                  onChange={event => {
                    setDraftTitle(event.target.value)
                    if (editModalError) setEditModalError('')
                  }}
                  placeholder="Ví dụ: Cuối tuần này mọi người rảnh lúc nào?"
                />
              </label>
              <div className="availability-editor-add">
                <label className="!min-w-0">
                  Thêm ngày và giờ
                  <input
                    type="datetime-local"
                    value={draftTime}
                    onChange={event => setDraftTime(event.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="secondary-button !h-[46px]"
                  disabled={!draftTime || draftSlots.includes(draftTime)}
                  onClick={() => {
                    setDraftSlots(times => [...times, draftTime].sort())
                    setDraftTime('')
                  }}
                >
                  ＋ Thêm vào danh sách
                </button>
              </div>
              {draftSlots.length > 0 && (
                <div className="availability-draft-list">
                  <span className="draft-list-title">Các khung giờ đang thiết lập:</span>
                  <div className="draft-chips">
                    {draftSlots.map((slot, index) => (
                      <button
                        type="button"
                        key={`${slot}-${index}`}
                        className="draft-chip"
                        onClick={() => setDraftSlots(times => times.filter((_, i) => i !== index))}
                        title="Bấm để xóa khung giờ này"
                      >
                        <span>{localSlot(slot)}</span>
                        <span className="chip-remove" aria-hidden="true">×</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {editModalError && (
                <p className="form-error" role="alert">
                  {editModalError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => setEditing(false)}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="primary-button !h-10 !px-4 !justify-center !gap-2"
                  disabled={busy || !draftSlots.length || !draftTitle.trim()}
                >
                  <CheckOutlined style={{ fontSize: 14 }} />
                  {busy ? 'Đang lưu…' : 'Lưu tiêu đề và khung giờ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {addModalOpen && !locked && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 backdrop-blur-xs p-4"
          onClick={() => {
            if (!busy) setAddModalOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-slot-modal-title"
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200">
              <div>
                <h3 id="add-slot-modal-title" className="font-display text-lg font-bold text-stone-900 m-0">
                  Đề xuất thêm khung giờ mới
                </h3>
                <p className="text-xs text-stone-500 mt-1 mb-0">
                  Mọi thành viên trong phòng đều có thể đề xuất khung giờ mới.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                disabled={busy}
                onClick={() => setAddModalOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer shrink-0"
              >
                <CloseOutlined style={{ fontSize: 14 }} />
              </button>
            </div>

            <form
              className="mt-4 flex flex-col gap-4"
              onSubmit={event => {
                event.preventDefault()
                void addSlot()
              }}
            >
              <div className="add-slot-input-group !min-w-0">
                <label htmlFor="new-slot-input">Ngày và giờ dự kiến</label>
                <input
                  id="new-slot-input"
                  type="datetime-local"
                  required
                  autoFocus
                  value={newSlotTime}
                  onChange={event => {
                    setNewSlotTime(event.target.value)
                    if (modalError) setModalError('')
                  }}
                />
              </div>

              {modalError && (
                <p className="form-error" role="alert">
                  {modalError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => setAddModalOpen(false)}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="primary-button !h-10 !px-4 !justify-center !gap-2"
                  disabled={busy || !newSlotTime}
                >
                  <PlusOutlined style={{ fontSize: 14 }} />
                  {busy ? 'Đang thêm…' : 'Thêm khung giờ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
