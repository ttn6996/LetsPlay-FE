import { useState } from 'react'
import { CloseOutlined, PlusOutlined } from '@ant-design/icons'
import { createProposal, type Room } from '../../api'

interface ProposalCreateModalProps {
  room: Room
  roomId: string
  token: string
  isOpen: boolean
  runRoomAction: (action: () => Promise<{ data: Room }>) => Promise<boolean>
  onClose: () => void
}

export function ProposalCreateModal({
  room,
  roomId,
  token,
  isOpen,
  runRoomAction,
  onClose,
}: ProposalCreateModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [time, setTime] = useState('')
  const [location, setLocation] = useState('')
  const [cost, setCost] = useState('')
  const [latitude, setLatitude] = useState<number | null>(null)
  const [longitude, setLongitude] = useState<number | null>(null)
  const canPropose = room.status === 'OPEN' && ['COLLECTING', 'VOTING'].includes(room.phase)

  if (!isOpen || !canPropose) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="proposal-modal-title"
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <form
          className="proposal-form !m-0 !w-full"
          onSubmit={(event) => {
            event.preventDefault()
            void runRoomAction(() =>
              createProposal(
                roomId,
                {
                  title: title.trim(),
                  description: description.trim() || undefined,
                  scheduledTime: time || null,
                  location: location || null,
                  estimatedCostPerPerson: cost ? Number(cost) : null,
                  latitude,
                  longitude,
                },
                token
              )
            ).then((saved) => {
              if (saved) {
                setTitle('')
                setDescription('')
                setTime('')
                setLocation('')
                setCost('')
                setLatitude(null)
                setLongitude(null)
                onClose()
              }
            })
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="proposal-modal-title">
                {room.phase === 'VOTING' ? 'Thêm đề xuất trong lúc bình chọn' : 'Đề xuất hoạt động'}
              </h2>
              <p className="proposal-form-note mt-2">
                Đề xuất mới sẽ xuất hiện ngay để mọi người bình chọn.
              </p>
            </div>
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-200"
            >
              <CloseOutlined style={{ fontSize: 14 }} />
            </button>
          </div>
          <label>
            Tên hoạt động hoặc địa điểm
            <input
              required
              autoFocus
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ví dụ: Ăn lẩu rồi xem phim"
            />
          </label>
          <div className="proposal-fields">
            <label>
              Thời gian dự kiến
              <input
                type="datetime-local"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            </label>
            <label>
              Mô tả ngắn
              <input
                maxLength={500}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Ghi chú thêm (không bắt buộc)"
              />
            </label>
            <label>
              Địa điểm
              <input
                maxLength={200}
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value)
                  setLatitude(null)
                  setLongitude(null)
                }}
                placeholder="Quán, địa chỉ hoặc khu vực"
              />
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setLocation(room.region ?? '')
                  setLatitude(room.eventLatitude)
                  setLongitude(room.eventLongitude)
                }}
              >
                Dùng vị trí kế hoạch đã ghim
              </button>
            </label>
            <label>
              Chi phí dự kiến/người (₫)
              <input
                type="number"
                min="0"
                value={cost}
                onChange={(event) => setCost(event.target.value)}
                placeholder="Không bắt buộc"
              />
            </label>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="secondary-button" onClick={onClose}>
              Hủy
            </button>
            <button className="primary-button !justify-center !gap-2">
              Thêm đề xuất <PlusOutlined style={{ fontSize: 14 }} />
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
