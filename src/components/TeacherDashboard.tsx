import React, { useState } from 'react';
import {
  BookOpen,
  Edit3,
  GraduationCap,
  LogOut,
  Plus,
  ShieldCheck,
  Users,
  Volume2,
} from 'lucide-react';
import { IELogo } from './IELogo';
import { auth } from '../lib/firebase';
import type { AppView, Assignment, ClassRoom, Submission, UserProfile } from '../types';

interface TeacherDashboardProps {
  profile: UserProfile;
  classes: ClassRoom[];
  submissions: Submission[];
  assignments: Assignment[];
  onSwitchView: (view: AppView) => void;
  onSignOut: () => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function TeacherDashboard({
  profile,
  classes,
  submissions,
  assignments,
  onSwitchView,
  onSignOut,
  showToast,
}: TeacherDashboardProps) {
  const [tab, setTab] = useState<'grading' | 'create' | 'classes'>('grading');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'graded'>('all');
  const [scopeFilter, setScopeFilter] = useState<'mine' | 'all'>('all');
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score?: string; feedback?: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);

  const [newAssign, setNewAssign] = useState({
    title: '',
    duration: '45 phút',
    deadline: '2027-01-10',
    type: 'Đề thi',
    description: '',
  });
  const [creatingAssign, setCreatingAssign] = useState(false);

  const [newClass, setNewClass] = useState({
    name: '',
    courseTitle: 'Luyện Thi IELTS 6.5+',
    schedule: 'Thứ 2 - Thứ 4 • 19:30 - 21:00',
    location: '11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM',
    mode: 'Trực tiếp',
    studentCount: 15,
  });
  const [creatingClass, setCreatingClass] = useState(false);

  const canGradeSubmission = (sub: Submission) => {
    if (profile.role === 'ADMIN') return true;
    if (!sub.assignmentId) return false;
    const assign = assignments.find((a) => a.id === sub.assignmentId);
    return assign?.teacherId === profile.uid;
  };

  const pendingCount = submissions.filter((s) => s.status === 'pending').length;
  const visibleSubmissions = submissions.filter((s) => {
    const statusOk = statusFilter === 'all' ? true : s.status === statusFilter;
    const scopeOk = scopeFilter === 'all' ? true : canGradeSubmission(s);
    return statusOk && scopeOk;
  });

  const handleLoadAudio = async (subId: string) => {
    if (audioUrls[subId] || loadingAudioId === subId) return;
    const user = auth.currentUser;
    if (!user) return;
    setLoadingAudioId(subId);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/submissions/${encodeURIComponent(subId)}/audio`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast('Không thể tải bản ghi âm.', 'warning');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrls((prev) => ({ ...prev, [subId]: url }));
    } catch {
      showToast('Lỗi kết nối khi tải bản ghi âm.', 'warning');
    } finally {
      setLoadingAudioId(null);
    }
  };

  const handleSaveGrade = async (sub: Submission) => {
    if (!canGradeSubmission(sub)) {
      showToast('Chỉ giáo viên phụ trách bài tập mới được chấm bài này.', 'warning');
      return;
    }
    const draft = gradeDrafts[sub.id] || {};
    const scoreStr = (draft.score || '').trim();
    const numeric = Number(scoreStr);
    if (!scoreStr || Number.isNaN(numeric) || numeric < 0 || numeric > 10) {
      showToast('Vui lòng nhập điểm hợp lệ từ 0 đến 10 trước khi lưu!', 'warning');
      return;
    }
    const user = auth.currentUser;
    if (!user) return;

    setSavingId(sub.id);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/submissions/${encodeURIComponent(sub.id)}/grade`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          score: numeric,
          feedback: (draft.feedback || 'Đã hoàn thành tốt bài làm.').trim().slice(0, 2000),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu điểm lúc này.', 'warning');
        return;
      }
      showToast(`Đã lưu điểm (${data.score ?? scoreStr}/10) và gửi nhận xét cho ${sub.studentName}!`);
    } catch {
      showToast('Lỗi kết nối khi lưu điểm.', 'warning');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssign.title.trim() || !newAssign.deadline || creatingAssign) return;
    const user = auth.currentUser;
    if (!user) return;

    setCreatingAssign(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/teacher/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newAssign.title.trim().slice(0, 200),
          type: newAssign.type,
          duration: newAssign.duration.trim().slice(0, 60) || '45 phút',
          deadline: newAssign.deadline,
          description: newAssign.description.trim().slice(0, 1500),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể xuất bản bài tập.', 'warning');
        return;
      }
      setNewAssign({
        title: '',
        duration: '45 phút',
        deadline: '2027-01-10',
        type: 'Đề thi',
        description: '',
      });
      showToast('Đã xuất bản bài tập / đề thi mới tới toàn bộ học viên!');
    } catch {
      showToast('Lỗi kết nối khi tạo bài tập.', 'warning');
    } finally {
      setCreatingAssign(false);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClass.name.trim() || creatingClass) return;
    const user = auth.currentUser;
    if (!user) return;

    setCreatingClass(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/teacher/classes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newClass.name.trim().slice(0, 140),
          courseTitle: newClass.courseTitle.trim().slice(0, 160),
          schedule: newClass.schedule.trim().slice(0, 160),
          location: newClass.location.trim().slice(0, 200),
          mode: newClass.mode,
          studentCount: Number(newClass.studentCount) || 12,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể tạo lớp học.', 'warning');
        return;
      }
      setNewClass({ ...newClass, name: '' });
      showToast('Đã thêm lớp học mới vào hệ thống!');
    } catch {
      showToast('Lỗi kết nối khi tạo lớp học.', 'warning');
    } finally {
      setCreatingClass(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100">
      <aside className="w-full md:w-64 bg-slate-900 text-white flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-800 flex items-center gap-2.5">
          <IELogo variant="dark" className="h-9 w-9 rounded-xl shrink-0" />
          <div className="min-w-0">
            <span className="font-extrabold text-base leading-none block">
              iEnglish <span className="text-[#F59E0B]">Teacher</span>
            </span>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">{profile.displayName}</p>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          <button
            type="button"
            onClick={() => setTab('grading')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'grading' ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-3">
              <Edit3 className="h-4 w-4" /> Chấm bài
            </span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-[#F59E0B] text-slate-900 px-2 py-0.5 text-xs font-extrabold">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'create' ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Plus className="h-4 w-4" /> Soạn bài &amp; Tổ chức thi
          </button>
          <button
            type="button"
            onClick={() => setTab('classes')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'classes' ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Users className="h-4 w-4" /> Quản lý lớp học
          </button>
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-1.5">
          <button
            type="button"
            onClick={() => onSwitchView('lms-student')}
            className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition cursor-pointer"
          >
            <GraduationCap className="h-4 w-4" /> Xem giao diện Học viên
          </button>
          {profile.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onSwitchView('lms-admin')}
              className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-amber-300 hover:bg-slate-800 transition cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" /> Chuyển sang Cổng Quản trị
            </button>
          )}
          <button
            type="button"
            onClick={() => onSwitchView('public')}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#0D9488] hover:bg-teal-600 text-white transition cursor-pointer"
          >
            <BookOpen className="h-4 w-4" /> Quay lại Trang chủ
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:bg-slate-800 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Đăng xuất
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {tab === 'grading' && (
          <div className="max-w-4xl mx-auto space-y-5 animate-ie-fade">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">Chấm bài Tự luận &amp; Speaking</h1>
                <p className="text-sm text-slate-500">
                  Hiện có <strong>{pendingCount}</strong> bài nộp đang chờ chấm điểm.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full p-1">
                  {[
                    { id: 'mine', label: 'Lớp tôi phụ trách' },
                    { id: 'all', label: 'Mọi lớp' },
                  ].map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setScopeFilter(sc.id as typeof scopeFilter)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        scopeFilter === sc.id
                          ? 'bg-[#0D9488] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <div className="h-5 w-px bg-slate-300 hidden sm:block" />
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full p-1">
                  {[
                    { id: 'all', label: 'Tất cả' },
                    { id: 'pending', label: `Chờ chấm (${pendingCount})` },
                    { id: 'graded', label: 'Đã chấm' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id as typeof statusFilter)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        statusFilter === f.id
                          ? 'bg-[#1E3A8A] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {visibleSubmissions.map((sub) => {
                const isAllowedToGrade = canGradeSubmission(sub);
                return (
                  <div key={sub.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">{sub.studentName}</h3>
                        <p className="text-sm text-[#1E3A8A] font-semibold">{sub.assignmentTitle}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Nộp lúc: {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          sub.status === 'graded'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {sub.status === 'graded' ? `Đã chấm (${sub.score}/10)` : 'Chờ chấm'}
                      </span>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-4 text-sm text-slate-700 border border-slate-200 leading-relaxed whitespace-pre-line">
                      “{sub.content}”
                    </div>

                    {sub.hasAudio && (
                      <div className="flex flex-wrap items-center gap-3 bg-teal-50/70 border border-teal-200 rounded-xl p-3">
                        <Volume2 className="h-4 w-4 text-[#0D9488] shrink-0" />
                        {audioUrls[sub.id] ? (
                          <audio controls src={audioUrls[sub.id]} className="h-9 max-w-sm" />
                        ) : (
                          <button
                            type="button"
                            disabled={loadingAudioId === sub.id}
                            onClick={() => void handleLoadAudio(sub.id)}
                            className="rounded-lg bg-[#0D9488] hover:bg-teal-600 disabled:opacity-60 text-white font-bold px-3.5 py-1.5 text-xs cursor-pointer"
                          >
                            {loadingAudioId === sub.id
                              ? 'Đang tải bản ghi...'
                              : `Nghe bản ghi Speaking (${sub.audioDurationSec || 0}s)`}
                          </button>
                        )}
                      </div>
                    )}

                    {sub.status === 'pending' ? (
                      <div className="space-y-2 pt-2">
                        <div className="grid sm:grid-cols-4 gap-3">
                          <input
                            type="number"
                            min="0"
                            max="10"
                            step="0.5"
                            disabled={!isAllowedToGrade}
                            placeholder="Điểm (0-10)"
                            value={gradeDrafts[sub.id]?.score || ''}
                            onChange={(e) =>
                              setGradeDrafts({
                                ...gradeDrafts,
                                [sub.id]: { ...gradeDrafts[sub.id], score: e.target.value },
                              })
                            }
                            className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0D9488] disabled:bg-slate-100"
                          />
                          <input
                            type="text"
                            disabled={!isAllowedToGrade}
                            placeholder="Nhập nhận xét chi tiết cho học viên..."
                            value={gradeDrafts[sub.id]?.feedback || ''}
                            onChange={(e) =>
                              setGradeDrafts({
                                ...gradeDrafts,
                                [sub.id]: { ...gradeDrafts[sub.id], feedback: e.target.value },
                              })
                            }
                            className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0D9488] disabled:bg-slate-100"
                          />
                          <button
                            type="button"
                            disabled={!isAllowedToGrade || savingId === sub.id}
                            onClick={() => void handleSaveGrade(sub)}
                            className="rounded-xl bg-[#0D9488] hover:bg-teal-600 disabled:opacity-50 text-white font-bold py-2 text-sm transition cursor-pointer"
                          >
                            {savingId === sub.id ? 'Đang lưu...' : 'Lưu điểm'}
                          </button>
                        </div>
                        {!isAllowedToGrade && (
                          <p className="text-xs text-amber-700 font-medium">
                            Chỉ giáo viên phụ trách bài tập mới được chấm bài nộp này.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="text-sm text-slate-600 bg-teal-50/70 border border-teal-100 rounded-xl p-3.5">
                        <strong className="text-teal-800">Nhận xét đã gửi:</strong> {sub.feedback}
                        {sub.gradedBy && (
                          <span className="block text-xs text-slate-400 mt-1">GV chấm: {sub.gradedBy}</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {visibleSubmissions.length === 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Không có bài nộp nào trong mục này.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'create' && (
          <div className="max-w-5xl mx-auto grid lg:grid-cols-2 gap-6 animate-ie-fade">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-xl font-extrabold text-[#1E3A8A] mb-4">Tạo bài tập / Đề thi mới</h2>
              <form onSubmit={handleCreateAssignment} className="space-y-4">
                <div>
                  <label htmlFor="assign-title" className="block text-xs font-bold text-slate-700 mb-1">
                    Tiêu đề bài tập / đề thi *
                  </label>
                  <input
                    id="assign-title"
                    type="text"
                    required
                    maxLength={200}
                    placeholder="Ví dụ: IELTS Writing Task 2 — Technology in Education"
                    value={newAssign.title}
                    onChange={(e) => setNewAssign({ ...newAssign, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="assign-type" className="block text-xs font-bold text-slate-700 mb-1">
                      Loại
                    </label>
                    <select
                      id="assign-type"
                      value={newAssign.type}
                      onChange={(e) => setNewAssign({ ...newAssign, type: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white outline-none"
                    >
                      <option>Đề thi</option>
                      <option>Bài tập</option>
                      <option>Tự luận</option>
                      <option>Thực hành</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="assign-duration" className="block text-xs font-bold text-slate-700 mb-1">
                      Thời gian làm bài
                    </label>
                    <input
                      id="assign-duration"
                      type="text"
                      value={newAssign.duration}
                      onChange={(e) => setNewAssign({ ...newAssign, duration: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="assign-deadline" className="block text-xs font-bold text-slate-700 mb-1">
                    Hạn nộp *
                  </label>
                  <input
                    id="assign-deadline"
                    type="date"
                    required
                    value={newAssign.deadline}
                    onChange={(e) => setNewAssign({ ...newAssign, deadline: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="assign-desc" className="block text-xs font-bold text-slate-700 mb-1">
                    Hướng dẫn / Yêu cầu đề bài
                  </label>
                  <textarea
                    id="assign-desc"
                    rows={3}
                    maxLength={1500}
                    placeholder="Nhập yêu cầu chi tiết cho học viên..."
                    value={newAssign.description}
                    onChange={(e) => setNewAssign({ ...newAssign, description: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingAssign}
                  className="w-full rounded-xl bg-[#1E3A8A] hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-3 text-sm transition cursor-pointer"
                >
                  {creatingAssign ? 'Đang xuất bản...' : '+ Xuất bản bài tập / đề thi'}
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4">
                Danh sách đã xuất bản ({assignments.length})
              </h2>
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {assignments.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] font-bold uppercase text-[#0D9488]">{a.type}</span>
                    <p className="font-bold text-slate-800 text-sm mt-0.5">{a.title}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {a.duration} • Hạn: {a.deadline} • GV: {a.teacherName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'classes' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-ie-fade">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h1 className="text-2xl font-extrabold text-slate-900 mb-4">Danh sách lớp phụ trách</h1>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {classes.map((cls) => (
                  <div key={cls.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                    <span className="inline-block text-[11px] font-bold uppercase text-[#0D9488]">
                      {cls.mode}
                    </span>
                    <h3 className="font-bold text-[#1E3A8A]">{cls.name}</h3>
                    <p className="text-xs font-semibold text-slate-700">{cls.courseTitle}</p>
                    <p className="text-xs text-slate-500">{cls.schedule}</p>
                    <p className="text-xs text-slate-500">{cls.location}</p>
                    <p className="text-xs font-medium text-slate-600 pt-1">
                      Sĩ số: {cls.studentCount} học viên
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#1E3A8A] mb-4">Mở lớp học mới</h2>
              <form onSubmit={handleCreateClass} className="grid sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Tên lớp (VD: IELTS Foundation K45)"
                  value={newClass.name}
                  onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                />
                <input
                  type="text"
                  required
                  placeholder="Chương trình khóa học"
                  value={newClass.courseTitle}
                  onChange={(e) => setNewClass({ ...newClass, courseTitle: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                />
                <input
                  type="text"
                  required
                  placeholder="Lịch học (VD: T2-T4-T6 19:30)"
                  value={newClass.schedule}
                  onChange={(e) => setNewClass({ ...newClass, schedule: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                />
                <input
                  type="text"
                  required
                  placeholder="Phòng học / Zoom"
                  value={newClass.location}
                  onChange={(e) => setNewClass({ ...newClass, location: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                />
                <button
                  type="submit"
                  disabled={creatingClass}
                  className="sm:col-span-2 rounded-xl bg-[#0D9488] hover:bg-teal-600 disabled:opacity-60 text-white font-bold py-2.5 text-sm transition cursor-pointer"
                >
                  {creatingClass ? 'Đang tạo lớp...' : '+ Thêm lớp học mới'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
