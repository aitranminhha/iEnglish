import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  SEED_COURSES,
  SEED_ARTICLES,
  SEED_CLASSES,
  SEED_ASSIGNMENTS,
  SEED_EXAMS,
  SEED_SUBMISSIONS,
  SEED_CONSULTATIONS,
  PRONUNCIATION_SENTENCES,
  SEED_HONOR_STUDENTS,
  SEED_LESSON_PLANS,
} from './seedData.js';
import { scorePronunciation } from './pronunciationScore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const PRIMARY_ADMIN_EMAIL = 'aitranminhha@gmail.com';

const adminApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        projectId: firebaseConfig.projectId,
      });

const adminAuth = getAuth(adminApp);
const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const app = express();
app.use(express.json({ limit: '2mb' }));

let seedPromise = null;

async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const checks = [
        { name: 'courses', items: SEED_COURSES },
        { name: 'articles', items: SEED_ARTICLES },
        { name: 'classes', items: SEED_CLASSES },
        { name: 'assignments', items: SEED_ASSIGNMENTS },
        { name: 'exams', items: SEED_EXAMS },
        { name: 'submissions', items: SEED_SUBMISSIONS },
        { name: 'consultations', items: SEED_CONSULTATIONS },
        { name: 'honorStudents', items: SEED_HONOR_STUDENTS },
        { name: 'lessonPlans', items: SEED_LESSON_PLANS },
      ];

      for (const col of checks) {
        const snap = await db.collection(col.name).limit(1).get();
        if (snap.empty) {
          const batch = db.batch();
          for (const item of col.items) {
            const { id, ...data } = item;
            batch.set(db.collection(col.name).doc(id), {
              ...data,
              updatedAt: data.updatedAt || new Date().toISOString(),
            });
          }
          await batch.commit();
        }
      }
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function verifyBearerToken(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Thiếu mã xác thực đăng nhập.' });
  }
  const idToken = header.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Mã xác thực không hợp lệ.' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.user = decoded;
    return next();
  } catch (err) {
    console.error('verifyIdToken failed:', err?.message || err);
    return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }
}

async function requireAdmin(req, res, next) {
  try {
    const email = (req.user?.email || '').toLowerCase();
    if (email === PRIMARY_ADMIN_EMAIL && req.user?.email_verified === true) {
      return next();
    }
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (userDoc.exists && userDoc.data()?.role === 'ADMIN') {
      return next();
    }
    return res.status(403).json({ error: 'Bạn không có quyền quản trị viên cho thao tác này.' });
  } catch (err) {
    console.error('requireAdmin failed:', err?.message || err);
    return res.status(500).json({ error: 'Không thể kiểm tra phân quyền.' });
  }
}

async function getRequesterProfile(req) {
  const email = (req.user?.email || '').toLowerCase();
  const isPrimaryAdmin = email === PRIMARY_ADMIN_EMAIL && req.user?.email_verified === true;
  const userSnap = await db.collection('users').doc(req.user.uid).get();
  const userData = userSnap.exists ? userSnap.data() : {};
  const role = isPrimaryAdmin ? 'ADMIN' : userData.role || 'STUDENT';
  const displayName = (userData.displayName || req.user.name || email.split('@')[0] || 'Người dùng iEnglish').slice(0, 120);
  return { isPrimaryAdmin, role, displayName, userData, userRef: db.collection('users').doc(req.user.uid) };
}

async function requireTeacherOrAdmin(req, res, next) {
  try {
    const requester = await getRequesterProfile(req);
    if (requester.role === 'TEACHER' || requester.role === 'ADMIN') {
      req.requester = requester;
      return next();
    }
    return res.status(403).json({ error: 'Chỉ giáo viên hoặc quản trị viên mới có quyền thực hiện thao tác này.' });
  } catch (err) {
    console.error('requireTeacherOrAdmin failed:', err?.message || err);
    return res.status(500).json({ error: 'Không thể kiểm tra phân quyền.' });
  }
}

function parseVndAmount(priceStr) {
  const digits = String(priceStr || '').replace(/[^0-9]/g, '');
  const amount = Number(digits);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function generateOrderCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `IE${suffix}`;
}

function getTodayDateKey() {
  // Vietnam timezone UTC+7 calendar date
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ienglish-lms', timestamp: new Date().toISOString() });
});

app.get('/api/public/catalog', async (_req, res) => {
  try {
    await ensureSeeded();
    const [coursesSnap, articlesSnap, honorsSnap] = await Promise.all([
      db.collection('courses').orderBy('order', 'asc').get(),
      db.collection('articles').orderBy('order', 'asc').get(),
      db.collection('honorStudents').orderBy('rank', 'asc').get(),
    ]);
    const courses = coursesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const articles = articlesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const honors = honorsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return res.json({ courses, articles, honors });
  } catch (err) {
    console.error('GET /api/public/catalog error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải danh mục khóa học và bài viết.' });
  }
});

app.post('/api/consultations', async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const course = typeof req.body?.course === 'string' ? req.body.course.trim() : '';

    if (name.length < 2 || name.length > 120) {
      return res.status(400).json({ error: 'Vui lòng nhập họ và tên hợp lệ (2 - 120 ký tự).' });
    }
    if (!/^[0-9+\-\s()]{8,20}$/.test(phone)) {
      return res.status(400).json({ error: 'Vui lòng nhập số điện thoại hợp lệ.' });
    }
    if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    }
    if (course.length < 2 || course.length > 160) {
      return res.status(400).json({ error: 'Vui lòng chọn khóa học quan tâm.' });
    }

    const now = new Date().toISOString();
    const docData = {
      name,
      phone,
      email,
      course,
      status: 'Mới',
      createdAt: now,
      updatedAt: now,
    };

    const ref = await db.collection('consultations').add(docData);
    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/consultations error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể lưu yêu cầu tư vấn. Vui lòng thử lại sau.' });
  }
});

app.post('/api/auth/bootstrap', verifyBearerToken, async (req, res) => {
  try {
    await ensureSeeded();
    const { uid, email = '', name = '', picture = '', email_verified = false } = req.user;
    const isOwnerAdmin = email.toLowerCase() === PRIMARY_ADMIN_EMAIL && email_verified === true;
    const userRef = db.collection('users').doc(uid);
    const snap = await userRef.get();
    const now = new Date().toISOString();

    let profile;
    if (!snap.exists) {
      profile = {
        uid,
        displayName: (name || email.split('@')[0] || 'Học viên iEnglish').slice(0, 120),
        email: email.slice(0, 200),
        photoURL: picture.slice(0, 500),
        role: isOwnerAdmin ? 'ADMIN' : 'STUDENT',
        streakDays: isOwnerAdmin ? 21 : 1,
        courseProgress: isOwnerAdmin ? 68 : 15,
        enrolledCourseTitle: 'Luyện Thi IELTS 6.5+',
        createdAt: now,
        updatedAt: now,
      };
      await userRef.set(profile);
    } else {
      const existing = snap.data();
      profile = {
        ...existing,
        uid,
        displayName: (name || existing.displayName || 'Học viên iEnglish').slice(0, 120),
        email: (email || existing.email || '').slice(0, 200),
        photoURL: (picture || existing.photoURL || '').slice(0, 500),
        role: isOwnerAdmin ? 'ADMIN' : existing.role || 'STUDENT',
        updatedAt: now,
      };
      await userRef.set(profile, { merge: true });
    }

    return res.json({ profile });
  } catch (err) {
    console.error('POST /api/auth/bootstrap error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể khởi tạo hồ sơ người dùng.' });
  }
});

function sanitizeExamForStudent(docSnap) {
  const data = docSnap.data();
  const safeQuestions = Array.isArray(data.questions)
    ? data.questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
      }))
    : [];
  return {
    id: docSnap.id,
    title: data.title,
    description: data.description || '',
    durationSeconds: data.durationSeconds || 300,
    questions: safeQuestions,
    classId: data.classId || 'ALL',
    className: data.className || 'Tất cả các lớp',
    teacherId: data.teacherId || '',
    teacherName: data.teacherName || '',
    createdAt: data.createdAt || '',
  };
}

app.get('/api/exams', verifyBearerToken, async (req, res) => {
  try {
    await ensureSeeded();
    const [snap, requester] = await Promise.all([db.collection('exams').get(), getRequesterProfile(req)]);
    let exams = snap.docs.map(sanitizeExamForStudent);
    if (requester.role === 'STUDENT' && requester.userData?.enrolledClassId) {
      const myClassId = requester.userData.enrolledClassId;
      exams = exams.filter((e) => !e.classId || e.classId === 'ALL' || e.classId === myClassId);
    }
    exams.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return res.json({ exams });
  } catch (err) {
    console.error('GET /api/exams error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải danh sách đề thi.' });
  }
});

app.get('/api/exams/:id', verifyBearerToken, async (req, res) => {
  try {
    await ensureSeeded();
    const docSnap = await db.collection('exams').doc(req.params.id).get();
    if (!docSnap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy đề thi.' });
    }
    return res.json({ exam: sanitizeExamForStudent(docSnap) });
  } catch (err) {
    console.error('GET /api/exams/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải đề thi.' });
  }
});

app.post('/api/exams/:id/submit', verifyBearerToken, async (req, res) => {
  try {
    await ensureSeeded();
    const examSnap = await db.collection('exams').doc(req.params.id).get();
    if (!examSnap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy đề thi để nộp bài.' });
    }

    const exam = examSnap.data();
    const questions = Array.isArray(exam.questions) ? exam.questions : [];
    const rawAnswers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const timeSpentSeconds = Math.max(
      0,
      Math.min(14400, Math.floor(Number(req.body?.timeSpentSeconds) || 0))
    );

    let correctCount = 0;
    const sanitizedAnswers = {};
    const results = {};

    for (const q of questions) {
      const qKey = String(q.id);
      const val = rawAnswers[qKey];
      const hasAnswer = typeof val === 'number' && Number.isInteger(val) && val >= 0 && val < (q.options?.length || 4);
      if (hasAnswer) {
        sanitizedAnswers[qKey] = val;
      }
      const isCorrect = hasAnswer && val === q.correct;
      if (isCorrect) correctCount += 1;
      results[qKey] = {
        correct: q.correct,
        explanation: q.explanation || '',
        isCorrect,
      };
    }

    const totalQuestions = Math.max(1, questions.length);
    const scoreTen = Number(((correctCount / totalQuestions) * 10).toFixed(1));
    const now = new Date().toISOString();

    const userRef = db.collection('users').doc(req.user.uid);
    const userSnap = await userRef.get();
    const userData = userSnap.exists ? userSnap.data() : {};
    const studentName = (userData.displayName || req.user.name || 'Học viên iEnglish').slice(0, 120);

    const attemptData = {
      ownerId: req.user.uid,
      studentName,
      examId: examSnap.id,
      examTitle: exam.title || 'Bài thi trực tuyến',
      answers: sanitizedAnswers,
      correctCount,
      totalQuestions,
      scoreTen,
      timeSpentSeconds,
      submittedAt: now,
    };

    const attemptRef = await db.collection('examAttempts').add(attemptData);

    const nextStreak = Math.min(10000, Math.max(1, Number(userData.streakDays || 0) + 1));
    const nextProgress = Math.min(100, Number(userData.courseProgress || 0) + 5);
    await userRef.set(
      {
        streakDays: nextStreak,
        courseProgress: nextProgress,
        updatedAt: now,
      },
      { merge: true }
    );

    return res.status(201).json({
      attempt: { id: attemptRef.id, ...attemptData },
      results,
      streakDays: nextStreak,
      courseProgress: nextProgress,
    });
  } catch (err) {
    console.error('POST /api/exams/:id/submit error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể chấm và lưu kết quả bài thi.' });
  }
});

// ==========================================
// SUBMISSIONS & SPEAKING AUDIO (SERVER-AUTHORITATIVE)
// ==========================================
app.post('/api/submissions', verifyBearerToken, async (req, res) => {
  try {
    await ensureSeeded();
    const assignmentId = typeof req.body?.assignmentId === 'string' ? req.body.assignmentId.trim() : '';
    const contentRaw = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const audioMime = typeof req.body?.audioMime === 'string' ? req.body.audioMime.trim() : '';
    const audioDurationSec = Math.floor(Number(req.body?.audioDurationSec) || 0);

    if (!assignmentId || assignmentId.length > 128) {
      return res.status(400).json({ error: 'Thiếu mã bài tập hợp lệ.' });
    }

    const assignSnap = await db.collection('assignments').doc(assignmentId).get();
    if (!assignSnap.exists) {
      return res.status(404).json({ error: 'Bài tập không tồn tại hoặc đã bị gỡ.' });
    }
    const assignData = assignSnap.data();

    const hasAudio = Boolean(audioBase64);
    if (!contentRaw && !hasAudio) {
      return res.status(400).json({ error: 'Vui lòng nhập nội dung bài làm hoặc ghi âm Speaking.' });
    }
    if (contentRaw.length > 5000) {
      return res.status(400).json({ error: 'Nội dung bài làm tối đa 5000 ký tự.' });
    }

    if (hasAudio) {
      if (!audioMime.startsWith('audio/') || audioMime.length > 80) {
        return res.status(400).json({ error: 'Định dạng tệp ghi âm không hợp lệ.' });
      }
      if (audioBase64.length > 900000) {
        return res.status(400).json({ error: 'Bản ghi âm vượt quá dung lượng cho phép (tối đa ~2 phút).' });
      }
      if (audioDurationSec < 1 || audioDurationSec > 180) {
        return res.status(400).json({ error: 'Thời lượng ghi âm phải từ 1 đến 180 giây.' });
      }
    }

    const requester = await getRequesterProfile(req);
    const now = new Date().toISOString();
    const content = contentRaw || `[Bản ghi âm Speaking ${audioDurationSec}s]`;

    const subData = {
      ownerId: req.user.uid,
      studentName: requester.displayName,
      assignmentId: assignSnap.id,
      assignmentTitle: assignData.title || 'Bài tập LMS',
      content,
      status: 'pending',
      score: '',
      feedback: '',
      gradedBy: '',
      gradedById: '',
      hasAudio,
      ...(hasAudio ? { audioDurationSec } : {}),
      submittedAt: now,
      gradedAt: '',
    };

    const subRef = db.collection('submissions').doc();
    if (hasAudio) {
      const batch = db.batch();
      batch.set(subRef, subData);
      batch.set(db.collection('submissionAudio').doc(subRef.id), {
        ownerId: req.user.uid,
        assignmentId: assignSnap.id,
        mime: audioMime,
        data: audioBase64,
        durationSec: audioDurationSec,
        createdAt: now,
      });
      await batch.commit();
    } else {
      await subRef.set(subData);
    }

    return res.status(201).json({ id: subRef.id, ...subData });
  } catch (err) {
    console.error('POST /api/submissions error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể gửi bài nộp. Vui lòng thử lại.' });
  }
});

app.get('/api/submissions/:id/audio', verifyBearerToken, async (req, res) => {
  try {
    const subId = req.params.id;
    const [subSnap, audioSnap, requester] = await Promise.all([
      db.collection('submissions').doc(subId).get(),
      db.collection('submissionAudio').doc(subId).get(),
      getRequesterProfile(req),
    ]);

    if (!subSnap.exists || !audioSnap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy bản ghi âm của bài nộp này.' });
    }

    const subData = subSnap.data();
    const isOwner = subData.ownerId === req.user.uid;
    let isAssignedTeacher = false;
    if (!isOwner && requester.role === 'TEACHER' && subData.assignmentId) {
      const assignSnap = await db.collection('assignments').doc(subData.assignmentId).get();
      if (assignSnap.exists && assignSnap.data()?.teacherId === req.user.uid) {
        isAssignedTeacher = true;
      }
    }

    if (!isOwner && requester.role !== 'ADMIN' && !isAssignedTeacher && requester.role !== 'TEACHER') {
      return res.status(403).json({ error: 'Bạn không có quyền nghe bản ghi âm này.' });
    }

    const audioData = audioSnap.data();
    const buffer = Buffer.from(audioData.data, 'base64');
    res.setHeader('Content-Type', audioData.mime || 'audio/webm');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.send(buffer);
  } catch (err) {
    console.error('GET /api/submissions/:id/audio error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải bản ghi âm.' });
  }
});

app.patch('/api/submissions/:id/grade', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const subRef = db.collection('submissions').doc(req.params.id);
    const subSnap = await subRef.get();
    if (!subSnap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy bài nộp.' });
    }

    const subData = subSnap.data();
    if (req.requester.role !== 'ADMIN') {
      const assignId = subData.assignmentId;
      if (!assignId) {
        return res.status(403).json({ error: 'Chỉ giáo viên phụ trách bài tập hoặc quản trị viên mới được chấm bài này.' });
      }
      const assignSnap = await db.collection('assignments').doc(assignId).get();
      if (!assignSnap.exists || assignSnap.data()?.teacherId !== req.user.uid) {
        return res.status(403).json({ error: 'Chỉ giáo viên phụ trách bài tập mới được chấm bài nộp này.' });
      }
    }

    const numericScore = Number(req.body?.score);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 10) {
      return res.status(400).json({ error: 'Điểm số phải là số hợp lệ từ 0 đến 10.' });
    }
    const scoreStr = Number(numericScore.toFixed(1)).toString();
    const feedback = typeof req.body?.feedback === 'string' && req.body.feedback.trim()
      ? req.body.feedback.trim().slice(0, 2000)
      : 'Đã hoàn thành tốt bài làm.';

    const now = new Date().toISOString();
    const updatePayload = {
      status: 'graded',
      score: scoreStr,
      feedback,
      gradedBy: req.requester.displayName,
      gradedById: req.user.uid,
      gradedAt: now,
    };

    await subRef.update(updatePayload);
    return res.json({ id: subRef.id, ...subData, ...updatePayload });
  } catch (err) {
    console.error('PATCH /api/submissions/:id/grade error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể lưu điểm bài nộp.' });
  }
});

// ==========================================
// TEACHER ASSIGNMENTS, EXAMS, CLASSES & LESSON PLANS
// ==========================================
async function resolveTargetClass(classIdRaw, req) {
  const classId = typeof classIdRaw === 'string' ? classIdRaw.trim() : '';
  if (!classId || classId === 'ALL') {
    return { classId: 'ALL', className: 'Tất cả các lớp' };
  }
  const clsSnap = await db.collection('classes').doc(classId).get();
  if (!clsSnap.exists) {
    return { errorStatus: 404, error: 'Không tìm thấy lớp học được chọn.' };
  }
  const clsData = clsSnap.data();
  if (req.requester.role !== 'ADMIN' && clsData.teacherId !== req.user.uid) {
    return { errorStatus: 403, error: 'Bạn chỉ được giao bài cho lớp do mình phụ trách hoặc Toàn bộ các lớp.' };
  }
  return { classId: clsSnap.id, className: clsData.name || 'Lớp học LMS' };
}

app.post('/api/teacher/assignments', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const type = typeof req.body?.type === 'string' ? req.body.type.trim() : 'Bài tập';
    const duration = typeof req.body?.duration === 'string' ? req.body.duration.trim() : '45 phút';
    const deadline = typeof req.body?.deadline === 'string' ? req.body.deadline.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';

    if (title.length < 2 || title.length > 200) {
      return res.status(400).json({ error: 'Tiêu đề bài tập phải từ 2 đến 200 ký tự.' });
    }
    if (!deadline || deadline.length > 40) {
      return res.status(400).json({ error: 'Vui lòng chọn hạn nộp hợp lệ.' });
    }

    const clsTarget = await resolveTargetClass(req.body?.classId, req);
    if (clsTarget.error) {
      return res.status(clsTarget.errorStatus).json({ error: clsTarget.error });
    }

    const now = new Date().toISOString();
    const docData = {
      title,
      type: type.slice(0, 40) || 'Bài tập',
      duration: duration.slice(0, 60) || '45 phút',
      deadline,
      description: description.slice(0, 1500),
      classId: clsTarget.classId,
      className: clsTarget.className,
      teacherId: req.user.uid,
      teacherName: req.requester.displayName,
      createdAt: now,
    };

    const ref = await db.collection('assignments').add(docData);
    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/teacher/assignments error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tạo bài tập mới.' });
  }
});

app.post('/api/teacher/exams', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const durationMinutes = Math.max(1, Math.min(180, Math.floor(Number(req.body?.durationMinutes) || 15)));
    const rawQuestions = Array.isArray(req.body?.questions) ? req.body.questions : [];

    if (title.length < 3 || title.length > 200) {
      return res.status(400).json({ error: 'Tiêu đề đề thi phải từ 3 đến 200 ký tự.' });
    }
    if (rawQuestions.length === 0 || rawQuestions.length > 50) {
      return res.status(400).json({ error: 'Đề thi trắc nghiệm cần từ 1 đến 50 câu hỏi.' });
    }

    const cleanQuestions = [];
    for (let i = 0; i < rawQuestions.length; i += 1) {
      const q = rawQuestions[i];
      const qText = typeof q?.question === 'string' ? q.question.trim() : '';
      const options = Array.isArray(q?.options)
        ? q.options.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 6)
        : [];
      const correct = Math.floor(Number(q?.correct));
      const explanation = typeof q?.explanation === 'string' ? q.explanation.trim().slice(0, 600) : '';
      if (!qText || options.length < 2 || !Number.isInteger(correct) || correct < 0 || correct >= options.length) {
        return res.status(400).json({
          error: `Câu hỏi số ${i + 1} chưa hợp lệ (cần nội dung, ít nhất 2 đáp án và đáp án đúng).`,
        });
      }
      cleanQuestions.push({
        id: i + 1,
        question: qText.slice(0, 600),
        options,
        correct,
        explanation: explanation || 'Xem lại kiến thức trọng tâm của bài học.',
      });
    }

    const clsTarget = await resolveTargetClass(req.body?.classId, req);
    if (clsTarget.error) {
      return res.status(clsTarget.errorStatus).json({ error: clsTarget.error });
    }

    const now = new Date().toISOString();
    const docData = {
      title,
      description: description.slice(0, 600) || `Đề thi trắc nghiệm (${cleanQuestions.length} câu)`,
      durationSeconds: durationMinutes * 60,
      questions: cleanQuestions,
      classId: clsTarget.classId,
      className: clsTarget.className,
      teacherId: req.user.uid,
      teacherName: req.requester.displayName,
      createdAt: now,
    };

    const ref = await db.collection('exams').add(docData);
    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/teacher/exams error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể xuất bản đề thi trắc nghiệm.' });
  }
});

app.post('/api/teacher/classes', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const courseTitle = typeof req.body?.courseTitle === 'string' ? req.body.courseTitle.trim() : '';
    const schedule = typeof req.body?.schedule === 'string' ? req.body.schedule.trim() : '';
    const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';
    const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'Trực tiếp';
    const studentCount = Math.floor(Number(req.body?.studentCount));

    if (name.length < 2 || name.length > 140 || !courseTitle || !schedule || !location) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên lớp, khóa học, lịch học và địa điểm.' });
    }
    if (!Number.isInteger(studentCount) || studentCount < 0 || studentCount > 500) {
      return res.status(400).json({ error: 'Sĩ số học viên phải từ 0 đến 500.' });
    }

    const now = new Date().toISOString();
    const docData = {
      name,
      courseTitle: courseTitle.slice(0, 160),
      schedule: schedule.slice(0, 160),
      location: location.slice(0, 200),
      mode: mode.slice(0, 60) || 'Trực tiếp',
      studentCount,
      teacherId: req.user.uid,
      teacherName: req.requester.displayName,
      createdAt: now,
    };

    const ref = await db.collection('classes').add(docData);
    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/teacher/classes error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tạo lớp học mới.' });
  }
});

app.patch('/api/teacher/classes/:id', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const ref = db.collection('classes').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy lớp học.' });
    }
    const existing = snap.data();
    if (req.requester.role !== 'ADMIN' && existing.teacherId !== req.user.uid) {
      return res.status(403).json({ error: 'Bạn chỉ có thể chỉnh sửa lớp học do mình phụ trách.' });
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
    const courseTitle = typeof req.body?.courseTitle === 'string' ? req.body.courseTitle.trim() : existing.courseTitle;
    const schedule = typeof req.body?.schedule === 'string' ? req.body.schedule.trim() : existing.schedule;
    const location = typeof req.body?.location === 'string' ? req.body.location.trim() : existing.location;
    const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim() : existing.mode;
    const studentCount = Math.floor(Number(req.body?.studentCount ?? existing.studentCount));

    if (!name || !courseTitle || !schedule || !location) {
      return res.status(400).json({ error: 'Thông tin lớp học không được để trống.' });
    }
    if (!Number.isInteger(studentCount) || studentCount < 0 || studentCount > 500) {
      return res.status(400).json({ error: 'Sĩ số học viên phải từ 0 đến 500.' });
    }

    const updatedAt = new Date().toISOString();
    const updateData = {
      name: name.slice(0, 140),
      courseTitle: courseTitle.slice(0, 160),
      schedule: schedule.slice(0, 160),
      location: location.slice(0, 200),
      mode: mode.slice(0, 60) || 'Trực tiếp',
      studentCount,
      updatedAt,
    };
    await ref.update(updateData);
    return res.json({ id: ref.id, ...existing, ...updateData });
  } catch (err) {
    console.error('PATCH /api/teacher/classes/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật thông tin lớp học.' });
  }
});

app.get('/api/teacher/lesson-plans', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    await ensureSeeded();
    const snap =
      req.requester.role === 'ADMIN'
        ? await db.collection('lessonPlans').get()
        : await db.collection('lessonPlans').where('teacherId', '==', req.user.uid).get();
    const lessonPlans = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
    return res.json({ lessonPlans });
  } catch (err) {
    console.error('GET /api/teacher/lesson-plans error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải danh sách giáo án.' });
  }
});

function sanitizeLessonHtml(raw) {
  return String(raw || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '')
    .slice(0, 16000);
}

const ALLOWED_LESSON_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

app.post('/api/teacher/lesson-plans', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const lessonDate = typeof req.body?.lessonDate === 'string' ? req.body.lessonDate.trim() : '';
    const objectives = typeof req.body?.objectives === 'string' ? req.body.objectives.trim() : '';
    const content = sanitizeLessonHtml(typeof req.body?.content === 'string' ? req.body.content.trim() : '');
    const homeworkNote = typeof req.body?.homeworkNote === 'string' ? req.body.homeworkNote.trim() : '';
    const driveLink = typeof req.body?.driveLink === 'string' ? req.body.driveLink.trim().slice(0, 500) : '';

    const attBase64 = typeof req.body?.attachmentBase64 === 'string' ? req.body.attachmentBase64.trim() : '';
    const attName = typeof req.body?.attachmentName === 'string' ? req.body.attachmentName.trim().slice(0, 180) : '';
    const attMime = typeof req.body?.attachmentMime === 'string' ? req.body.attachmentMime.trim() : '';

    if (title.length < 2 || title.length > 200 || !content) {
      return res.status(400).json({ error: 'Vui lòng nhập tiêu đề và nội dung giáo án.' });
    }

    if (attBase64) {
      if (!ALLOWED_LESSON_MIMES.has(attMime)) {
        return res.status(400).json({ error: 'Chỉ hỗ trợ tệp bài giảng định dạng Word (.doc/.docx) hoặc PDF (.pdf).' });
      }
      if (attBase64.length > 900000) {
        return res.status(400).json({ error: 'Tệp đính kèm vượt quá 650KB. Với tệp lớn hơn, vui lòng dán link Google Drive.' });
      }
    }

    const clsTarget = await resolveTargetClass(req.body?.classId, req);
    if (clsTarget.error) {
      return res.status(clsTarget.errorStatus).json({ error: clsTarget.error });
    }

    const now = new Date().toISOString();
    const docData = {
      title,
      classId: clsTarget.classId,
      className: clsTarget.className,
      lessonDate: lessonDate.slice(0, 40) || getTodayDateKey(),
      objectives: objectives.slice(0, 1000),
      content,
      homeworkNote: homeworkNote.slice(0, 1000),
      ...(driveLink ? { driveLink } : {}),
      ...(attBase64
        ? {
            attachmentName: attName || 'bai-giang.pdf',
            attachmentMime: attMime,
            attachmentSize: Math.floor((attBase64.length * 3) / 4),
          }
        : {}),
      teacherId: req.user.uid,
      teacherName: req.requester.displayName,
      createdAt: now,
      updatedAt: now,
    };

    const ref = db.collection('lessonPlans').doc();
    if (attBase64) {
      const batch = db.batch();
      batch.set(ref, docData);
      batch.set(db.collection('lessonFiles').doc(ref.id), {
        teacherId: req.user.uid,
        fileName: attName || 'bai-giang.pdf',
        mime: attMime,
        data: attBase64,
        createdAt: now,
      });
      await batch.commit();
    } else {
      await ref.set(docData);
    }

    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/teacher/lesson-plans error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể lưu giáo án.' });
  }
});

app.get('/api/teacher/lesson-plans/:id/file', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const planId = req.params.id;
    const [planSnap, fileSnap] = await Promise.all([
      db.collection('lessonPlans').doc(planId).get(),
      db.collection('lessonFiles').doc(planId).get(),
    ]);
    if (!planSnap.exists || !fileSnap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy tệp bài giảng đính kèm.' });
    }
    if (req.requester.role !== 'ADMIN' && planSnap.data()?.teacherId !== req.user.uid) {
      return res.status(403).json({ error: 'Bạn không có quyền tải tệp của giáo án này.' });
    }
    const f = fileSnap.data();
    const buf = Buffer.from(f.data, 'base64');
    res.setHeader('Content-Type', f.mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.fileName || 'bai-giang')}`);
    return res.send(buf);
  } catch (err) {
    console.error('GET /api/teacher/lesson-plans/:id/file error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải tệp bài giảng.' });
  }
});

app.patch('/api/teacher/lesson-plans/:id', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const ref = db.collection('lessonPlans').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy giáo án.' });
    }
    const existing = snap.data();
    if (req.requester.role !== 'ADMIN' && existing.teacherId !== req.user.uid) {
      return res.status(403).json({ error: 'Bạn chỉ được sửa giáo án của mình.' });
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : existing.title;
    const lessonDate = typeof req.body?.lessonDate === 'string' ? req.body.lessonDate.trim() : existing.lessonDate;
    const objectives = typeof req.body?.objectives === 'string' ? req.body.objectives.trim() : existing.objectives;
    const content =
      typeof req.body?.content === 'string' ? sanitizeLessonHtml(req.body.content.trim()) : existing.content;
    const homeworkNote =
      typeof req.body?.homeworkNote === 'string' ? req.body.homeworkNote.trim() : existing.homeworkNote || '';
    const driveLink =
      typeof req.body?.driveLink === 'string' ? req.body.driveLink.trim().slice(0, 500) : existing.driveLink || '';

    const attBase64 = typeof req.body?.attachmentBase64 === 'string' ? req.body.attachmentBase64.trim() : '';
    const attName = typeof req.body?.attachmentName === 'string' ? req.body.attachmentName.trim().slice(0, 180) : '';
    const attMime = typeof req.body?.attachmentMime === 'string' ? req.body.attachmentMime.trim() : '';

    if (!title || !content) {
      return res.status(400).json({ error: 'Tiêu đề và nội dung giáo án không được để trống.' });
    }

    if (attBase64) {
      if (!ALLOWED_LESSON_MIMES.has(attMime)) {
        return res.status(400).json({ error: 'Chỉ hỗ trợ tệp Word (.doc/.docx) hoặc PDF (.pdf).' });
      }
      if (attBase64.length > 900000) {
        return res.status(400).json({ error: 'Tệp đính kèm vượt quá 650KB.' });
      }
    }

    let classId = existing.classId;
    let className = existing.className;
    if (typeof req.body?.classId === 'string') {
      const clsTarget = await resolveTargetClass(req.body.classId, req);
      if (clsTarget.error) {
        return res.status(clsTarget.errorStatus).json({ error: clsTarget.error });
      }
      classId = clsTarget.classId;
      className = clsTarget.className;
    }

    const updatedAt = new Date().toISOString();
    const updateData = {
      title: title.slice(0, 200),
      classId,
      className,
      lessonDate: lessonDate.slice(0, 40),
      objectives: objectives.slice(0, 1000),
      content,
      homeworkNote: homeworkNote.slice(0, 1000),
      driveLink,
      ...(attBase64
        ? {
            attachmentName: attName || 'bai-giang.pdf',
            attachmentMime: attMime,
            attachmentSize: Math.floor((attBase64.length * 3) / 4),
          }
        : {}),
      updatedAt,
    };
    await ref.update(updateData);
    if (attBase64) {
      await db.collection('lessonFiles').doc(ref.id).set({
        teacherId: existing.teacherId,
        fileName: attName || 'bai-giang.pdf',
        mime: attMime,
        data: attBase64,
        createdAt: updatedAt,
      });
    }
    return res.json({ id: ref.id, ...existing, ...updateData });
  } catch (err) {
    console.error('PATCH /api/teacher/lesson-plans/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật giáo án.' });
  }
});

app.delete('/api/teacher/lesson-plans/:id', verifyBearerToken, requireTeacherOrAdmin, async (req, res) => {
  try {
    const ref = db.collection('lessonPlans').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy giáo án.' });
    }
    if (req.requester.role !== 'ADMIN' && snap.data()?.teacherId !== req.user.uid) {
      return res.status(403).json({ error: 'Bạn chỉ được xóa giáo án của mình.' });
    }
    await Promise.all([ref.delete(), db.collection('lessonFiles').doc(req.params.id).delete().catch(() => {})]);
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    console.error('DELETE /api/teacher/lesson-plans/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể xóa giáo án.' });
  }
});

// ==========================================
// AI PRONUNCIATION LAB
// ==========================================
app.get('/api/pronunciation/sentences', verifyBearerToken, (_req, res) => {
  return res.json({ sentences: PRONUNCIATION_SENTENCES });
});

app.get('/api/pronunciation/attempts', verifyBearerToken, async (req, res) => {
  try {
    const snap = await db
      .collection('pronunciationAttempts')
      .where('ownerId', '==', req.user.uid)
      .get();
    const attempts = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 20);
    return res.json({ attempts });
  } catch (err) {
    console.error('GET /api/pronunciation/attempts error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải lịch sử luyện phát âm.' });
  }
});

app.post('/api/pronunciation/attempts', verifyBearerToken, async (req, res) => {
  try {
    const sentenceId = typeof req.body?.sentenceId === 'string' ? req.body.sentenceId.trim() : '';
    const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim().slice(0, 500) : '';
    const confidence = Number(req.body?.confidence);

    const target = PRONUNCIATION_SENTENCES.find((s) => s.id === sentenceId);
    if (!target) {
      return res.status(404).json({ error: 'Không tìm thấy câu mẫu.' });
    }
    if (!transcript) {
      return res.status(400).json({ error: 'Không nhận được giọng đọc. Vui lòng thử lại.' });
    }

    const graded = scorePronunciation(target.text, transcript, confidence);
    const now = new Date().toISOString();
    const attemptData = {
      ownerId: req.user.uid,
      sentenceId: target.id,
      sentence: target.text,
      transcript,
      accuracy: graded.accuracy,
      score: graded.score,
      createdAt: now,
    };

    const ref = await db.collection('pronunciationAttempts').add(attemptData);

    // Bump streak at most once per calendar day (UTC+7)
    const userRef = db.collection('users').doc(req.user.uid);
    const userSnap = await userRef.get();
    const userData = userSnap.exists ? userSnap.data() : {};
    const todayKey = getTodayDateKey();
    const lastStreakDate = userData.lastActivityDate || '';
    const nextStreak =
      lastStreakDate === todayKey
        ? Math.max(1, Number(userData.streakDays || 1))
        : Math.min(10000, Math.max(1, Number(userData.streakDays || 0) + 1));
    const nextProgress = Math.min(100, Number(userData.courseProgress || 0) + (graded.score >= 70 ? 2 : 1));

    await userRef.set(
      {
        streakDays: nextStreak,
        courseProgress: nextProgress,
        lastActivityDate: todayKey,
        updatedAt: now,
      },
      { merge: true }
    );

    return res.status(201).json({
      attempt: { id: ref.id, ...attemptData },
      words: graded.words,
      streakDays: nextStreak,
      courseProgress: nextProgress,
    });
  } catch (err) {
    console.error('POST /api/pronunciation/attempts error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể lưu kết quả luyện phát âm.' });
  }
});

// ==========================================
// TUITION PAYMENT & ORDERS (QR TRANSFER)
// ==========================================
app.get('/api/payment/config', async (_req, res) => {
  try {
    const snap = await db.collection('settings').doc('payment').get();
    if (!snap.exists) {
      return res.json({ configured: false });
    }
    const data = snap.data();
    if (!data.bankBin || !data.accountNo || !data.accountName) {
      return res.json({ configured: false });
    }
    return res.json({
      configured: true,
      bankBin: data.bankBin,
      bankName: data.bankName || '',
      accountNo: data.accountNo,
      accountName: data.accountName,
      note: data.note || '',
    });
  } catch (err) {
    console.error('GET /api/payment/config error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải cấu hình thanh toán.' });
  }
});

app.put('/api/admin/payment-config', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const bankBin = typeof req.body?.bankBin === 'string' ? req.body.bankBin.trim() : '';
    const bankName = typeof req.body?.bankName === 'string' ? req.body.bankName.trim() : '';
    const accountNo = typeof req.body?.accountNo === 'string' ? req.body.accountNo.trim() : '';
    const accountName = typeof req.body?.accountName === 'string' ? req.body.accountName.trim().toUpperCase() : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!/^[0-9]{4,12}$/.test(bankBin)) {
      return res.status(400).json({ error: 'Mã BIN ngân hàng phải gồm 4-12 chữ số (ví dụ: 970436).' });
    }
    if (!bankName || bankName.length > 120) {
      return res.status(400).json({ error: 'Vui lòng nhập tên ngân hàng.' });
    }
    if (!/^[0-9A-Za-z]{4,30}$/.test(accountNo)) {
      return res.status(400).json({ error: 'Số tài khoản không hợp lệ.' });
    }
    if (!accountName || accountName.length > 120) {
      return res.status(400).json({ error: 'Vui lòng nhập tên chủ tài khoản.' });
    }

    const payload = {
      bankBin,
      bankName,
      accountNo,
      accountName,
      note: note.slice(0, 300),
      updatedAt: new Date().toISOString(),
    };
    await db.collection('settings').doc('payment').set(payload);
    return res.json({ configured: true, ...payload });
  } catch (err) {
    console.error('PUT /api/admin/payment-config error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể lưu cấu hình thanh toán.' });
  }
});

app.post('/api/orders', verifyBearerToken, async (req, res) => {
  try {
    await ensureSeeded();
    const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId.trim() : '';
    if (!courseId) {
      return res.status(400).json({ error: 'Thiếu mã khóa học.' });
    }
    const courseSnap = await db.collection('courses').doc(courseId).get();
    if (!courseSnap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy khóa học.' });
    }
    const course = courseSnap.data();
    const amount = parseVndAmount(course.price);
    if (amount <= 0) {
      return res.status(400).json({ error: 'Khóa học này chưa có mức học phí hợp lệ để thanh toán trực tuyến.' });
    }

    const requester = await getRequesterProfile(req);
    let code = generateOrderCode();
    const dupCheck = await db.collection('orders').where('code', '==', code).limit(1).get();
    if (!dupCheck.empty) {
      code = generateOrderCode();
    }

    const now = new Date().toISOString();
    const orderData = {
      ownerId: req.user.uid,
      studentName: requester.displayName,
      email: (req.user.email || '').slice(0, 200),
      courseId: courseSnap.id,
      courseTitle: course.title,
      amount,
      code,
      status: 'pending',
      createdAt: now,
    };
    const ref = await db.collection('orders').add(orderData);
    return res.status(201).json({ id: ref.id, ...orderData });
  } catch (err) {
    console.error('POST /api/orders error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tạo đơn đăng ký học phí.' });
  }
});

app.get('/api/orders/mine', verifyBearerToken, async (req, res) => {
  try {
    const snap = await db.collection('orders').where('ownerId', '==', req.user.uid).get();
    const orders = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return res.json({ orders });
  } catch (err) {
    console.error('GET /api/orders/mine error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải danh sách đơn học phí.' });
  }
});

app.patch('/api/orders/:id/notify', verifyBearerToken, async (req, res) => {
  try {
    const ref = db.collection('orders').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
    }
    const data = snap.data();
    if (data.ownerId !== req.user.uid) {
      return res.status(403).json({ error: 'Bạn không có quyền thao tác đơn hàng này.' });
    }
    if (data.status === 'paid' || data.status === 'cancelled') {
      return res.json({ id: ref.id, ...data });
    }
    const notifiedAt = new Date().toISOString();
    await ref.update({ status: 'awaiting_confirmation', notifiedAt });
    return res.json({ id: ref.id, ...data, status: 'awaiting_confirmation', notifiedAt });
  } catch (err) {
    console.error('PATCH /api/orders/:id/notify error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật trạng thái chuyển khoản.' });
  }
});

app.get('/api/admin/orders', verifyBearerToken, requireAdmin, async (_req, res) => {
  try {
    const snap = await db.collection('orders').get();
    const orders = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return res.json({ orders });
  } catch (err) {
    console.error('GET /api/admin/orders error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải danh sách đơn thanh toán.' });
  }
});

app.patch('/api/admin/orders/:id', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const status = req.body?.status;
    if (!['paid', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái đơn hàng không hợp lệ.' });
    }
    const ref = db.collection('orders').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
    }
    const order = snap.data();
    const now = new Date().toISOString();
    const updateData = status === 'paid' ? { status, paidAt: now } : { status, cancelledAt: now };
    await ref.update(updateData);

    if (status === 'paid' && order.ownerId && order.courseTitle) {
      await db
        .collection('users')
        .doc(order.ownerId)
        .set({ enrolledCourseTitle: order.courseTitle, updatedAt: now }, { merge: true });
    }

    return res.json({ id: ref.id, ...order, ...updateData });
  } catch (err) {
    console.error('PATCH /api/admin/orders/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật đơn hàng.' });
  }
});

app.get('/api/admin/overview', verifyBearerToken, requireAdmin, async (_req, res) => {
  try {
    await ensureSeeded();
    const [usersSnap, coursesSnap, consultationsSnap, submissionsSnap, assignmentsSnap, attemptsSnap, ordersSnap, classesSnap, honorsSnap, articlesSnap] =
      await Promise.all([
        db.collection('users').get(),
        db.collection('courses').get(),
        db.collection('consultations').orderBy('createdAt', 'desc').get(),
        db.collection('submissions').get(),
        db.collection('assignments').get(),
        db.collection('examAttempts').get(),
        db.collection('orders').get(),
        db.collection('classes').get(),
        db.collection('honorStudents').orderBy('rank', 'asc').get(),
        db.collection('articles').orderBy('order', 'asc').get(),
      ]);

    const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const consultations = consultationsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const courses = coursesSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const orders = ordersSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const classes = classesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const honors = honorsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const articles = articlesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const pendingSubmissions = submissionsSnap.docs.filter((d) => d.data()?.status === 'pending').length;
    const newConsultations = consultations.filter((c) => c.status === 'Mới').length;
    const teacherCount = users.filter((u) => u.role === 'TEACHER' || u.role === 'ADMIN').length;
    const awaitingOrders = orders.filter((o) => o.status === 'awaiting_confirmation').length;

    return res.json({
      stats: {
        totalUsers: users.length,
        teacherCount,
        totalCourses: courses.length,
        totalConsultations: consultations.length,
        newConsultations,
        totalAssignments: assignmentsSnap.size,
        pendingSubmissions,
        totalExamAttempts: attemptsSnap.size,
        awaitingOrders,
      },
      users,
      consultations,
      courses,
      orders,
      classes,
      honors,
      articles,
    });
  } catch (err) {
    console.error('GET /api/admin/overview error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tải dữ liệu quản trị.' });
  }
});

app.patch('/api/admin/consultations/:id', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const status = req.body?.status;
    if (!['Mới', 'Đã liên hệ', 'Đã đăng ký'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái tư vấn không hợp lệ.' });
    }
    const ref = db.collection('consultations').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy yêu cầu tư vấn.' });
    }
    const updatedAt = new Date().toISOString();
    await ref.update({ status, updatedAt });
    return res.json({ id: ref.id, ...snap.data(), status, updatedAt });
  } catch (err) {
    console.error('PATCH /api/admin/consultations/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật trạng thái tư vấn.' });
  }
});

app.patch('/api/admin/users/:uid/role', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const role = req.body?.role;
    if (!['STUDENT', 'TEACHER', 'ADMIN'].includes(role)) {
      return res.status(400).json({ error: 'Vai trò không hợp lệ.' });
    }
    const ref = db.collection('users').doc(req.params.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy người dùng.' });
    }
    const existing = snap.data();
    if ((existing.email || '').toLowerCase() === PRIMARY_ADMIN_EMAIL && role !== 'ADMIN') {
      return res.status(400).json({ error: 'Không thể hạ quyền quản trị viên chính của hệ thống.' });
    }
    const updatedAt = new Date().toISOString();
    await ref.update({ role, updatedAt });
    return res.json({ id: ref.id, ...existing, role, updatedAt });
  } catch (err) {
    console.error('PATCH /api/admin/users/:uid/role error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật vai trò người dùng.' });
  }
});

app.patch('/api/admin/users/:uid/class', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const classId = typeof req.body?.classId === 'string' ? req.body.classId.trim() : '';
    const ref = db.collection('users').doc(req.params.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy người dùng.' });
    }

    let enrolledClassId = '';
    let enrolledCourseTitle = snap.data()?.enrolledCourseTitle || 'Luyện Thi IELTS 6.5+';
    if (classId) {
      const clsSnap = await db.collection('classes').doc(classId).get();
      if (!clsSnap.exists) {
        return res.status(404).json({ error: 'Không tìm thấy lớp học.' });
      }
      enrolledClassId = clsSnap.id;
      if (clsSnap.data()?.courseTitle) {
        enrolledCourseTitle = clsSnap.data().courseTitle;
      }
    }

    const updatedAt = new Date().toISOString();
    await ref.update({ enrolledClassId, enrolledCourseTitle, updatedAt });
    return res.json({ id: ref.id, ...snap.data(), enrolledClassId, enrolledCourseTitle, updatedAt });
  } catch (err) {
    console.error('PATCH /api/admin/users/:uid/class error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể gán lớp học cho học viên.' });
  }
});

app.post('/api/admin/courses', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'Tổng quát';
    const price = typeof req.body?.price === 'string' ? req.body.price.trim() : '';
    const sessions = typeof req.body?.sessions === 'string' ? req.body.sessions.trim() : '';
    const level = typeof req.body?.level === 'string' ? req.body.level.trim() : 'Mọi trình độ';
    const badge = typeof req.body?.badge === 'string' ? req.body.badge.trim() : 'Khóa mới';
    const color =
      typeof req.body?.color === 'string' && req.body.color.trim()
        ? req.body.color.trim()
        : 'from-[#1E3A8A] to-[#0D9488]';
    const features = Array.isArray(req.body?.features)
      ? req.body.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 6)
      : [];

    if (title.length < 3 || title.length > 160 || !price || !sessions) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên khóa học, học phí và thời lượng.' });
    }

    const snap = await db.collection('courses').get();
    const docData = {
      title,
      category: category.slice(0, 60),
      price: price.slice(0, 60),
      sessions: sessions.slice(0, 80),
      level: level.slice(0, 80),
      badge: badge.slice(0, 60),
      color: color.slice(0, 80),
      features: features.length > 0 ? features : ['Lộ trình cá nhân hóa theo năng lực', 'Tài liệu & bài tập chuẩn LMS'],
      order: snap.size + 1,
      updatedAt: new Date().toISOString(),
    };
    const ref = await db.collection('courses').add(docData);
    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/admin/courses error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể tạo khóa học mới.' });
  }
});

app.delete('/api/admin/courses/:id', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    await db.collection('courses').doc(req.params.id).delete();
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    console.error('DELETE /api/admin/courses/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể xóa khóa học.' });
  }
});

// ==========================================
// ADMIN HONORS (VINH DANH) & ARTICLES (GÓC HỌC TẬP)
// ==========================================
app.post('/api/admin/honors', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.trim() : '/avatars/avatar-1.svg';
    const className = typeof req.body?.className === 'string' ? req.body.className.trim() : '';
    const courseTitle = typeof req.body?.courseTitle === 'string' ? req.body.courseTitle.trim() : '';
    const score = typeof req.body?.score === 'string' ? req.body.score.trim() : '';
    const rank = Math.max(1, Math.min(100, Math.floor(Number(req.body?.rank) || 1)));
    const achievement = typeof req.body?.achievement === 'string' ? req.body.achievement.trim() : '';

    if (!name || !className || !score) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên học viên, lớp và điểm số.' });
    }

    const docData = {
      name: name.slice(0, 120),
      avatarUrl: avatarUrl.slice(0, 500) || '/avatars/avatar-1.svg',
      className: className.slice(0, 140),
      courseTitle: courseTitle.slice(0, 160),
      score: score.slice(0, 30),
      rank,
      achievement: achievement.slice(0, 300),
      order: rank,
      updatedAt: new Date().toISOString(),
    };
    const ref = await db.collection('honorStudents').add(docData);
    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/admin/honors error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể thêm học viên vinh danh.' });
  }
});

app.patch('/api/admin/honors/:id', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const ref = db.collection('honorStudents').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy mục vinh danh.' });
    }
    const ex = snap.data();
    const rank = Math.max(1, Math.min(100, Math.floor(Number(req.body?.rank ?? ex.rank) || 1)));
    const updateData = {
      name: typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : ex.name,
      avatarUrl: typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.trim().slice(0, 500) : ex.avatarUrl,
      className: typeof req.body?.className === 'string' ? req.body.className.trim().slice(0, 140) : ex.className,
      courseTitle: typeof req.body?.courseTitle === 'string' ? req.body.courseTitle.trim().slice(0, 160) : ex.courseTitle,
      score: typeof req.body?.score === 'string' ? req.body.score.trim().slice(0, 30) : ex.score,
      rank,
      order: rank,
      achievement: typeof req.body?.achievement === 'string' ? req.body.achievement.trim().slice(0, 300) : ex.achievement,
      updatedAt: new Date().toISOString(),
    };
    await ref.update(updateData);
    return res.json({ id: ref.id, ...ex, ...updateData });
  } catch (err) {
    console.error('PATCH /api/admin/honors/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật học viên vinh danh.' });
  }
});

app.delete('/api/admin/honors/:id', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    await db.collection('honorStudents').doc(req.params.id).delete();
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    console.error('DELETE /api/admin/honors/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể xóa học viên vinh danh.' });
  }
});

app.post('/api/admin/articles', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'Góc học tập';
    const readTime = typeof req.body?.readTime === 'string' ? req.body.readTime.trim() : '4 phút đọc';
    const date = typeof req.body?.date === 'string' ? req.body.date.trim() : getTodayDateKey();
    const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim() : '';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const tagColor =
      typeof req.body?.tagColor === 'string' && req.body.tagColor.trim()
        ? req.body.tagColor.trim()
        : 'bg-teal-100 text-teal-800';

    if (title.length < 3 || !summary || !content) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tiêu đề, tóm tắt và nội dung bài viết.' });
    }

    const snap = await db.collection('articles').get();
    const docData = {
      title: title.slice(0, 220),
      category: category.slice(0, 60),
      readTime: readTime.slice(0, 40),
      date: date.slice(0, 40),
      summary: summary.slice(0, 600),
      content: content.slice(0, 8000),
      tagColor: tagColor.slice(0, 80),
      order: snap.size + 1,
      updatedAt: new Date().toISOString(),
    };
    const ref = await db.collection('articles').add(docData);
    return res.status(201).json({ id: ref.id, ...docData });
  } catch (err) {
    console.error('POST /api/admin/articles error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể đăng bài viết mới.' });
  }
});

app.patch('/api/admin/articles/:id', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    const ref = db.collection('articles').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Không tìm thấy bài viết.' });
    }
    const ex = snap.data();
    const updateData = {
      title: typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 220) : ex.title,
      category: typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 60) : ex.category,
      readTime: typeof req.body?.readTime === 'string' ? req.body.readTime.trim().slice(0, 40) : ex.readTime,
      date: typeof req.body?.date === 'string' ? req.body.date.trim().slice(0, 40) : ex.date,
      summary: typeof req.body?.summary === 'string' ? req.body.summary.trim().slice(0, 600) : ex.summary,
      content: typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 8000) : ex.content,
      updatedAt: new Date().toISOString(),
    };
    await ref.update(updateData);
    return res.json({ id: ref.id, ...ex, ...updateData });
  } catch (err) {
    console.error('PATCH /api/admin/articles/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể cập nhật bài viết.' });
  }
});

app.delete('/api/admin/articles/:id', verifyBearerToken, requireAdmin, async (req, res) => {
  try {
    await db.collection('articles').doc(req.params.id).delete();
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    console.error('DELETE /api/admin/articles/:id error:', err?.message || err);
    return res.status(500).json({ error: 'Không thể xóa bài viết.' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.get('/{*splat}', (_req, res) => {
  const indexFile = path.join(distDir, 'index.html');
  if (fs.existsSync(indexFile)) {
    return res.sendFile(indexFile);
  }
  return res.status(503).send('Ứng dụng đang được biên dịch.');
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`iEnglish LMS server listening at http://localhost:${port}`);
});
