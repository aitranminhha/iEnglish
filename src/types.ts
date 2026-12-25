export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export type AppView = 'public' | 'lms-student' | 'lms-teacher' | 'lms-admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: UserRole;
  streakDays: number;
  courseProgress: number;
  enrolledCourseTitle: string;
  enrolledClassId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Course {
  id: string;
  title: string;
  category: string;
  price: string;
  sessions: string;
  level: string;
  badge: string;
  color: string;
  features: string[];
  order: number;
}

export interface Article {
  id: string;
  category: string;
  readTime: string;
  date: string;
  title: string;
  summary: string;
  content: string;
  tagColor: string;
  order?: number;
}

export interface ClassRoom {
  id: string;
  name: string;
  courseTitle: string;
  schedule: string;
  location: string;
  mode: string;
  studentCount: number;
  teacherId: string;
  teacherName: string;
  createdAt?: string;
}

export interface Assignment {
  id: string;
  title: string;
  type: string;
  duration: string;
  deadline: string;
  description?: string;
  classId?: string;
  className?: string;
  teacherId: string;
  teacherName: string;
  createdAt: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correct?: number;
  explanation?: string;
}

export interface ExamQuestionResult {
  correct: number;
  explanation: string;
  isCorrect: boolean;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  durationSeconds: number;
  questions: QuizQuestion[];
  classId?: string;
  className?: string;
  teacherId?: string;
  teacherName?: string;
  createdAt?: string;
}

export interface HonorStudent {
  id: string;
  name: string;
  avatarUrl: string;
  className: string;
  courseTitle: string;
  score: string;
  rank: number;
  achievement: string;
  order?: number;
}

export interface LessonPlan {
  id: string;
  title: string;
  classId: string;
  className: string;
  lessonDate: string;
  objectives: string;
  content: string;
  homeworkNote?: string;
  attachmentName?: string;
  attachmentMime?: string;
  attachmentSize?: number;
  driveLink?: string;
  teacherId: string;
  teacherName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExamAttempt {
  id: string;
  ownerId: string;
  studentName: string;
  examId: string;
  examTitle: string;
  answers: Record<string, number>;
  correctCount: number;
  totalQuestions: number;
  scoreTen: number;
  timeSpentSeconds: number;
  submittedAt: string;
}

export interface Submission {
  id: string;
  ownerId: string;
  studentName: string;
  assignmentId?: string;
  assignmentTitle: string;
  content: string;
  status: 'pending' | 'graded';
  score: string;
  feedback: string;
  gradedBy?: string;
  gradedById?: string;
  hasAudio?: boolean;
  audioDurationSec?: number;
  submittedAt: string;
  gradedAt?: string;
}

export interface Consultation {
  id: string;
  name: string;
  phone: string;
  email?: string;
  course: string;
  status: 'Mới' | 'Đã liên hệ' | 'Đã đăng ký';
  createdAt: string;
  updatedAt?: string;
}

export interface PronunciationSentence {
  id: string;
  level: string;
  text: string;
  meaning: string;
  tip: string;
}

export interface PronunciationWordResult {
  word: string;
  correct: boolean;
}

export interface PronunciationAttempt {
  id: string;
  ownerId: string;
  sentenceId: string;
  sentence: string;
  transcript: string;
  accuracy: number;
  score: number;
  createdAt: string;
}

export interface PaymentConfig {
  configured: boolean;
  bankBin?: string;
  bankName?: string;
  accountNo?: string;
  accountName?: string;
  note?: string;
}

export interface TuitionOrder {
  id: string;
  ownerId: string;
  studentName: string;
  email?: string;
  courseId: string;
  courseTitle: string;
  amount: number;
  code: string;
  status: 'pending' | 'awaiting_confirmation' | 'paid' | 'cancelled';
  createdAt: string;
  notifiedAt?: string;
  paidAt?: string;
}

export interface AdminStats {
  totalUsers: number;
  teacherCount: number;
  totalCourses: number;
  totalConsultations: number;
  newConsultations: number;
  totalAssignments: number;
  pendingSubmissions: number;
  totalExamAttempts: number;
  awaitingOrders?: number;
}
