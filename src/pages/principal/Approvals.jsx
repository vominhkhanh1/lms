// ============================================================
// PRINCIPAL APPROVALS PAGE - Trang phê duyệt của Hiệu Trưởng
// Hiển thị các môn học đang chờ phê duyệt
// Hiệu Trưởng có thể Duyệt hoặc Từ chối với lý do
// ============================================================

import { useState, useMemo } from 'react';
import { CheckCircle, XCircle, Clock, BookOpen, Eye } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  Modal, ConfirmDialog, StatusBadge, showToast,
  PageHeader, StatCard, EmptyState,
} from '../../components/ui';

export default function PrincipalApprovals() {
  const { db, approveSubject, rejectSubject } = useData();
  const { currentUser } = useAuth();

  const [rejectModal, setRejectModal] = useState(null);
  const [viewModal, setViewModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [approveConfirm, setApproveConfirm] = useState(null);

  // Lọc các môn đang chờ Hiệu Trưởng duyệt
  const pendingSubjects = useMemo(() =>
    db.subjects.filter((s) => s.status === 'pending_principal')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [db.subjects]
  );

  const approvedSubjects = useMemo(() =>
    db.subjects.filter((s) => s.status === 'approved')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [db.subjects]
  );

  const rejectedSubjects = useMemo(() =>
    db.subjects.filter((s) => s.status === 'rejected')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [db.subjects]
  );

  const getUserName = (id) => db.users.find((u) => u.id === id)?.fullName || 'N/A';

  const handleApprove = async (sub) => {
    const result = await approveSubject(sub.id);
    if (result.success) showToast(`✅ Đã phê duyệt môn học "${sub.name}"`, 'success');
    else showToast(result.message || 'Thao tác thất bại', 'error');
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      showToast('Vui lòng nhập lý do từ chối', 'error');
      return;
    }
    const result = await rejectSubject(rejectModal.id, rejectReason);
    if (result.success) showToast(`❌ Đã từ chối môn học "${rejectModal.name}"`, 'warning');
    else showToast(result.message || 'Thao tác thất bại', 'error');
    setRejectModal(null);
    setRejectReason('');
  };

  return (
    <div>
      <PageHeader
        title="Phê duyệt Môn học"
        subtitle="Xem xét và phê duyệt các đề xuất từ Phòng Đào Tạo"
      />

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard
          icon={<Clock size={22} />}
          label="Đang chờ duyệt"
          value={pendingSubjects.length}
          color="yellow"
        />
        <StatCard
          icon={<CheckCircle size={22} />}
          label="Đã phê duyệt"
          value={approvedSubjects.length}
          color="green"
        />
        <StatCard
          icon={<XCircle size={22} />}
          label="Đã từ chối"
          value={rejectedSubjects.length}
          color="red"
        />
      </div>

      {/* PENDING - Chờ duyệt */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <Clock size={18} className="text-amber-500" />
            Đang chờ phê duyệt
            {pendingSubjects.length > 0 && (
              <span className="badge badge-yellow">{pendingSubjects.length}</span>
            )}
          </h2>
        </div>

        {pendingSubjects.length === 0 ? (
          <EmptyState
            icon="✅"
            title="Không có môn học chờ duyệt"
            description="Tất cả đề xuất đã được xử lý"
          />
        ) : (
          <div className="space-y-3">
            {pendingSubjects.map((sub) => (
              <div
                key={sub.id}
                className="border border-amber-200 bg-amber-50/50 rounded-xl p-4 hover:shadow-sm transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-slate-800">{sub.name}</span>
                      <span className="badge badge-gray font-mono text-xs">{sub.code}</span>
                      <span className="badge badge-blue">{sub.credits} tín chỉ</span>
                    </div>
                    <p className="text-slate-500 text-sm mb-2">{sub.description}</p>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                      <span>📋 Đề xuất bởi: <strong>{getUserName(sub.proposedBy || sub.createdBy)}</strong></span>
                      <span>📅 {new Date(sub.createdAt).toLocaleDateString('vi-VN')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => setViewModal(sub)}
                      className="btn-outline-sm"
                    >
                      <Eye size={14} /> Xem
                    </button>
                    <button
                      onClick={() => setApproveConfirm(sub)}
                      className="btn-success-sm"
                    >
                      <CheckCircle size={14} /> Duyệt
                    </button>
                    <button
                      onClick={() => { setRejectModal(sub); setRejectReason(''); }}
                      className="btn-danger-sm"
                    >
                      <XCircle size={14} /> Từ chối
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* APPROVED - Đã duyệt */}
      {approvedSubjects.length > 0 && (
        <div className="card mb-6">
          <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
            <CheckCircle size={18} className="text-emerald-500" />
            Đã phê duyệt ({approvedSubjects.length})
          </h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Môn học</th>
                  <th>Mã môn</th>
                  <th>Tín chỉ</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {approvedSubjects.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium">{s.name}</td>
                    <td className="font-mono text-sm text-slate-500">{s.code}</td>
                    <td>{s.credits}</td>
                    <td><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REJECTED - Đã từ chối */}
      {rejectedSubjects.length > 0 && (
        <div className="card">
          <h2 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
            <XCircle size={18} className="text-red-500" />
            Đã từ chối ({rejectedSubjects.length})
          </h2>
          <div className="space-y-2">
            {rejectedSubjects.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                <div>
                  <span className="font-medium text-slate-700">{s.name}</span>
                  {s.rejectReason && (
                    <p className="text-xs text-red-500 mt-0.5">Lý do: {s.rejectReason}</p>
                  )}
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal xem chi tiết */}
      <Modal isOpen={!!viewModal} onClose={() => setViewModal(null)} title="Chi tiết môn học" size="md">
        {viewModal && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen size={20} className="text-primary-600" />
              <h3 className="text-lg font-bold text-slate-800">{viewModal.name}</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-slate-500 text-xs">Mã môn</p>
                <p className="font-semibold font-mono">{viewModal.code}</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-slate-500 text-xs">Tín chỉ</p>
                <p className="font-semibold">{viewModal.credits}</p>
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 text-sm">
              <p className="text-slate-500 text-xs mb-1">Mô tả</p>
              <p className="text-slate-700">{viewModal.description || 'Chưa có mô tả'}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 text-sm">
              <p className="text-slate-500 text-xs mb-1">Người đề xuất</p>
              <p className="font-medium">{getUserName(viewModal.proposedBy || viewModal.createdBy)}</p>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => { setApproveConfirm(viewModal); setViewModal(null); }} className="btn-success flex-1 justify-center">
                <CheckCircle size={16} /> Phê duyệt
              </button>
              <button onClick={() => { setRejectModal(viewModal); setViewModal(null); }} className="btn-danger flex-1 justify-center">
                <XCircle size={16} /> Từ chối
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Approve */}
      <ConfirmDialog
        isOpen={!!approveConfirm}
        onClose={() => setApproveConfirm(null)}
        onConfirm={() => handleApprove(approveConfirm)}
        title="Phê duyệt môn học?"
        message={`Môn học "${approveConfirm?.name}" sẽ được phê duyệt và có thể đưa vào chương trình giảng dạy.`}
        type="info"
      />

      {/* Modal Từ chối */}
      <Modal isOpen={!!rejectModal} onClose={() => setRejectModal(null)} title="❌ Từ chối môn học" size="sm">
        <div>
          <p className="text-slate-600 mb-4">
            Bạn đang từ chối môn học: <strong>{rejectModal?.name}</strong>
          </p>
          <div className="form-group">
            <label className="form-label">Lý do từ chối <span className="text-red-500">*</span></label>
            <textarea
              className="form-input"
              rows={4}
              placeholder="Nhập lý do từ chối để thông báo cho Phòng Đào Tạo..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <div className="flex gap-3">
            <button onClick={() => setRejectModal(null)} className="btn-outline flex-1 justify-center">Hủy</button>
            <button onClick={handleReject} className="btn-danger flex-1 justify-center">
              <XCircle size={16} /> Xác nhận từ chối
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
