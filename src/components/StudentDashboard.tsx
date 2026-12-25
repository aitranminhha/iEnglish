import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle,
  ClipboardList,
  Clock,
  CreditCard,
  Flame,
  LayoutDashboard,
  LogOut,
  Mic,
  PenTool,
  Play,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { IELogo } from './IELogo';
import { SpeakingRecorder, type RecordedAudioPayload } from './SpeakingRecorder';
import { PronunciationLab } from './PronunciationLab';
import { CheckoutModal } from './CheckoutModal';
import { auth } from '../lib/firebase';
import type {
  AppView,
  Assignment,
  ClassRoom,
  Exam,
  ExamAttempt,
  ExamQuestionResult,
  HonorStudent,
  PaymentConfig,
  Submission,
  TuitionOrder,
  UserProfile,
} from '../types';

interface StudentDashboardProps {
  profile: UserProfile;
  classes: ClassRoom[];
  assignments: Assignment[];
  exams: Exam[];
  honors: HonorStudent[];
  mySubmissions: Submission[];
  myAttempts: ExamAttempt[];
  initialTab?: 'overview' | 'homework' | 'exam' | 'pronunciation' | 'grades' | 'tuition';
  onSwitchView: (view: AppView) => void;
  onSignOut: () => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function StudentDashboard({
  profile,
  classes,
  assignments,
  exams,
  honors,
  mySubmissions,
  myAttempts,
  initialTab = 'overview',
  onSwitchView,
  onSignOut,
  showToast,
}: StudentDashboardProps) {
  const [tab, setTab] = useState<'overview' | 'homework' | 'exam' | 'pronunciation' | 'grades' | 'tuition'>(
    initialTab
  );
  const visibleAssignments = useMemo(() => {
    if (!profile.enrolledClassId) return assignments;
    return assignments.filter(
      (a) => !a.classId || a.classId === 'ALL' || a.classId === profile.enrolledClassId
    );
  }, [assignments, profile.enrolledClassId]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [examStarted, setExamStarted] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState(300);
  const [savingExam, setSavingExam] = useState(false);
  const [serverResults, setServerResults] = useState<Record<string, ExamQuestionResult>>({});
  const [submittedAttempt, setSubmittedAttempt] = useState<ExamAttempt | null>(null);

  // Homework submission modal
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [recordedAudio, setRecordedAudio] = useState<RecordedAudioPayload | null>(null);
  const [submittingHomework, setSubmittingHomework] = useState(false);

  // Tuition orders state
  const [myOrders, setMyOrders] = useState<TuitionOrder[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<TuitionOrder | null>(null);

  const loadOrders = async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const [ordersRes, cfgRes] = await Promise.all([
        fetch('/api/orders/mine', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/payment/config'),
      ]);
      if (ordersRes.ok) {
        const d = await ordersRes.json();
        setMyOrders(d.orders || []);
      }
      if (cfgRes.ok) {
        setPaymentConfig(await cfgRes.json());
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    if (tab === 'tuition') {
      void loadOrders();
    }
  }, [tab]);

  const activeExam = useMemo(() => {
    if (selectedExamId) {
      return exams.find((e) => e.id === selectedExamId) || exams[0] || null;
    }
    return exams[0] || null;
  }, [exams, selectedExamId]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const submitExamToServer = async (autoTimedOut = false) => {
    if (!activeExam || examSubmitted || savingExam) return;
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setSavingExam(true);
    const timeSpentSeconds = Math.max(0, activeExam.durationSeconds - timeLeft);
    const stringAnswers: Record<string, number> = {};
    for (const [k, v] of Object.entries(answers)) {
      stringAnswers[String(k)] = v;
    }

    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch(`/api/exams/${encodeURIComponent(activeExam.id)}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          answers: stringAnswers,
          timeSpentSeconds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể nộp bài thi lúc này.', 'warning');
        return;
      }

      setServerResults(data.results || {});
      setSubmittedAttempt(data.attempt || null);
      setExamSubmitted(true);
      showToast(
        autoTimedOut
          ? 'Hết giờ làm bài! Hệ thống đã tự động chấm và lưu kết quả.'
          : `Nộp bài thành công! Bạn đạt ${data.attempt?.scoreTen ?? 0}/10 điểm.`,
        autoTimedOut ? 'warning' : 'success'
      );
    } catch {
      showToast('Kết nối tạm gián đoạn khi nộp bài. Vui lòng thử lại.', 'warning');
    } finally {
      setSavingExam(false);
    }
  };

  useEffect(() => {
    if (!examStarted || examSubmitted) return;
    if (timeLeft <= 0) {
      void submitExamToServer(true);
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examStarted, examSubmitted, timeLeft]);

  const startExam = (exam?: Exam) => {
    const target = exam || activeExam;
    if (!target) return;
    setSelectedExamId(target.id);
    setAnswers({});
    setServerResults({});
    setSubmittedAttempt(null);
    setTimeLeft(target.durationSeconds || 300);
    setExamSubmitted(false);
    setExamStarted(true);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const averageScore = useMemo(() => {
    const scores: number[] = [];
    for (const a of myAttempts) {
      if (typeof a.scoreTen === 'number') scores.push(a.scoreTen);
    }
    for (const s of mySubmissions) {
      const parsed = Number(s.score);
      if (s.status === 'graded' && !Number.isNaN(parsed)) scores.push(parsed);
    }
    if (scores.length === 0) return 'Chưa có điểm';
    const avg = scores.reduce((sum, n) => sum + n, 0) / scores.length;
    return `${avg.toFixed(1)} / 10`;
  }, [myAttempts, mySubmissions]);

  const handleSubmitHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || submittingHomework) return;
    if (!submissionText.trim() && !recordedAudio) {
      showToast('Vui lòng nhập nội dung bài làm hoặc ghi âm Speaking trước khi gửi.', 'warning');
      return;
    }
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setSubmittingHomework(true);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          assignmentId: activeAssignment.id,
          content: submissionText.trim().slice(0, 5000),
          ...(recordedAudio
            ? {
                audioBase64: recordedAudio.base64,
                audioMime: recordedAudio.mime,
                audioDurationSec: recordedAudio.durationSec,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể nộp bài lúc này.', 'warning');
        return;
      }
      setSubmissionText('');
      setRecordedAudio(null);
      setActiveAssignment(null);
      showToast('Đã nộp bài thành công! Giáo viên sẽ chấm và gửi nhận xét trong thời gian sớm nhất.');
    } catch {
      showToast('Kết nối tạm gián đoạn khi nộp bài. Vui lòng thử lại.', 'warning');
    } finally {
      setSubmittingHomework(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-[#1E3A8A] text-white flex flex-col shrink-0">
        <div className="p-5 border-b border-blue-800/80 flex items-center gap-2.5">
          <IELogo variant="dark" className="h-9 w-9 rounded-xl shrink-0" />
          <div className="min-w-0">
            <span className="font-extrabold text-base leading-none block">
              iEnglish <span className="text-[#F59E0B]">LMS</span>
            </span>
            <p className="text-[11px] text-blue-200 mt-0.5 truncate">Cổng Học viên</p>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {[
            { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
            { id: 'homework', label: 'Bài tập về nhà', icon: ClipboardList },
            { id: 'exam', label: 'Kỳ thi trực tuyến', icon: Trophy },
            { id: 'pronunciation', label: 'Luyện phát âm AI', icon: Sparkles },
            { id: 'grades', label: 'Bảng điểm cá nhân', icon: BarChart3 },
            { id: 'tuition', label: 'Học phí & Thanh toán', icon: CreditCard },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-white text-[#1E3A8A] shadow-sm'
                  : 'text-blue-100 hover:bg-blue-800/80'
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-blue-800/80 space-y-1.5">
          {(profile.role === 'TEACHER' || profile.role === 'ADMIN') && (
            <button
              type="button"
              onClick={() => onSwitchView('lms-teacher')}
              className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-blue-800 transition cursor-pointer"
            >
              <PenTool className="h-4 w-4" /> Chuyển sang Cổng Giáo viên
            </button>
          )}
          {profile.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onSwitchView('lms-admin')}
              className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-teal-200 hover:bg-blue-800 transition cursor-pointer"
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
            className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-blue-200 hover:bg-blue-800 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Đăng xuất ({profile.email})
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {tab === 'overview' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-ie-fade">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Xin chào, {profile.displayName}!
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Hôm nay là một ngày tuyệt vời để duy trì chuỗi học tập tiếng Anh của bạn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('exam')}
                className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-900 font-bold px-5 py-2.5 text-sm shadow-sm flex items-center gap-2 self-start cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" /> Vào thi thử ngay
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-5">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500 uppercase">
                    Tiến độ {profile.enrolledCourseTitle || 'IELTS 6.5+'}
                  </span>
                  <BookOpen className="h-5 w-5 text-[#1E3A8A]" />
                </div>
                <p className="text-3xl font-extrabold text-[#1E3A8A]">{profile.courseProgress || 15}%</p>
                <div className="w-full h-2.5 bg-slate-100 rounded-full mt-3 overflow-hidden">
                  <div
                    className="h-full bg-[#0D9488] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, profile.courseProgress || 15)}%` }}
                  />
                </div>
              </div>

              <div className="bg-gradient-to-br from-amber-500 to-orange-500 rounded-2xl p-5 text-white shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-amber-100 uppercase">Chuỗi ngày học (Streak)</span>
                  <Flame className="h-6 w-6 text-white" />
                </div>
                <p className="text-3xl font-extrabold">{profile.streakDays || 1} Ngày</p>
                <p className="text-xs text-amber-100 mt-2">
                  Hoàn thành 1 bài thi hôm nay để nâng chuỗi học tập lên {(profile.streakDays || 1) + 1} ngày!
                </p>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500 uppercase">Điểm trung bình</span>
                  <Award className="h-5 w-5 text-[#0D9488]" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900">{averageScore}</p>
                <p className="text-xs text-teal-600 font-semibold mt-2">
                  {myAttempts.length} bài thi thử • {mySubmissions.length} bài tự luận đã nộp
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#1E3A8A]" /> Lịch học &amp; Lớp học sắp tới
              </h2>
              <div className="divide-y divide-slate-100">
                {classes.length === 0 ? (
                  <p className="py-4 text-sm text-slate-500">Chưa có lịch học nào được cập nhật.</p>
                ) : (
                  classes.map((cls) => (
                    <div key={cls.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-slate-800">
                          {cls.name} — {cls.courseTitle} ({cls.teacherName})
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {cls.schedule} • {cls.location}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          cls.mode === 'Sắp diễn ra'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-blue-100 text-[#1E3A8A]'
                        }`}
                      >
                        {cls.mode}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
            {honors.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-[#F59E0B]" /> Vinh danh Học viên Xuất sắc
                  </h2>
                  <span className="text-xs font-semibold text-[#0D9488]">Bảng vàng thành tích iEnglish</span>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  {honors.slice(0, 3).map((h) => (
                    <div
                      key={h.id}
                      className={`rounded-xl p-4 border flex items-center gap-3 ${
                        h.rank === 1 ? 'bg-amber-50/70 border-amber-200' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={h.avatarUrl}
                          alt={h.name}
                          className="h-12 w-12 rounded-full object-cover border border-white shadow-sm"
                        />
                        <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-[#1E3A8A] text-white text-[10px] font-extrabold flex items-center justify-center">
                          #{h.rank}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{h.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{h.className}</p>
                        <p className="text-xs font-extrabold text-[#0D9488] mt-0.5">{h.score}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'homework' && (
          <div className="max-w-4xl mx-auto space-y-5 animate-ie-fade">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Bài tập về nhà được giao</h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Nộp bài tự luận hoặc ghi âm Speaking trực tiếp để giáo viên chấm điểm và nhận xét.
              </p>
            </div>
            <div className="space-y-4">
              {visibleAssignments.map((item) => {
                const alreadySubmitted = mySubmissions.find((s) => s.assignmentId === item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-block rounded-full bg-blue-100 text-[#1E3A8A] px-2.5 py-0.5 text-xs font-bold">
                          {item.type}
                        </span>
                        <span className="inline-block rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-xs font-semibold">
                          {item.className || 'Tất cả các lớp'}
                        </span>
                        {alreadySubmitted && (
                          <span className="inline-block rounded-full bg-teal-100 text-teal-800 px-2.5 py-0.5 text-xs font-bold">
                            {alreadySubmitted.status === 'graded'
                              ? `Đã chấm (${alreadySubmitted.score}/10)`
                              : 'Đã nộp • Chờ chấm'}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">{item.title}</h3>
                      {item.description && <p className="text-xs text-slate-600 max-w-2xl">{item.description}</p>}
                      <p className="text-xs text-slate-500 pt-1 flex flex-wrap items-center gap-4">
                        <span>Thời lượng: {item.duration}</span>
                        <span>Hạn nộp: {item.deadline}</span>
                        <span>GV: {item.teacherName}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAssignment(item);
                          setSubmissionText('');
                        }}
                        className="rounded-xl bg-[#0D9488] hover:bg-teal-600 text-white font-bold px-4 py-2.5 text-sm transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" /> {alreadySubmitted ? 'Nộp lại bài' : 'Nộp bài ngay'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'exam' && (
          <div className="max-w-3xl mx-auto animate-ie-fade">
            {!activeExam ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
                Hiện chưa có đề thi trắc nghiệm nào được mở.
              </div>
            ) : !examStarted ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm space-y-5">
                <div className="h-16 w-16 rounded-2xl bg-blue-100 text-[#1E3A8A] flex items-center justify-center mx-auto">
                  <Trophy className="h-9 w-9" />
                </div>
                <h1 className="text-2xl font-extrabold text-[#1E3A8A]">{activeExam.title}</h1>
                <p className="text-slate-600 text-sm max-w-lg mx-auto leading-relaxed">
                  {activeExam.description}
                </p>

                {exams.length > 1 && (
                  <div className="max-w-md mx-auto text-left">
                    <label htmlFor="exam-picker" className="block text-xs font-bold text-slate-600 mb-1.5">
                      Chọn đề thi:
                    </label>
                    <select
                      id="exam-picker"
                      value={activeExam.id}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white outline-none"
                    >
                      {exams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.title} ({ex.questions.length} câu • {Math.round(ex.durationSeconds / 60)} phút)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  id="start-exam-btn"
                  onClick={() => startExam(activeExam)}
                  className="rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-bold px-8 py-3.5 shadow-md transition cursor-pointer"
                >
                  Bắt đầu làm bài ({formatTime(activeExam.durationSeconds)})
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="sticky top-4 z-20 bg-white rounded-2xl border border-slate-200 p-4 shadow-md flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-[#1E3A8A]">{activeExam.title}</h2>
                    <p className="text-xs text-slate-500">
                      Đã trả lời: {Object.keys(answers).length}/{activeExam.questions.length} câu
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className={`px-3.5 py-1.5 rounded-xl font-mono font-bold text-sm flex items-center gap-1.5 ${
                        timeLeft < 60 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      <Clock className="h-4 w-4" /> {formatTime(timeLeft)}
                    </div>
                    {!examSubmitted && (
                      <button
                        type="button"
                        disabled={savingExam}
                        onClick={() => void submitExamToServer(false)}
                        className="rounded-xl bg-[#0D9488] hover:bg-teal-600 disabled:opacity-60 text-white font-bold px-4 py-1.5 text-sm transition cursor-pointer"
                      >
                        {savingExam ? 'Đang chấm...' : 'Nộp bài'}
                      </button>
                    )}
                  </div>
                </div>

                {examSubmitted && submittedAttempt && (
                  <div className="bg-gradient-to-r from-[#1E3A8A] to-[#0D9488] text-white rounded-2xl p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase font-bold text-teal-200">Kết quả đã được lưu vào Bảng điểm</p>
                      <h3 className="text-2xl sm:text-3xl font-extrabold mt-1">
                        Bạn đạt {submittedAttempt.correctCount} / {submittedAttempt.totalQuestions} câu đúng (
                        {submittedAttempt.scoreTen}/10 điểm)
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => startExam(activeExam)}
                      className="rounded-xl bg-white text-[#1E3A8A] font-bold px-5 py-2.5 text-sm shadow hover:bg-slate-100 transition cursor-pointer"
                    >
                      Làm lại đề này
                    </button>
                  </div>
                )}

                <div className="space-y-5">
                  {activeExam.questions.map((q, index) => {
                    const userAns = answers[q.id];
                    const res = serverResults[String(q.id)];
                    const isCorrect = res?.isCorrect ?? false;
                    return (
                      <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                        <p className="font-bold text-slate-900 mb-4">
                          <span className="text-[#1E3A8A]">Câu {index + 1}:</span> {q.question}
                        </p>
                        <div className="grid sm:grid-cols-2 gap-3">
                          {q.options.map((opt, optIdx) => {
                            let btnClass = 'border-slate-200 hover:border-[#1E3A8A] hover:bg-blue-50';
                            if (userAns === optIdx) {
                              btnClass = 'border-[#1E3A8A] bg-blue-50 ring-2 ring-blue-200 font-semibold';
                            }
                            if (examSubmitted && res) {
                              if (optIdx === res.correct) {
                                btnClass = 'border-teal-600 bg-teal-50 text-teal-900 font-bold';
                              } else if (userAns === optIdx && !isCorrect) {
                                btnClass = 'border-red-500 bg-red-50 text-red-900';
                              } else {
                                btnClass = 'border-slate-200 opacity-60';
                              }
                            }
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={examSubmitted}
                                onClick={() => setAnswers({ ...answers, [q.id]: optIdx })}
                                className={`text-left px-4 py-3 rounded-xl border text-sm transition flex items-center justify-between cursor-pointer disabled:cursor-default ${btnClass}`}
                              >
                                <span>
                                  {String.fromCharCode(65 + optIdx)}. {opt}
                                </span>
                                {examSubmitted && res && optIdx === res.correct && (
                                  <CheckCircle className="h-4 w-4 text-teal-600 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {examSubmitted && res && (
                          <div
                            className={`mt-4 p-4 rounded-xl text-sm ${
                              isCorrect
                                ? 'bg-teal-50 text-teal-900 border border-teal-200'
                                : 'bg-amber-50 text-amber-900 border border-amber-200'
                            }`}
                          >
                            <p className="font-bold mb-1">
                              {isCorrect
                                ? 'Chính xác!'
                                : `Chưa đúng. Đáp án đúng là ${String.fromCharCode(65 + res.correct)}.`}
                            </p>
                            <p className="text-xs leading-relaxed">{res.explanation}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'grades' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-ie-fade">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h1 className="text-2xl font-extrabold text-slate-900 mb-1">Bảng điểm cá nhân</h1>
              <p className="text-sm text-slate-500 mb-5">
                Tổng hợp điểm bài thi trắc nghiệm trực tuyến và bài tập tự luận/Speaking được giáo viên chấm.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-bold">Hạng mục</th>
                      <th className="py-3 px-4 font-bold">Phân loại</th>
                      <th className="py-3 px-4 font-bold">Điểm số</th>
                      <th className="py-3 px-4 font-bold">Nhận xét / Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myAttempts.map((att) => (
                      <tr key={att.id}>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">{att.examTitle}</td>
                        <td className="py-3.5 px-4">
                          <span className="rounded-full bg-blue-100 text-[#1E3A8A] px-2.5 py-0.5 text-xs font-bold">
                            Thi trắc nghiệm
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#0D9488]">{att.scoreTen} / 10</td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                          Đúng {att.correctCount}/{att.totalQuestions} câu •{' '}
                          {new Date(att.submittedAt).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    ))}
                    {mySubmissions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">{sub.assignmentTitle}</td>
                        <td className="py-3.5 px-4">
                          <span className="rounded-full bg-teal-100 text-teal-800 px-2.5 py-0.5 text-xs font-bold">
                            Bài nộp tự luận
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold">
                          {sub.status === 'graded' ? (
                            <span className="text-[#0D9488]">{sub.score} / 10</span>
                          ) : (
                            <span className="text-[#F59E0B]">Đang chờ chấm</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                          {sub.status === 'graded'
                            ? sub.feedback || 'Đã hoàn thành tốt bài làm.'
                            : 'Đã gửi tới giáo viên phụ trách.'}
                        </td>
                      </tr>
                    ))}
                    {myAttempts.length === 0 && mySubmissions.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          Bạn chưa có điểm nào. Hãy thử làm bài thi trắc nghiệm hoặc nộp bài tập về nhà!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {tab === 'pronunciation' && <PronunciationLab showToast={showToast} />}

        {tab === 'tuition' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-ie-fade">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">Học phí &amp; Thanh toán</h1>
                  <p className="text-sm text-slate-500">
                    Theo dõi các đơn đăng ký khóa học và thanh toán qua mã QR chuyển khoản.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchView('public')}
                  className="rounded-xl bg-[#0D9488] hover:bg-teal-600 text-white font-bold px-4 py-2 text-xs transition cursor-pointer"
                >
                  Xem thêm khóa học
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-bold">Mã đơn</th>
                      <th className="py-3 px-4 font-bold">Khóa học</th>
                      <th className="py-3 px-4 font-bold">Học phí</th>
                      <th className="py-3 px-4 font-bold">Trạng thái</th>
                      <th className="py-3 px-4 font-bold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#1E3A8A]">{ord.code}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">{ord.courseTitle}</td>
                        <td className="py-3.5 px-4 font-bold text-[#0D9488]">
                          {ord.amount.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              ord.status === 'paid'
                                ? 'bg-teal-100 text-teal-800'
                                : ord.status === 'awaiting_confirmation'
                                ? 'bg-blue-100 text-[#1E3A8A]'
                                : ord.status === 'cancelled'
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ord.status === 'paid'
                              ? 'Đã thanh toán'
                              : ord.status === 'awaiting_confirmation'
                              ? 'Chờ xác nhận'
                              : ord.status === 'cancelled'
                              ? 'Đã hủy'
                              : 'Chờ thanh toán'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {(ord.status === 'pending' || ord.status === 'awaiting_confirmation') && (
                            <button
                              type="button"
                              onClick={() => setCheckoutOrder(ord)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] hover:bg-blue-800 text-white font-bold px-3 py-1.5 text-xs cursor-pointer"
                            >
                              <QrCode className="h-3.5 w-3.5" /> Mở mã QR
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {myOrders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          Bạn chưa có đơn đăng ký học phí nào. Hãy chọn khóa học ở Trang chủ để đăng ký &amp; thanh toán!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Homework Submission Modal */}
      {activeAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl relative animate-ie-fade my-8">
            <button
              type="button"
              aria-label="Đóng hộp thoại nộp bài"
              onClick={() => {
                setActiveAssignment(null);
                setRecordedAudio(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <span className="text-xs font-bold uppercase text-[#0D9488]">Nộp bài tập LMS</span>
            <h3 className="text-xl font-extrabold text-[#1E3A8A] mt-1">{activeAssignment.title}</h3>
            {activeAssignment.description && (
              <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                {activeAssignment.description}
              </p>
            )}
            <form onSubmit={handleSubmitHomework} className="mt-4 space-y-4">
              <SpeakingRecorder
                highlighted={
                  activeAssignment.title.toLowerCase().includes('speaking') ||
                  activeAssignment.title.toLowerCase().includes('nói') ||
                  activeAssignment.type.toLowerCase().includes('thực hành')
                }
                onAudioChange={setRecordedAudio}
              />
              <div>
                <label htmlFor="submission-content" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nội dung bài làm (Writing hoặc ghi chú Speaking)
                </label>
                <textarea
                  id="submission-content"
                  rows={5}
                  maxLength={5000}
                  placeholder="Nhập nội dung bài làm hoặc ghi chú cho bản ghi âm tại đây..."
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0D9488] focus:ring-2 focus:ring-teal-200 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveAssignment(null);
                    setRecordedAudio(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingHomework}
                  className="rounded-xl bg-[#1E3A8A] hover:bg-blue-800 disabled:opacity-60 text-white font-bold px-5 py-2.5 text-sm transition cursor-pointer"
                >
                  {submittingHomework ? 'Đang gửi bài...' : 'Gửi bài cho Giáo viên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CheckoutModal
        open={Boolean(checkoutOrder)}
        order={checkoutOrder}
        paymentConfig={paymentConfig}
        onClose={() => setCheckoutOrder(null)}
        onOrderUpdated={(updated) => {
          setMyOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        }}
        showToast={showToast}
      />
    </div>
  );
}
