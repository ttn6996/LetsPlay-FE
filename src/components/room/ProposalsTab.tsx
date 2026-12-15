import { useState } from 'react'
import {
  ArrowLeftOutlined,
  CheckOutlined,
  CloseOutlined,
  PlusOutlined,
  ThunderboltOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  DollarOutlined,
  MessageOutlined,
} from '@ant-design/icons'
import {
  updateRoomPhase,
  updateProposal,
  deleteProposal,
  type Room,
  type Proposal,
} from '../../api'
import { SakugaCheckbox } from '../SakugaCheckbox'
import { SakugaButton } from '../SakugaButton'
import { ProposalCreateModal } from './ProposalCreateModal'

interface ProposalsTabProps {
  room: Room
  roomId: string
  token: string
  displayProposals: Proposal[]
  highestVoteCount: number
  selectedProposal: () => Proposal | null
  runRoomAction: (action: () => Promise<{ data: Room }>) => Promise<boolean>
  optimisticVote: (proposalId: string) => Promise<void>
  sendProposalComment: (proposalId: string) => Promise<void>
  commentDrafts: Record<string, string>
  setCommentDrafts: React.Dispatch<React.SetStateAction<Record<string, string>>>
  addCalendar: () => void
  downloadCalendar: () => void
}

export function ProposalsTab({
  room,
  roomId,
  token,
  displayProposals,
  highestVoteCount,
  selectedProposal,
  runRoomAction,
  optimisticVote,
  sendProposalComment,
  commentDrafts,
  setCommentDrafts,
  addCalendar,
  downloadCalendar,
}: ProposalsTabProps) {
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false)
  const [commentsProposalId, setCommentsProposalId] = useState('')
  const [editingProposalId, setEditingProposalId] = useState('')
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editCost, setEditCost] = useState('')
  const [editLatitude, setEditLatitude] = useState<number | null>(null)
  const [editLongitude, setEditLongitude] = useState<number | null>(null)

  function cancelEditing() {
    setEditingProposalId('')
    setEditTitle('')
    setEditDescription('')
    setEditTime('')
    setEditLocation('')
    setEditCost('')
    setEditLatitude(null)
    setEditLongitude(null)
  }

  const finalProposal = selectedProposal()
  const commentsProposal = room.proposals.find((proposal) => proposal.id === commentsProposalId) ?? null
  const canPropose = room.status === 'OPEN' && ['COLLECTING', 'VOTING'].includes(room.phase)
  const canVote = canPropose

  return (
    <div className="w-full">
      {/* FINALIZED BANNER */}
      {room.phase === 'FINALIZED' && finalProposal && (
        <section className="finalized-banner !w-full">
          <div>
            <span>CUỘC HẸN ĐÃ ĐƯỢC CHỐT</span>
            <h2>{finalProposal.title}</h2>
            <p>
              {finalProposal.description}
              {finalProposal.scheduledTime &&
                ` · ${new Date(finalProposal.scheduledTime).toLocaleString('vi-VN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}`}
            </p>
          </div>
          <div>
            <button className="secondary-button" onClick={addCalendar}>
              Thêm vào Google Calendar
            </button>
            <button className="secondary-button" onClick={downloadCalendar}>
              Tải lịch (.ics)
            </button>
          </div>
        </section>
      )}

      {/* CANCELLED WARNING */}
      {room.status === 'CANCELLED' && (
        <p className="toolkit-error">
          Kế hoạch đã hủy. Chủ phòng có thể mở lại trong mục Kế hoạch.
        </p>
      )}

      {/* HOST CONTROLS */}
      {room.status === 'OPEN' && room.member.role === 'HOST' && (
        <section className="host-controls !w-full">
          <div>
            <strong>Điều khiển chủ phòng</strong>
            <span>
              {room.phase === 'COLLECTING'
                ? 'Tích chọn ý tưởng để bắt đầu bình chọn.'
                : room.phase === 'VOTING'
                ? 'Có thể tiếp tục góp ý và bình chọn phương án.'
                : 'Phương án đã được chốt.'}
            </span>
          </div>
          {room.phase === 'COLLECTING' ? (
            <button
              type="button"
              className="primary-button"
              onClick={() => setIsProposalModalOpen(true)}
            >
              Thêm đề xuất hoạt động <PlusOutlined style={{ fontSize: 14 }} className="inline ml-1" />
            </button>
          ) : room.phase === 'VOTING' ? (
            <div className="voting-controls">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  if (
                    window.confirm(
                      'Quay lại góp ý. Các phiếu hiện tại sẽ được giữ nguyên. Tiếp tục?'
                    )
                  )
                    void runRoomAction(() =>
                      updateRoomPhase(roomId, { phase: 'COLLECTING' }, token)
                    )
                }}
              >
                <ArrowLeftOutlined style={{ fontSize: 14 }} className="inline mr-1" /> Quay lại góp ý
              </button>
            </div>
          ) : (
            <span className="finalized-label">
              <CheckOutlined style={{ fontSize: 14 }} className="inline mr-1" /> Đã chốt
            </span>
          )}
        </section>
      )}

      <ProposalCreateModal
        room={room}
        roomId={roomId}
        token={token}
        isOpen={isProposalModalOpen}
        runRoomAction={runRoomAction}
        onClose={() => setIsProposalModalOpen(false)}
      />

      {/* PROPOSALS LIST */}
      <section className="proposal-section !w-full">
        <div className="proposal-section-heading flex items-center justify-between flex-wrap gap-2.5 mb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="eyebrow !my-0">CÙNG NHAU LÊN KẾ HOẠCH</p>
            <h2 className="!text-sm sm:!text-base md:!text-lg !font-bold !text-stone-900 !my-0 font-display tracking-tight">
              {room.phase === 'FINALIZED'
                ? 'Phương án đã chốt'
                : room.phase === 'VOTING'
                ? 'Bình chọn ý tưởng'
                : 'Ý tưởng của cả nhóm'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canPropose && !(room.phase === 'COLLECTING' && room.member.role === 'HOST') && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setIsProposalModalOpen(true)}
              >
                Thêm đề xuất <PlusOutlined style={{ fontSize: 14 }} />
              </button>
            )}
            <span className="text-xs sm:text-sm text-stone-500 font-medium">{room.proposals.length} đề xuất</span>
          </div>
        </div>
        {!room.proposals.length ? (
          <div className="empty-proposals">
            <span>
              <ThunderboltOutlined style={{ fontSize: 24 }} />
            </span>
            <strong>Chưa có đề xuất nào</strong>
            <p>
              {room.phase === 'FINALIZED'
                ? 'Chưa có phương án được chốt.'
                : 'Hãy thêm ý tưởng đầu tiên để cả nhóm cùng bàn nhé.'}
            </p>
          </div>
        ) : (
          <div
            className={`proposal-list !w-full min-w-0 ${
              room.proposals.length > 1
                ? '!max-h-[460px] md:!max-h-[500px] !overflow-x-hidden !overflow-y-auto !pr-2 overscroll-contain'
                : ''
            }`}
          >
            {displayProposals.map((proposal) => {
              const selected = room.selectedProposalId === proposal.id
              const canManage =
                room.phase !== 'FINALIZED' && (room.member.role === 'HOST' || proposal.createdByMe)
              const topPick = proposal.voteCount > 0 && proposal.voteCount === highestVoteCount
              const progress = room.memberCount
                ? Math.min(100, Math.round((proposal.voteCount / room.memberCount) * 100))
                : 0
              return (
                <article
                  className={`proposal-card ${selected ? 'selected-proposal' : ''}`}
                  key={proposal.id}
                >
                  {editingProposalId === proposal.id ? (
                    <form
                      className="proposal-edit-form"
                      onSubmit={(event) => {
                        event.preventDefault()
                        void runRoomAction(() =>
                          updateProposal(
                            roomId,
                            proposal.id,
                            {
                              title: editTitle.trim(),
                              description: editDescription.trim() || undefined,
                              scheduledTime: editTime || null,
                              location: editLocation || null,
                              estimatedCostPerPerson: editCost ? Number(editCost) : null,
                              latitude: editLatitude,
                              longitude: editLongitude,
                            },
                            token
                          )
                        ).then((saved) => {
                          if (saved) cancelEditing()
                        })
                      }}
                    >
                      <div className="proposal-edit-header">
                        <strong>Chỉnh sửa đề xuất</strong>
                      </div>
                      <label className="proposal-edit-full">
                        Tên đề xuất
                        <input
                          required
                          maxLength={120}
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                          placeholder="Ví dụ: Ăn lẩu rồi xem phim"
                        />
                      </label>
                      <label>
                        Mô tả
                        <input
                          maxLength={500}
                          value={editDescription}
                          onChange={(event) => setEditDescription(event.target.value)}
                          placeholder="Ghi chú thêm (không bắt buộc)"
                        />
                      </label>
                      <label>
                        Thời gian
                        <input
                          type="datetime-local"
                          value={editTime}
                          onChange={(event) => setEditTime(event.target.value)}
                        />
                      </label>
                      <label>
                        Địa điểm
                        <input
                          maxLength={200}
                          value={editLocation}
                          onChange={(event) => {
                            setEditLocation(event.target.value)
                            setEditLatitude(null)
                            setEditLongitude(null)
                          }}
                          placeholder="Quán, địa chỉ hoặc khu vực"
                        />
                      </label>
                      <label>
                        Chi phí/người (₫)
                        <input
                          type="number"
                          min="0"
                          value={editCost}
                          onChange={(event) => setEditCost(event.target.value)}
                          placeholder="Không bắt buộc"
                        />
                      </label>
                      <div className="proposal-edit-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={cancelEditing}
                        >
                          <CloseOutlined style={{ fontSize: 13 }} />
                          Hủy
                        </button>
                        <button type="submit" className="primary-button">
                          <CheckOutlined style={{ fontSize: 13 }} />
                          Lưu thay đổi
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="proposal-card-title">
                        <div>
                          <h3>
                            {proposal.title}
                            {selected && <span className="winner-badge">ĐÃ CHỐT · GHIM ĐẦU</span>}
                            {topPick && <span className="top-pick-badge">TOP PICK</span>}
                          </h3>
                          {proposal.description && <p>{proposal.description}</p>}
                          {proposal.scheduledTime && (
                            <small>
                              <ClockCircleOutlined style={{ fontSize: 12 }} className="inline mr-1" />
                              {new Date(proposal.scheduledTime).toLocaleString('vi-VN', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </small>
                          )}
                          {proposal.location && (
                            <small>
                              <EnvironmentOutlined style={{ fontSize: 12 }} className="inline mr-1" />
                              {proposal.location}
                            </small>
                          )}
                          {proposal.estimatedCostPerPerson != null && (
                            <small>
                              <DollarOutlined style={{ fontSize: 12 }} className="inline mr-1" />
                              {proposal.estimatedCostPerPerson.toLocaleString('vi-VN')} ₫/người
                            </small>
                          )}
                        </div>
                        <div className="proposal-card-actions">
                          {canManage && (
                            <>
                              <button
                                type="button"
                                className="mini-action"
                                onClick={() => {
                                  setEditingProposalId(proposal.id)
                                  setEditTitle(proposal.title)
                                  setEditDescription(proposal.description ?? '')
                                  setEditTime(proposal.scheduledTime?.slice(0, 16) ?? '')
                                  setEditLocation(proposal.location ?? '')
                                  setEditLatitude(proposal.latitude)
                                  setEditLongitude(proposal.longitude)
                                  setEditCost(
                                    proposal.estimatedCostPerPerson
                                      ? String(proposal.estimatedCostPerPerson)
                                      : ''
                                  )
                                }}
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="mini-action danger"
                                onClick={() => {
                                  if (window.confirm('Xóa đề xuất này?'))
                                    void runRoomAction(() => deleteProposal(roomId, proposal.id, token))
                                }}
                              >
                                Xóa
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="vote-progress">
                        <div>
                          <span>{proposal.voteCount} phiếu</span>
                          <div className="vote-progress-voter-meta">
                            {proposal.voters.length > 0 && (
                              <div
                                className="voter-avatars"
                                role="img"
                                aria-label={`Người đã bình chọn: ${proposal.voters
                                  .map((voter) => voter.displayName)
                                  .join(', ')}`}
                              >
                                {proposal.voters.slice(0, 3).map((voter, index) => (
                                  <span
                                    className="voter-avatar"
                                    key={`${proposal.id}-${voter.displayName}-${index}`}
                                    title={voter.displayName}
                                  >
                                    {voter.displayName.trim().charAt(0).toUpperCase() || '?'}
                                  </span>
                                ))}
                                {proposal.voters.length > 3 && (
                                  <span
                                    className="voter-avatar voter-avatar-overflow"
                                    title={proposal.voters
                                      .slice(3)
                                      .map((voter) => voter.displayName)
                                      .join(', ')}
                                  >
                                    +{proposal.voters.length - 3}
                                  </span>
                                )}
                              </div>
                            )}
                            <span>{proposal.voteCount}/{room.memberCount} thành viên</span>
                          </div>
                        </div>
                        <i>
                          <b style={{ width: `${progress}%` }} />
                        </i>
                      </div>

                      {canVote && (
                        <div className="proposal-vote-checkbox">
                          <SakugaCheckbox
                            className="sakuga-compact-check"
                            checked={proposal.votedByMe}
                            disabled={
                              room.status !== 'OPEN' ||
                              (room.phase === 'COLLECTING' && room.member.role !== 'HOST')
                            }
                            onChange={(checked) => {
                              if (checked !== proposal.votedByMe) void optimisticVote(proposal.id)
                            }}
                          >
                            {room.phase === 'COLLECTING' && room.member.role !== 'HOST'
                              ? 'Chờ chủ phòng mở bình chọn'
                              : proposal.votedByMe
                              ? 'Đã bình chọn'
                              : 'Bình chọn ý tưởng'}
                          </SakugaCheckbox>
                        </div>
                      )}

                      <div className="proposal-comments-trigger-wrap">
                        <button
                          type="button"
                          className="proposal-comments-trigger"
                          aria-label={`Mở ${proposal.comments?.length ?? 0} bình luận cho ${proposal.title}`}
                          onClick={() => setCommentsProposalId(proposal.id)}
                        >
                          <MessageOutlined />
                          <span>{proposal.comments?.length ?? 0} bình luận</span>
                        </button>
                      </div>
                    </>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {commentsProposal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => setCommentsProposalId('')}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="proposal-comments-title"
            className="proposal-comments-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="proposal-comments-header">
              <div>
                <h2 id="proposal-comments-title">Bình luận</h2>
                <p>{commentsProposal.title}</p>
                <span>Bình luận được hiển thị ẩn danh</span>
              </div>
              <button
                type="button"
                aria-label="Đóng bình luận"
                onClick={() => setCommentsProposalId('')}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-100"
              >
                <CloseOutlined style={{ fontSize: 14 }} />
              </button>
            </header>
            <div className="proposal-comments-list">
              {commentsProposal.comments?.length ? (
                commentsProposal.comments.map((comment) => (
                  <div className="proposal-comment-item" key={comment.id}>
                    <b>{comment.writtenByMe ? 'Bạn' : 'Ẩn danh'}</b>
                    <p>{comment.content}</p>
                  </div>
                ))
              ) : (
                <p className="proposal-comments-empty">Chưa có bình luận. Hãy bắt đầu cuộc trò chuyện nhé.</p>
              )}
            </div>
            <form
              className="proposal-comments-form"
              onSubmit={(event) => {
                event.preventDefault()
                void sendProposalComment(commentsProposal.id)
              }}
            >
              <input
                autoFocus
                maxLength={500}
                value={commentDrafts[commentsProposal.id] ?? ''}
                onChange={(event) =>
                  setCommentDrafts((values) => ({
                    ...values,
                    [commentsProposal.id]: event.target.value,
                  }))
                }
                placeholder="Trao đổi về đề xuất này…"
              />
              <SakugaButton
                type="submit"
                className="sakuga-mini-btn"
                disabled={
                  room.status === 'CANCELLED' || !(commentDrafts[commentsProposal.id] ?? '').trim()
                }
              >
                Gửi
              </SakugaButton>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
