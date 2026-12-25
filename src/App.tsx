import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  signOutAccount,
} from './lib/firebase';
import { PublicPortal } from './components/PublicPortal';
import { AuthGateModal } from './components/AuthGateModal';
import { StudentDashboard } from './components/StudentDashboard';
import { TeacherDashboard } from './components/TeacherDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { CheckoutModal } from './components/CheckoutModal';
import type {
  AppView,
  Article,
  Assignment,
  ClassRoom,
  Course,
  Exam,
  ExamAttempt,
  HonorStudent,
  PaymentConfig,
  Submission,
  TuitionOrder,
  UserProfile,
} from './types';

export default function App() {
  const [view, setView] = useState<AppView>('public');
  const [studentInitialTab, setStudentInitialTab] = useState<
    'overview' | 'homework' | 'exam' | 'pronunciation' | 'grades' | 'tuition'
  >('overview');

  // Public catalog persisted in Firestore via backend API
  const [courses, setCourses] = useState<Course[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [honors, setHonors] = useState<HonorStudent[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  // Auth & profile state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsStandaloneBrowser, setNeedsStandaloneBrowser] = useState(false);
  const pendingIntentRef = useRef<'lms' | 'exam' | 'enroll' | null>(null);
  const pendingEnrollCourseRef = useRef<Course | null>(null);

  // Checkout modal state
  const [checkoutOrder, setCheckoutOrder] = useState<TuitionOrder | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);

  // Live LMS Firestore collections (only subscribed when authenticated)
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [myAttempts, setMyAttempts] = useState<ExamAttempt[]>([]);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'warning' } | null>(null);

  const showToast = useCallback((msg: string, type: 'success' | 'warning' = 'success') => {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), 3800);
  }, []);

  const loadPublicCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/public/catalog');
      if (!res.ok) return;
      const data = await res.json();
      setCourses(data.courses || []);
      setArticles(data.articles || []);
      setHonors(data.honors || []);
    } catch (err) {
      console.error('Failed to load catalog:', err);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshExams = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch('/api/exams', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setExams(data.exams || []);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  // Auth listener & scoped Firestore subscriptions
  useEffect(() => {
    const unsubs: Array<() => void> = [];
    const clearListeners = () => {
      while (unsubs.length > 0) {
        const fn = unsubs.pop();
        fn?.();
      }
    };

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      clearListeners();

      if (!firebaseUser) {
        setProfile(null);
        setClasses([]);
        setAssignments([]);
        setExams([]);
        setSubmissions([]);
        setMyAttempts([]);
        setView('public');
        return;
      }

      try {
        const idToken = await firebaseUser.getIdToken();
        const res = await fetch('/api/auth/bootstrap', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
        });
        const data = await res.json();
        if (!res.ok || !data.profile) {
          showToast(data.error || 'Không thể tải hồ sơ LMS.', 'warning');
          return;
        }
        const bootedProfile: UserProfile = data.profile;
        setProfile(bootedProfile);
        setAuthModalOpen(false);

        if (pendingIntentRef.current === 'exam') {
          pendingIntentRef.current = null;
          setStudentInitialTab('exam');
          setView('lms-student');
        } else if (pendingIntentRef.current === 'enroll' && pendingEnrollCourseRef.current) {
          const targetCourse = pendingEnrollCourseRef.current;
          pendingIntentRef.current = null;
          pendingEnrollCourseRef.current = null;
          void createOrderAndOpenCheckout(targetCourse, idToken);
        } else if (pendingIntentRef.current === 'lms') {
          pendingIntentRef.current = null;
          setStudentInitialTab('overview');
          if (bootedProfile.role === 'ADMIN') setView('lms-admin');
          else if (bootedProfile.role === 'TEACHER') setView('lms-teacher');
          else setView('lms-student');
        }

        // Subscribe to own profile
        unsubs.push(
          onSnapshot(
            doc(db, 'users', firebaseUser.uid),
            (snap) => {
              if (snap.exists()) {
                setProfile({ ...(snap.data() as UserProfile), uid: snap.id });
              }
            },
            (err) => handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`)
          )
        );

        // Subscribe to classes
        unsubs.push(
          onSnapshot(
            collection(db, 'classes'),
            (snap) => {
              setClasses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClassRoom, 'id'>) })));
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'classes')
          )
        );

        // Subscribe to assignments
        unsubs.push(
          onSnapshot(
            query(collection(db, 'assignments'), orderBy('createdAt', 'desc')),
            (snap) => {
              setAssignments(
                snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }))
              );
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'assignments')
          )
        );

        // Load exams via authenticated API (answer keys stripped server-side until submission)
        const examsRes = await fetch('/api/exams', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (examsRes.ok) {
          const examsPayload = await examsRes.json();
          setExams(examsPayload.exams || []);
        }

        // Subscribe to own exam attempts
        unsubs.push(
          onSnapshot(
            query(collection(db, 'examAttempts'), where('ownerId', '==', firebaseUser.uid)),
            (snap) => {
              const list = snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamAttempt, 'id'>) }))
                .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
              setMyAttempts(list);
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'examAttempts')
          )
        );

        // Subscribe to submissions (teachers/admins see all; students see only their own)
        const submissionsQuery =
          bootedProfile.role === 'TEACHER' || bootedProfile.role === 'ADMIN'
            ? collection(db, 'submissions')
            : query(collection(db, 'submissions'), where('ownerId', '==', firebaseUser.uid));

        unsubs.push(
          onSnapshot(
            submissionsQuery,
            (snap) => {
              const list = snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<Submission, 'id'>) }))
                .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
              setSubmissions(list);
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'submissions')
          )
        );
      } catch (err) {
        console.error('Auth bootstrap error:', err);
      }
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, [showToast]);

  const handleOpenLms = (preferredView?: 'student' | 'teacher' | 'admin') => {
    if (!profile) {
      pendingIntentRef.current = 'lms';
      setAuthError(null);
      setNeedsStandaloneBrowser(false);
      setAuthModalOpen(true);
      return;
    }
    if (preferredView === 'admin' && profile.role === 'ADMIN') {
      setView('lms-admin');
    } else if (preferredView === 'teacher' && (profile.role === 'TEACHER' || profile.role === 'ADMIN')) {
      setView('lms-teacher');
    } else if (profile.role === 'ADMIN') {
      setView('lms-admin');
    } else if (profile.role === 'TEACHER') {
      setView('lms-teacher');
    } else {
      setStudentInitialTab('overview');
      setView('lms-student');
    }
  };

  const handleStartTrialExam = () => {
    if (!profile) {
      pendingIntentRef.current = 'exam';
      setAuthError(null);
      setNeedsStandaloneBrowser(false);
      setAuthModalOpen(true);
      return;
    }
    setStudentInitialTab('exam');
    setView('lms-student');
  };

  const createOrderAndOpenCheckout = useCallback(
    async (course: Course, explicitToken?: string) => {
      try {
        const token = explicitToken || (await auth.currentUser?.getIdToken());
        if (!token) return;
        const [orderRes, cfgRes] = await Promise.all([
          fetch('/api/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ courseId: course.id }),
          }),
          fetch('/api/payment/config'),
        ]);
        const orderData = await orderRes.json();
        if (!orderRes.ok) {
          showToast(orderData.error || 'Không thể tạo đơn thanh toán lúc này.', 'warning');
          return;
        }
        if (cfgRes.ok) {
          setPaymentConfig(await cfgRes.json());
        }
        setCheckoutOrder(orderData);
      } catch {
        showToast('Kết nối tạm gián đoạn khi tạo đơn học phí.', 'warning');
      }
    },
    [showToast]
  );

  const handleEnrollCourse = (course: Course) => {
    if (!profile) {
      pendingIntentRef.current = 'enroll';
      pendingEnrollCourseRef.current = course;
      setAuthError(null);
      setNeedsStandaloneBrowser(false);
      setAuthModalOpen(true);
      return;
    }
    void createOrderAndOpenCheckout(course);
  };

  const handleSignInGoogle = async () => {
    setSigningIn(true);
    setAuthError(null);
    const result = await signInWithGooglePopup();
    setSigningIn(false);
    if (result.errorMessage) {
      setAuthError(result.errorMessage);
    }
    if (result.needsStandaloneBrowser) {
      setNeedsStandaloneBrowser(true);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setView('public');
    showToast('Đã đăng xuất khỏi tài khoản LMS.');
  };

  const mySubmissions = profile ? submissions.filter((s) => s.ownerId === profile.uid) : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-medium text-white shadow-2xl border border-slate-700 animate-ie-fade max-w-md"
        >
          <CheckCircle
            className={`h-5 w-5 shrink-0 ${toast.type === 'success' ? 'text-teal-400' : 'text-amber-400'}`}
          />
          <span>{toast.msg}</span>
        </div>
      )}

      {view === 'public' && (
        <PublicPortal
          courses={courses}
          articles={articles}
          honors={honors}
          catalogLoading={catalogLoading}
          userProfile={profile}
          onOpenLms={handleOpenLms}
          onStartTrialExam={handleStartTrialExam}
          onEnrollCourse={handleEnrollCourse}
          showToast={showToast}
        />
      )}

      {view === 'lms-student' && profile && (
        <StudentDashboard
          profile={profile}
          classes={classes}
          assignments={assignments}
          exams={exams}
          honors={honors}
          mySubmissions={mySubmissions}
          myAttempts={myAttempts}
          initialTab={studentInitialTab}
          onSwitchView={setView}
          onSignOut={handleSignOut}
          showToast={showToast}
        />
      )}

      {view === 'lms-teacher' && profile && (profile.role === 'TEACHER' || profile.role === 'ADMIN') && (
        <TeacherDashboard
          profile={profile}
          classes={classes}
          submissions={submissions}
          assignments={assignments}
          onExamCreated={refreshExams}
          onSwitchView={setView}
          onSignOut={handleSignOut}
          showToast={showToast}
        />
      )}

      {view === 'lms-admin' && profile && profile.role === 'ADMIN' && (
        <AdminDashboard
          profile={profile}
          onSwitchView={setView}
          onSignOut={handleSignOut}
          onCatalogMutated={loadPublicCatalog}
          showToast={showToast}
        />
      )}

      <AuthGateModal
        open={authModalOpen}
        signingIn={signingIn}
        errorMessage={authError}
        needsStandaloneBrowser={needsStandaloneBrowser}
        onClose={() => setAuthModalOpen(false)}
        onSignInGoogle={handleSignInGoogle}
      />

      <CheckoutModal
        open={Boolean(checkoutOrder)}
        order={checkoutOrder}
        paymentConfig={paymentConfig}
        onClose={() => setCheckoutOrder(null)}
        onOrderUpdated={(updated) => setCheckoutOrder(updated)}
        showToast={showToast}
      />
    </div>
  );
}
