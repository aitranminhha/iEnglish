import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  Edit3,
  FileText,
  GraduationCap,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import { IELogo } from './IELogo';
import { RichTextEditor } from './RichTextEditor';
import { auth } from '../lib/firebase';
import type { AppView, Assignment, ClassRoom, LessonPlan, Submission, UserProfile } from '../types';

interface TeacherDashboardProps {
  profile: UserProfile;
  classes: ClassRoom[];
  submissions: Submission[];
  assignments: Assignment[];
  onExamCreated?: () => void;
  onSwitchView: (view: AppView) => void;
  onSignOut: () => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

interface DraftQuizQuestion {
  question: string;
  options: [string, string, string, string];
  correct: number;
  explanation: string;
}

const emptyQuizQuestion = (): DraftQuizQuestion => ({
  question: '',
  options: ['', '', '', ''],
  correct: 0,
  explanation: '',
});

export function TeacherDashboard({
  profile,
  classes,
  submissions,
  assignments,
  onExamCreated,
  onSwitchView,
  onSignOut,
  showToast,
}: TeacherDashboardProps) {
  const [tab, setTab] = useState<'grading' | 'create' | 'lessons' | 'classes'>('grading');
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
    type: 'Bài tập',
    classId: 'ALL',
    description: '',
  });
  const [quizMinutes, setQuizMinutes] = useState(15);
  const [quizQuestions, setQuizQuestions] = useState<DraftQuizQuestion[]>([emptyQuizQuestion()]);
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
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [savingClassEdit, setSavingClassEdit] = useState(false);

  // Lesson plans state
  const [lessonPlans, setLessonPlans] = useState<LessonPlan[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonForm, setLessonForm] = useState({
    title: '',
    classId: 'ALL',
    lessonDate: new Date().toISOString().slice(0, 10),
    objectives: '',
    content: '',
    homeworkNote: '',
    driveLink: '',
  });
  const [lessonAttachment, setLessonAttachment] = useState<{
    base64: string;
    name: string;
    mime: string;
  } | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);

  const manageableClasses =
    profile.role === 'ADMIN' ? classes : classes.filter((c) => c.teacherId === profile.uid);

  const loadLessonPlans = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoadingLessons(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/teacher/lesson-plans', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLessonPlans(data.lessonPlans || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingLessons(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'lessons') {
      void loadLessonPlans();
    }
  }, [tab, loadLessonPlans]);

  const canGradeSubmission = (sub: Submission) => {
    if (profile.role === 'ADMIN') return true;
    if (!sub.assignmentId) return false;
    const assign = assignments.find((a) => a.id === sub.assignmentId);
    if (assign?.teacherId === profile.uid) return true;
    if (assign?.classId && assign.classId !== 'ALL') {
      const cls = classes.find((c) => c.id === assign.classId);
      if (cls?.teacherId === profile.uid) return true;
    }
    return false;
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
    if (!newAssign.title.trim() || creatingAssign) return;
    const user = auth.currentUser;
    if (!user) return;

    setCreatingAssign(true);
    try {
      const token = await user.getIdToken();
      if (newAssign.type === 'Đề thi trắc nghiệm') {
        const res = await fetch('/api/teacher/exams', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: newAssign.title.trim().slice(0, 200),
            description: newAssign.description.trim().slice(0, 600),
            durationMinutes: quizMinutes,
            classId: newAssign.classId,
            questions: quizQuestions,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Không thể xuất bản đề thi trắc nghiệm.', 'warning');
          return;
        }
        setNewAssign({
          title: '',
          duration: '45 phút',
          deadline: '2027-01-10',
          type: 'Đề thi trắc nghiệm',
          classId: 'ALL',
          description: '',
        });
        setQuizQuestions([emptyQuizQuestion()]);
        onExamCreated?.();
        showToast('Đã xuất bản đề thi trắc nghiệm sang mục Kỳ thi trực tuyến của học viên!');
        return;
      }

      if (!newAssign.deadline) {
        showToast('Vui lòng chọn hạn nộp.', 'warning');
        return;
      }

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
          classId: newAssign.classId,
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
        type: 'Bài tập',
        classId: 'ALL',
        description: '',
      });
      showToast('Đã xuất bản bài tập mới tới học viên!');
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

  const handleSaveClassEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass || savingClassEdit) return;
    const user = auth.currentUser;
    if (!user) return;

    setSavingClassEdit(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/teacher/classes/${encodeURIComponent(editingClass.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: editingClass.name,
          courseTitle: editingClass.courseTitle,
          schedule: editingClass.schedule,
          location: editingClass.location,
          mode: editingClass.mode,
          studentCount: Number(editingClass.studentCount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể cập nhật lớp học.', 'warning');
        return;
      }
      setEditingClass(null);
      showToast('Đã cập nhật thông tin & sĩ số lớp học!');
    } catch {
      showToast('Lỗi kết nối khi cập nhật lớp học.', 'warning');
    } finally {
      setSavingClassEdit(false);
    }
  };

  const handlePickLessonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowed.includes(file.type) && !/\.(pdf|doc|docx)$/i.test(file.name)) {
      showToast('Chỉ hỗ trợ tệp Word (.doc, .docx) hoặc PDF (.pdf).', 'warning');
      return;
    }
    if (file.size > 650 * 1024) {
      showToast('Tệp vượt quá 650KB. Với giáo án nặng hơn, thầy/cô tải lên Google Drive rồi dán link nhé.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (base64) {
        setLessonAttachment({
          base64,
          name: file.name,
          mime: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'application/msword'),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadLessonFile = async (lp: LessonPlan) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/teacher/lesson-plans/${encodeURIComponent(lp.id)}/file`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast('Không thể tải tệp bài giảng.', 'warning');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = lp.attachmentName || 'bai-giang.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Lỗi kết nối khi tải tệp bài giảng.', 'warning');
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const plainText = lessonForm.content.replace(/<[^>]+>/g, '').trim();
    if (!lessonForm.title.trim() || !plainText || savingLesson) {
      if (!plainText) showToast('Vui lòng nhập nội dung chi tiết giáo án.', 'warning');
      return;
    }
    const user = auth.currentUser;
    if (!user) return;

    setSavingLesson(true);
    try {
      const token = await user.getIdToken();
      const url = editingLessonId
        ? `/api/teacher/lesson-plans/${encodeURIComponent(editingLessonId)}`
        : '/api/teacher/lesson-plans';
      const method = editingLessonId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...lessonForm,
          ...(lessonAttachment
            ? {
                attachmentBase64: lessonAttachment.base64,
                attachmentName: lessonAttachment.name,
                attachmentMime: lessonAttachment.mime,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu giáo án.', 'warning');
        return;
      }
      if (editingLessonId) {
        setLessonPlans((prev) => prev.map((lp) => (lp.id === editingLessonId ? data : lp)));
        showToast('Đã cập nhật giáo án!');
      } else {
        setLessonPlans((prev) => [data, ...prev]);
        showToast('Đã lưu giáo án mới!');
      }
      setEditingLessonId(null);
      setLessonAttachment(null);
      setLessonForm({
        title: '',
        classId: 'ALL',
        lessonDate: new Date().toISOString().slice(0, 10),
        objectives: '',
        content: '',
        homeworkNote: '',
        driveLink: '',
      });
    } catch {
      showToast('Lỗi kết nối khi lưu giáo án.', 'warning');
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (id: string) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/teacher/lesson-plans/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setLessonPlans((prev) => prev.filter((lp) => lp.id !== id));
        showToast('Đã xóa giáo án.');
      }
    } catch {
      showToast('Không thể xóa giáo án lúc này.', 'warning');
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
            onClick={() => setTab('lessons')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'lessons' ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FileText className="h-4 w-4" /> Soạn giáo án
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
          <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-6 animate-ie-fade">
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

                <div>
                  <label htmlFor="assign-class" className="block text-xs font-bold text-slate-700 mb-1">
                    Áp dụng cho lớp học *
                  </label>
                  <select
                    id="assign-class"
                    value={newAssign.classId}
                    onChange={(e) => setNewAssign({ ...newAssign, classId: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white outline-none"
                  >
                    <option value="ALL">Tất cả các lớp (Chung)</option>
                    {manageableClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} — {cls.courseTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="assign-type" className="block text-xs font-bold text-slate-700 mb-1">
                      Hình thức bài
                    </label>
                    <select
                      id="assign-type"
                      value={newAssign.type}
                      onChange={(e) => setNewAssign({ ...newAssign, type: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white outline-none"
                    >
                      <option value="Bài tập">Bài tập</option>
                      <option value="Tự luận">Tự luận (Writing)</option>
                      <option value="Thực hành">Thực hành (Speaking 2p)</option>
                      <option value="Đề thi trắc nghiệm">Đề thi trắc nghiệm (A/B/C/D)</option>
                    </select>
                  </div>
                  {newAssign.type === 'Đề thi trắc nghiệm' ? (
                    <div>
                      <label htmlFor="quiz-minutes" className="block text-xs font-bold text-slate-700 mb-1">
                        Thời gian làm bài (phút)
                      </label>
                      <input
                        id="quiz-minutes"
                        type="number"
                        min={1}
                        max={180}
                        value={quizMinutes}
                        onChange={(e) => setQuizMinutes(Math.max(1, Number(e.target.value) || 15))}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="assign-duration" className="block text-xs font-bold text-slate-700 mb-1">
                        Thời lượng gợi ý
                      </label>
                      <input
                        id="assign-duration"
                        type="text"
                        value={newAssign.duration}
                        onChange={(e) => setNewAssign({ ...newAssign, duration: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none"
                      />
                    </div>
                  )}
                </div>

                {newAssign.type !== 'Đề thi trắc nghiệm' && (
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
                )}

                <div>
                  <label htmlFor="assign-desc" className="block text-xs font-bold text-slate-700 mb-1">
                    {newAssign.type === 'Đề thi trắc nghiệm'
                      ? 'Mô tả ngắn về đề thi'
                      : 'Nội dung đề bài / Hướng dẫn chi tiết'}
                  </label>
                  <textarea
                    id="assign-desc"
                    rows={3}
                    maxLength={1500}
                    placeholder="Nhập đề bài hoặc hướng dẫn chi tiết cho học viên..."
                    value={newAssign.description}
                    onChange={(e) => setNewAssign({ ...newAssign, description: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>

                {newAssign.type === 'Đề thi trắc nghiệm' && (
                  <div className="space-y-3 border-t border-slate-200 pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase text-[#0D9488]">
                        Soạn câu hỏi trắc nghiệm ({quizQuestions.length} câu)
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuizQuestions((prev) => [...prev, emptyQuizQuestion()])}
                        className="text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer"
                      >
                        + Thêm câu hỏi
                      </button>
                    </div>
                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {quizQuestions.map((q, qIdx) => (
                        <div key={qIdx} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-700">Câu {qIdx + 1} *</span>
                            {quizQuestions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQuizQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))
                                }
                                className="text-xs text-red-600 font-semibold hover:underline cursor-pointer"
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            required
                            placeholder="Nhập nội dung câu hỏi..."
                            value={q.question}
                            onChange={(e) => {
                              const next = [...quizQuestions];
                              next[qIdx] = { ...next[qIdx], question: e.target.value };
                              setQuizQuestions(next);
                            }}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            {q.options.map((opt, oIdx) => (
                              <div key={oIdx} className="flex items-center gap-1.5">
                                <input
                                  type="radio"
                                  name={`correct-${qIdx}`}
                                  checked={q.correct === oIdx}
                                  onChange={() => {
                                    const next = [...quizQuestions];
                                    next[qIdx] = { ...next[qIdx], correct: oIdx };
                                    setQuizQuestions(next);
                                  }}
                                  title="Chọn đáp án đúng"
                                  className="cursor-pointer"
                                />
                                <input
                                  type="text"
                                  required
                                  placeholder={`Đáp án ${String.fromCharCode(65 + oIdx)}`}
                                  value={opt}
                                  onChange={(e) => {
                                    const next = [...quizQuestions];
                                    const opts = [...next[qIdx].options] as [string, string, string, string];
                                    opts[oIdx] = e.target.value;
                                    next[qIdx] = { ...next[qIdx], options: opts };
                                    setQuizQuestions(next);
                                  }}
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white outline-none"
                                />
                              </div>
                            ))}
                          </div>
                          <input
                            type="text"
                            placeholder="Giải thích đáp án đúng (hiển thị sau khi nộp bài)..."
                            value={q.explanation}
                            onChange={(e) => {
                              const next = [...quizQuestions];
                              next[qIdx] = { ...next[qIdx], explanation: e.target.value };
                              setQuizQuestions(next);
                            }}
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={creatingAssign}
                  className="w-full rounded-xl bg-[#1E3A8A] hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-3 text-sm transition cursor-pointer"
                >
                  {creatingAssign
                    ? 'Đang xuất bản...'
                    : newAssign.type === 'Đề thi trắc nghiệm'
                    ? '+ Xuất bản Đề thi trắc nghiệm'
                    : '+ Xuất bản bài tập'}
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4">
                Danh sách bài tập đã xuất bản ({assignments.length})
              </h2>
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {assignments.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase text-[#0D9488]">{a.type}</span>
                      <span className="text-[11px] font-semibold bg-blue-100 text-[#1E3A8A] px-2 py-0.5 rounded-full">
                        {a.className || 'Tất cả các lớp'}
                      </span>
                    </div>
                    <p className="font-bold text-slate-800 text-sm mt-1">{a.title}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {a.duration} • Hạn: {a.deadline} • GV: {a.teacherName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'lessons' && (
          <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-6 animate-ie-fade">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-xl font-extrabold text-[#1E3A8A] mb-1">
                {editingLessonId ? 'Chỉnh sửa giáo án' : 'Soạn giáo án giảng dạy mới'}
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Lưu trữ bài giảng, mục tiêu và dặn dò theo từng lớp để chủ động khi lên lớp.
              </p>
              <form onSubmit={handleSaveLesson} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tiêu đề bài giảng / Unit *</label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    placeholder="VD: Unit 5 — IELTS Speaking Part 2 Cue Cards"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Lớp giảng dạy</label>
                    <select
                      value={lessonForm.classId}
                      onChange={(e) => setLessonForm({ ...lessonForm, classId: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white outline-none"
                    >
                      <option value="ALL">Chung nhiều lớp</option>
                      {manageableClasses.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Ngày giảng dạy</label>
                    <input
                      type="date"
                      value={lessonForm.lessonDate}
                      onChange={(e) => setLessonForm({ ...lessonForm, lessonDate: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mục tiêu buổi học</label>
                  <input
                    type="text"
                    maxLength={1000}
                    placeholder="Học viên đạt được kỹ năng / từ vựng gì sau buổi học..."
                    value={lessonForm.objectives}
                    onChange={(e) => setLessonForm({ ...lessonForm, objectives: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nội dung chi tiết giáo án *</label>
                  <RichTextEditor
                    value={lessonForm.content}
                    onChange={(html) => setLessonForm((prev) => ({ ...prev, content: html }))}
                    placeholder="1. Warm-up (10p)... 2. Trọng tâm kiến thức (30p)... 3. Luyện tập (40p)..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Dặn dò / Bài tập về nhà</label>
                  <input
                    type="text"
                    maxLength={1000}
                    placeholder="Nhắc học viên làm bài trên LMS..."
                    value={lessonForm.homeworkNote}
                    onChange={(e) => setLessonForm({ ...lessonForm, homeworkNote: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      Đính kèm bài giảng (Word / PDF ≤ 650KB)
                    </span>
                    <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] hover:bg-blue-800 text-white font-bold px-3 py-1.5 text-xs cursor-pointer">
                      <Upload className="h-3.5 w-3.5" /> Chọn tệp Word / PDF
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handlePickLessonFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {lessonAttachment && (
                    <div className="flex items-center justify-between text-xs bg-teal-50 border border-teal-200 text-teal-800 px-3 py-1.5 rounded-lg">
                      <span className="truncate font-semibold">Đã chọn: {lessonAttachment.name}</span>
                      <button
                        type="button"
                        onClick={() => setLessonAttachment(null)}
                        className="text-red-600 font-bold ml-2 cursor-pointer"
                      >
                        Bỏ
                      </button>
                    </div>
                  )}
                  <div>
                    <input
                      type="url"
                      maxLength={500}
                      placeholder="Hoặc dán link Google Drive (nếu tệp slide/PDF nặng hơn 650KB)..."
                      value={lessonForm.driveLink}
                      onChange={(e) => setLessonForm({ ...lessonForm, driveLink: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingLesson}
                    className="flex-1 rounded-xl bg-[#0D9488] hover:bg-teal-600 disabled:opacity-60 text-white font-bold py-2.5 text-sm transition cursor-pointer"
                  >
                    {savingLesson ? 'Đang lưu...' : editingLessonId ? 'Cập nhật giáo án' : 'Lưu giáo án'}
                  </button>
                  {editingLessonId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLessonId(null);
                        setLessonAttachment(null);
                        setLessonForm({
                          title: '',
                          classId: 'ALL',
                          lessonDate: new Date().toISOString().slice(0, 10),
                          objectives: '',
                          content: '',
                          homeworkNote: '',
                          driveLink: '',
                        });
                      }}
                      className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 cursor-pointer"
                    >
                      Hủy sửa
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900 mb-4">
                Kho giáo án của tôi ({lessonPlans.length})
              </h2>
              {loadingLessons ? (
                <p className="text-sm text-slate-500">Đang tải giáo án...</p>
              ) : (
                <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
                  {lessonPlans.map((lp) => (
                    <div key={lp.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold bg-blue-100 text-[#1E3A8A] px-2 py-0.5 rounded-full">
                              {lp.className || 'Chung'}
                            </span>
                            <span className="text-xs text-slate-500">Ngày dạy: {lp.lessonDate}</span>
                          </div>
                          <h3 className="font-bold text-slate-900 mt-1">{lp.title}</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLessonId(lp.id);
                              setLessonAttachment(null);
                              setLessonForm({
                                title: lp.title,
                                classId: lp.classId || 'ALL',
                                lessonDate: lp.lessonDate || new Date().toISOString().slice(0, 10),
                                objectives: lp.objectives || '',
                                content: lp.content || '',
                                homeworkNote: lp.homeworkNote || '',
                                driveLink: lp.driveLink || '',
                              });
                            }}
                            className="text-xs font-bold text-[#1E3A8A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" /> Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLesson(lp.id)}
                            className="text-xs font-bold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" /> Xóa
                          </button>
                        </div>
                      </div>
                      {lp.objectives && (
                        <p className="text-xs text-[#0D9488] font-medium">Mục tiêu: {lp.objectives}</p>
                      )}
                      <div
                        className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-200 prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: lp.content }}
                      />
                      {(lp.attachmentName || lp.driveLink) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {lp.attachmentName && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadLessonFile(lp)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] font-bold px-3 py-1.5 text-xs border border-blue-200 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" /> Tải tệp: {lp.attachmentName}
                            </button>
                          )}
                          {lp.driveLink && (
                            <a
                              href={lp.driveLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#0D9488] font-bold px-3 py-1.5 text-xs border border-teal-200"
                            >
                              Mở file Drive
                            </a>
                          )}
                        </div>
                      )}
                      {lp.homeworkNote && (
                        <p className="text-xs text-slate-500">Dặn dò: {lp.homeworkNote}</p>
                      )}
                    </div>
                  ))}
                  {lessonPlans.length === 0 && (
                    <p className="text-sm text-slate-400">Chưa có giáo án nào. Thầy/cô hãy soạn giáo án đầu tiên bên trái!</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'classes' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-ie-fade">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h1 className="text-2xl font-extrabold text-slate-900 mb-4">Danh sách lớp phụ trách</h1>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {classes.map((cls) => {
                  const canEdit = profile.role === 'ADMIN' || cls.teacherId === profile.uid;
                  return (
                    <div key={cls.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5 flex flex-col justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-block text-[11px] font-bold uppercase text-[#0D9488]">
                            {cls.mode}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setEditingClass({ ...cls })}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" /> Sửa
                            </button>
                          )}
                        </div>
                        <h3 className="font-bold text-[#1E3A8A]">{cls.name}</h3>
                        <p className="text-xs font-semibold text-slate-700">{cls.courseTitle}</p>
                        <p className="text-xs text-slate-500">{cls.schedule}</p>
                        <p className="text-xs text-slate-500">{cls.location}</p>
                      </div>
                      <p className="text-xs font-bold text-slate-700 pt-2 border-t border-slate-200">
                        Sĩ số: {cls.studentCount} học viên
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {editingClass && (
              <div className="bg-amber-50/70 rounded-2xl border border-amber-300 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-extrabold text-[#1E3A8A]">
                    Chỉnh sửa lớp: {editingClass.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingClass(null)}
                    className="text-xs font-bold text-slate-600 hover:underline cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
                <form onSubmit={handleSaveClassEdit} className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tên lớp *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.name}
                      onChange={(e) => setEditingClass({ ...editingClass, name: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Chương trình *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.courseTitle}
                      onChange={(e) => setEditingClass({ ...editingClass, courseTitle: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Lịch học *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.schedule}
                      onChange={(e) => setEditingClass({ ...editingClass, schedule: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phòng học / Zoom *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.location}
                      onChange={(e) => setEditingClass({ ...editingClass, location: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Hình thức / Trạng thái</label>
                    <select
                      value={editingClass.mode}
                      onChange={(e) => setEditingClass({ ...editingClass, mode: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none"
                    >
                      <option>Trực tiếp</option>
                      <option>Trực tuyến (Zoom)</option>
                      <option>Sắp diễn ra</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Sĩ số học viên *</label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      required
                      value={editingClass.studentCount}
                      onChange={(e) => setEditingClass({ ...editingClass, studentCount: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingClassEdit}
                    className="sm:col-span-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-bold py-2.5 text-sm transition cursor-pointer"
                  >
                    {savingClassEdit ? 'Đang lưu thay đổi...' : 'Lưu thay đổi lớp học'}
                  </button>
                </form>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#1E3A8A] mb-4">Mở lớp học mới</h2>
              <form onSubmit={handleCreateClass} className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tên lớp *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: IELTS Foundation K45"
                    value={newClass.name}
                    onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Chương trình khóa học *</label>
                  <input
                    type="text"
                    required
                    placeholder="Chương trình khóa học"
                    value={newClass.courseTitle}
                    onChange={(e) => setNewClass({ ...newClass, courseTitle: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Lịch học *</label>
                  <input
                    type="text"
                    required
                    placeholder="Lịch học (VD: T2-T4-T6 19:30)"
                    value={newClass.schedule}
                    onChange={(e) => setNewClass({ ...newClass, schedule: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phòng học / Zoom *</label>
                  <input
                    type="text"
                    required
                    placeholder="Phòng học / Zoom"
                    value={newClass.location}
                    onChange={(e) => setNewClass({ ...newClass, location: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Hình thức / Trạng thái</label>
                  <select
                    value={newClass.mode}
                    onChange={(e) => setNewClass({ ...newClass, mode: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white outline-none"
                  >
                    <option>Trực tiếp</option>
                    <option>Trực tuyến (Zoom)</option>
                    <option>Sắp diễn ra</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Sĩ số học viên *</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    required
                    value={newClass.studentCount}
                    onChange={(e) => setNewClass({ ...newClass, studentCount: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </div>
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
