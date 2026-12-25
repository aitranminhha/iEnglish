import express from 'express';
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
} from './seedData.js';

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
app.use(express.json({ limit: '1mb' }));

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

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ienglish-lms', timestamp: new Date().toISOString() });
});

app.get('/api/public/catalog', async (_req, res) => {
  try {
    await ensureSeeded();
    const [coursesSnap, articlesSnap] = await Promise.all([
      db.collection('courses').orderBy('order', 'asc').get(),
      db.collection('articles').orderBy('order', 'asc').get(),
    ]);
    const courses = coursesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const articles = articlesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return res.json({ courses, articles });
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
    createdAt: data.createdAt || '',
  };
}

app.get('/api/exams', verifyBearerToken, async (_req, res) => {
  try {
    await ensureSeeded();
    const snap = await db.collection('exams').get();
    const exams = snap.docs.map(sanitizeExamForStudent);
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

app.get('/api/admin/overview', verifyBearerToken, requireAdmin, async (_req, res) => {
  try {
    await ensureSeeded();
    const [usersSnap, coursesSnap, consultationsSnap, submissionsSnap, assignmentsSnap, attemptsSnap] =
      await Promise.all([
        db.collection('users').get(),
        db.collection('courses').get(),
        db.collection('consultations').orderBy('createdAt', 'desc').get(),
        db.collection('submissions').get(),
        db.collection('assignments').get(),
        db.collection('examAttempts').get(),
      ]);

    const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const consultations = consultationsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const courses = coursesSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    const pendingSubmissions = submissionsSnap.docs.filter((d) => d.data()?.status === 'pending').length;
    const newConsultations = consultations.filter((c) => c.status === 'Mới').length;
    const teacherCount = users.filter((u) => u.role === 'TEACHER' || u.role === 'ADMIN').length;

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
      },
      users,
      consultations,
      courses,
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
