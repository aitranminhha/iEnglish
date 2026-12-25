import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  ChevronRight,
  Clock,
  Flame,
  GraduationCap,
  Mail,
  MapPin,
  Menu,
  Phone,
  Play,
  Search,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { IELogo } from './IELogo';
import type { Article, Course, HonorStudent, UserProfile } from '../types';

interface PublicPortalProps {
  courses: Course[];
  articles: Article[];
  honors: HonorStudent[];
  catalogLoading: boolean;
  userProfile: UserProfile | null;
  onOpenLms: (preferredView?: 'student' | 'teacher' | 'admin') => void;
  onStartTrialExam: () => void;
  onEnrollCourse: (course: Course) => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function PublicPortal({
  courses,
  articles,
  honors,
  catalogLoading,
  userProfile,
  onOpenLms,
  onStartTrialExam,
  onEnrollCourse,
  showToast,
}: PublicPortalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [consultModalCourse, setConsultModalCourse] = useState<string | null>(null);
  const [consultForm, setConsultForm] = useState({ name: '', phone: '', email: '' });
  const [consultSubmitting, setConsultSubmitting] = useState(false);
  const [consultError, setConsultError] = useState<string | null>(null);
  const [readingArticle, setReadingArticle] = useState<Article | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(courses.map((c) => c.category)));
    return ['Tất cả', ...unique];
  }, [courses]);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'Tất cả') return courses;
    return courses.filter((c) => c.category === selectedCategory);
  }, [courses, selectedCategory]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleConsultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultModalCourse) return;
    setConsultError(null);
    setConsultSubmitting(true);

    try {
      const res = await fetch('/api/consultations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: consultForm.name.trim(),
          phone: consultForm.phone.trim(),
          email: consultForm.email.trim(),
          course: consultModalCourse,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConsultError(data.error || 'Không thể gửi yêu cầu tư vấn. Vui lòng kiểm tra lại thông tin.');
        return;
      }
      setConsultForm({ name: '', phone: '', email: '' });
      setConsultModalCourse(null);
      showToast('Đăng ký tư vấn thành công! Đội ngũ tuyển sinh iEnglish sẽ liên hệ sớm nhất.');
    } catch {
      setConsultError('Kết nối tạm gián đoạn. Vui lòng thử lại hoặc gọi hotline 0877 952 666.');
    } finally {
      setConsultSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <button
            type="button"
            id="brand-home-btn"
            className="flex items-center gap-3 text-left group cursor-pointer"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <IELogo className="h-11 w-11 shadow-md rounded-2xl group-hover:scale-105 transition duration-200" />
            <div>
              <div className="leading-none">
                <span className="text-xl font-extrabold tracking-tight text-[#1E3A8A]">iEnglish</span>
                <span className="text-xl font-bold text-[#0D9488]">.edu.vn</span>
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mt-1">
                NAHA Ecosystem
              </p>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600" aria-label="Điều hướng chính">
            <button type="button" onClick={() => scrollToSection('courses')} className="hover:text-[#1E3A8A] transition cursor-pointer">
              Khóa học
            </button>
            <button type="button" onClick={() => scrollToSection('courses')} className="hover:text-[#1E3A8A] transition cursor-pointer">
              Học phí
            </button>
            <button type="button" onClick={() => scrollToSection('news')} className="hover:text-[#1E3A8A] transition cursor-pointer">
              Tin tức &amp; Góc học tập
            </button>
            <button type="button" onClick={() => scrollToSection('footer')} className="hover:text-[#1E3A8A] transition cursor-pointer">
              Liên hệ
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Tìm kiếm khóa học, bài viết, học viên"
              title="Tìm kiếm"
              onClick={() => {
                setSearchQuery('');
                setSearchOpen(true);
              }}
              className="p-2.5 rounded-full text-slate-600 hover:text-[#1E3A8A] hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              id="header-lms-btn"
              onClick={() => onOpenLms()}
              className="flex items-center gap-2 rounded-full bg-[#1E3A8A] hover:bg-blue-800 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 cursor-pointer"
            >
              <GraduationCap className="h-4 w-4 text-[#F59E0B]" />
              <span>{userProfile ? 'Vào Cổng LMS' : 'Đăng nhập LMS'}</span>
            </button>

            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg animate-ie-fade">
            <button type="button" onClick={() => scrollToSection('courses')} className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Khóa học &amp; Học phí
            </button>
            <button type="button" onClick={() => scrollToSection('news')} className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Tin tức &amp; Góc học tập
            </button>
            <button type="button" onClick={() => scrollToSection('footer')} className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Liên hệ (Hotline: 0877 952 666)
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#1E3A8A] via-[#173073] to-[#0D9488] text-white py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6 text-center lg:text-left">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
              Hệ thống đào tạo Anh ngữ chuẩn Quốc tế
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.14] tracking-tight">
              Chinh phục Tiếng Anh <span className="text-[#F59E0B]">Chuẩn Quốc Tế</span>
            </h1>
            <p className="text-base sm:text-lg text-blue-100 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Kết hợp phương pháp giảng dạy chuẩn học thuật cùng nền tảng LMS thông minh, giúp bạn bứt phá phản xạ giao tiếp, chuẩn hóa phát âm và đạt band điểm IELTS mục tiêu.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-2">
              <button
                type="button"
                id="hero-courses-btn"
                onClick={() => scrollToSection('courses')}
                className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-900 font-bold px-7 py-3.5 shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                Khám phá khóa học <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                id="hero-exam-btn"
                onClick={onStartTrialExam}
                className="rounded-xl bg-white/12 hover:bg-white/20 border border-white/30 text-white font-bold px-7 py-3.5 backdrop-blur-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current text-teal-300" /> Vào thi thử ngay
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-6 pt-4 text-sm text-blue-100">
              <span className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-teal-300 shrink-0" /> 1,240+ học viên đang theo học
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-teal-300 shrink-0" /> 45+ giáo viên TESOL / IELTS 8.0+
              </span>
            </div>
          </div>

          {/* Hero Visual Summary Panel */}
          <div className="hidden lg:block">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-7 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-white/15 pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="h-12 w-12 rounded-xl bg-[#F59E0B] flex items-center justify-center text-slate-900 shadow-md">
                    <Flame className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-xs text-blue-200 uppercase font-semibold tracking-wider">Chuỗi học tập (Streak)</p>
                    <p className="text-xl font-extrabold">21 ngày liên tiếp</p>
                  </div>
                </div>
                <span className="rounded-full bg-teal-500/30 border border-teal-300/40 px-3 py-1 text-xs font-bold text-teal-100">
                  Top 5% Học viên
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-950/35 p-4 border border-white/10">
                  <p className="text-xs text-blue-200">Tiến độ IELTS 6.5+</p>
                  <p className="text-2xl font-bold mt-1">78%</p>
                  <div className="w-full h-2 bg-white/20 rounded-full mt-2.5 overflow-hidden">
                    <div className="h-full bg-[#F59E0B] rounded-full w-[78%]" />
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/35 p-4 border border-white/10">
                  <p className="text-xs text-blue-200">Điểm thi thử gần nhất</p>
                  <p className="text-2xl font-bold mt-1 text-teal-300">7.5 / 9.0</p>
                  <p className="text-xs text-blue-200 mt-1">Listening &amp; Reading</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs text-blue-100">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-amber-300" /> Chấm bài Writing &amp; Speaking 1-1 trên LMS
                </span>
                <button
                  type="button"
                  onClick={() => onOpenLms()}
                  className="font-bold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                >
                  Trải nghiệm →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Courses & Tuition Section */}
      <section id="courses" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-sm font-bold uppercase tracking-wider text-[#0D9488]">Lộ trình đào tạo</span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#1E3A8A] mt-2">
            Khóa học &amp; Học phí minh bạch
          </h2>
          <p className="text-slate-600 mt-3 leading-relaxed">
            Lựa chọn chương trình phù hợp với mục tiêu cá nhân của bạn. Học phí trọn gói, tích hợp đầy đủ tài khoản học tập trực tuyến.
          </p>
        </div>

        {/* Category filter */}
        {categories.length > 2 && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-10">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#1E3A8A] text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-[#1E3A8A] hover:text-[#1E3A8A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {catalogLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((skeleton) => (
              <div key={skeleton} className="bg-white rounded-2xl border border-slate-200 p-6 h-96 animate-pulse">
                <div className="h-24 rounded-xl bg-slate-200 mb-4" />
                <div className="h-6 bg-slate-200 rounded w-1/2 mb-3" />
                <div className="space-y-2">
                  <div className="h-4 bg-slate-100 rounded" />
                  <div className="h-4 bg-slate-100 rounded w-5/6" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredCourses.map((course) => (
              <div
                key={course.id}
                className="group flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition duration-300 overflow-hidden"
              >
                <div className={`bg-gradient-to-r ${course.color} p-5 text-white`}>
                  <span className="inline-block rounded-full bg-white/20 backdrop-blur-sm px-3 py-1 text-xs font-bold mb-3">
                    {course.badge}
                  </span>
                  <h3 className="text-lg font-bold leading-snug">{course.title}</h3>
                  <p className="text-xs text-white/85 mt-1">{course.level}</p>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="mb-4 pb-4 border-b border-slate-100">
                    <p className="text-2xl font-extrabold text-[#1E3A8A]">{course.price}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                      <Clock className="h-3.5 w-3.5 text-[#0D9488]" /> {course.sessions}
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-600 mb-6 flex-1">
                    {course.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-[#0D9488] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => onEnrollCourse(course)}
                      className="w-full rounded-xl bg-[#0D9488] hover:bg-teal-600 text-white font-bold py-2.5 text-sm transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      Đăng ký &amp; Thanh toán <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConsultError(null);
                        setConsultModalCourse(course.title);
                      }}
                      className="w-full rounded-xl border border-slate-200 hover:border-[#1E3A8A] text-slate-700 hover:text-[#1E3A8A] font-semibold py-2 text-xs transition cursor-pointer"
                    >
                      Đăng ký tư vấn miễn phí
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Honor Roll / Vinh danh Học viên */}
      {honors.length > 0 && (
        <section id="honors" className="py-16 bg-gradient-to-b from-slate-50 to-white border-t border-slate-200 w-full">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-[#F59E0B]">
                <Trophy className="h-4 w-4" /> Bảng Vàng Thành Tích
              </span>
              <h2 className="text-3xl font-extrabold text-[#1E3A8A] mt-2">Vinh danh Học viên Xuất sắc</h2>
              <p className="text-slate-600 mt-2 text-sm">
                Chúc mừng các học viên dẫn đầu điểm số thi thử, phát âm AI và chuyên cần tại iEnglish.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {honors.map((h) => {
                const isTop3 = h.rank <= 3;
                const badgeStyle =
                  h.rank === 1
                    ? 'bg-amber-400 text-slate-900'
                    : h.rank === 2
                    ? 'bg-slate-200 text-slate-800'
                    : h.rank === 3
                    ? 'bg-amber-700 text-white'
                    : 'bg-blue-100 text-[#1E3A8A]';
                return (
                  <div
                    key={h.id}
                    className={`rounded-2xl p-5 border transition shadow-sm hover:shadow-md flex items-center gap-4 ${
                      h.rank === 1
                        ? 'bg-gradient-to-br from-amber-50 to-white border-amber-300'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={h.avatarUrl}
                        alt={h.name}
                        className="h-16 w-16 rounded-full object-cover border-2 border-white shadow"
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 h-6 w-6 rounded-full flex items-center justify-center text-xs font-extrabold shadow ${badgeStyle}`}
                      >
                        #{h.rank}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-900 truncate">{h.name}</h3>
                        <span className="text-xs font-extrabold text-[#0D9488] bg-teal-50 px-2 py-0.5 rounded-full shrink-0">
                          {h.score}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#1E3A8A] truncate mt-0.5">{h.className}</p>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{h.achievement}</p>
                      {isTop3 && (
                        <span className="inline-block text-[10px] font-bold text-amber-700 mt-1">
                          ★ TOP {h.rank} XUẤT SẮC
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* News & Study Corner (BBC Learning English Style) */}
      <section id="news" className="py-20 bg-white border-t border-slate-200 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-sm font-bold uppercase tracking-wider text-[#F59E0B]">
                BBC Learning English Style
              </span>
              <h2 className="text-3xl font-extrabold text-[#1E3A8A] mt-2">Tin tức &amp; Góc học tập</h2>
            </div>
            <p className="text-sm text-slate-500 max-w-md">
              Cập nhật bí quyết học từ vựng, phát âm chuẩn IPA và chiến thuật làm bài thi từ đội ngũ học thuật iEnglish.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {articles.map((item) => (
              <article
                key={item.id}
                className="bg-slate-50 rounded-2xl border border-slate-200 p-6 hover:border-[#0D9488] hover:shadow-md transition flex flex-col"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${item.tagColor}`}>
                    {item.category}
                  </span>
                  <span className="text-xs text-slate-400">{item.readTime}</span>
                </div>
                <h3
                  onClick={() => setReadingArticle(item)}
                  className="text-lg font-bold text-slate-900 mb-3 leading-snug hover:text-[#1E3A8A] cursor-pointer"
                >
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 mb-6 flex-1 leading-relaxed">{item.summary}</p>
                <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-xs text-slate-500">
                  <span>{item.date}</span>
                  <button
                    type="button"
                    onClick={() => setReadingArticle(item)}
                    className="font-bold text-[#0D9488] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Đọc tiếp <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="footer" className="bg-slate-900 text-slate-300 py-14 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <IELogo variant="dark" className="h-10 w-10 rounded-xl shadow" />
              <span className="text-xl font-extrabold text-white">iEnglish.edu.vn</span>
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Hệ thống Anh ngữ và nền tảng LMS toàn diện. Đồng hành cùng học viên Việt Nam trên hành trình chinh phục tiếng Anh chuẩn quốc tế.
            </p>
          </div>
          <div className="space-y-3 text-sm">
            <h4 className="font-bold text-white uppercase tracking-wider text-xs">Chương trình đào tạo</h4>
            <ul className="space-y-2 text-slate-400">
              <li>Tiếng Anh Giao Tiếp AI</li>
              <li>Luyện Thi IELTS 6.5+</li>
              <li>Tiếng Anh Doanh Nghiệp</li>
              <li>Tiếng Anh Thiếu Nhi</li>
            </ul>
          </div>
          <div className="space-y-3 text-sm">
            <h4 className="font-bold text-white uppercase tracking-wider text-xs">Liên hệ chính thức</h4>
            <ul className="space-y-2.5 text-slate-400">
              <li className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                <span>11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#0D9488] shrink-0" />
                <a href="tel:0877952666" className="hover:text-white transition">
                  0877 952 666 (Hotline)
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-blue-400 shrink-0" />
                <a href="mailto:tuyensinh@ienglish.edu.vn" className="hover:text-white transition">
                  tuyensinh@ienglish.edu.vn
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 pt-6 border-t border-slate-800 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
          <span>© 2026 iEnglish.edu.vn. Tất cả quyền được bảo lưu.</span>
          <span className="text-slate-400 font-medium">
            Thiết kế &amp; Phát triển thuộc hệ sinh thái NAHA Software Co.,Ltd
          </span>
        </div>
      </footer>

      {/* Consultation Modal */}
      {consultModalCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-ie-fade">
            <button
              type="button"
              aria-label="Đóng hộp thoại tư vấn"
              onClick={() => setConsultModalCourse(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mb-5">
              <span className="text-xs font-bold uppercase text-[#0D9488]">Đăng ký tư vấn lộ trình</span>
              <h3 className="text-xl font-extrabold text-[#1E3A8A] mt-1">{consultModalCourse}</h3>
            </div>
            {consultError && (
              <div role="alert" className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {consultError}
              </div>
            )}
            <form onSubmit={handleConsultSubmit} className="space-y-4">
              <div>
                <label htmlFor="consult-name" className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên *
                </label>
                <input
                  id="consult-name"
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  value={consultForm.name}
                  onChange={(e) => setConsultForm({ ...consultForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0D9488] focus:ring-2 focus:ring-teal-200 outline-none"
                />
              </div>
              <div>
                <label htmlFor="consult-phone" className="block text-xs font-bold text-slate-700 mb-1">
                  Số điện thoại *
                </label>
                <input
                  id="consult-phone"
                  type="tel"
                  required
                  maxLength={20}
                  placeholder="0877xxxxxx"
                  value={consultForm.phone}
                  onChange={(e) => setConsultForm({ ...consultForm, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0D9488] focus:ring-2 focus:ring-teal-200 outline-none"
                />
              </div>
              <div>
                <label htmlFor="consult-email" className="block text-xs font-bold text-slate-700 mb-1">
                  Email (không bắt buộc)
                </label>
                <input
                  id="consult-email"
                  type="email"
                  maxLength={200}
                  placeholder="email@example.com"
                  value={consultForm.email}
                  onChange={(e) => setConsultForm({ ...consultForm, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0D9488] focus:ring-2 focus:ring-teal-200 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={consultSubmitting}
                className="w-full rounded-xl bg-[#1E3A8A] hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-3 text-sm shadow-md transition cursor-pointer"
              >
                {consultSubmitting ? 'Đang gửi thông tin...' : 'Gửi thông tin tư vấn'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Article Reader Modal */}
      {readingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative animate-ie-fade">
            <button
              type="button"
              aria-label="Đóng bài viết"
              onClick={() => setReadingArticle(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3 mb-4">
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${readingArticle.tagColor}`}>
                {readingArticle.category}
              </span>
              <span className="text-xs text-slate-500">{readingArticle.readTime}</span>
              <span className="text-xs text-slate-400">• {readingArticle.date}</span>
            </div>
            <h3 className="text-2xl font-extrabold text-[#1E3A8A] leading-snug mb-4">
              {readingArticle.title}
            </h3>
            <p className="text-sm font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-4 mb-5">
              {readingArticle.summary}
            </p>
            <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {readingArticle.content}
            </div>
            <div className="mt-8 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-[#0D9488]" /> Ban Học thuật iEnglish.edu.vn
              </span>
              <button
                type="button"
                onClick={() => {
                  setReadingArticle(null);
                  setConsultModalCourse('Tư vấn lộ trình cá nhân hóa');
                }}
                className="rounded-xl bg-[#0D9488] hover:bg-teal-600 text-white font-bold px-5 py-2.5 text-sm transition cursor-pointer"
              >
                Nhận tư vấn lộ trình học
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/60 backdrop-blur-sm p-4 pt-20">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 shadow-2xl relative animate-ie-fade">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
              <Search className="h-5 w-5 text-[#1E3A8A] shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Tìm khóa học (IELTS, giao tiếp...), bài viết hoặc học viên vinh danh..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-sm outline-none text-slate-900"
              />
              <button
                type="button"
                aria-label="Đóng tìm kiếm"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 max-h-[60vh] overflow-y-auto space-y-4">
              {(() => {
                const q = searchQuery.trim().toLowerCase();
                const matchedCourses = courses.filter(
                  (c) =>
                    !q ||
                    c.title.toLowerCase().includes(q) ||
                    c.category.toLowerCase().includes(q) ||
                    c.level.toLowerCase().includes(q)
                );
                const matchedArticles = articles.filter(
                  (a) =>
                    !q ||
                    a.title.toLowerCase().includes(q) ||
                    a.summary.toLowerCase().includes(q) ||
                    a.category.toLowerCase().includes(q)
                );
                const matchedHonors = honors.filter(
                  (h) =>
                    !q ||
                    h.name.toLowerCase().includes(q) ||
                    h.className.toLowerCase().includes(q) ||
                    h.achievement.toLowerCase().includes(q)
                );

                if (matchedCourses.length === 0 && matchedArticles.length === 0 && matchedHonors.length === 0) {
                  return (
                    <p className="py-8 text-center text-sm text-slate-400">
                      Không tìm thấy kết quả phù hợp cho “{searchQuery}”.
                    </p>
                  );
                }

                return (
                  <>
                    {matchedCourses.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#0D9488] mb-2">Khóa học</p>
                        <div className="space-y-1.5">
                          {matchedCourses.slice(0, 4).map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                scrollToSection('courses');
                              }}
                              className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-bold text-sm text-slate-900">{c.title}</span>
                              <span className="text-xs font-bold text-[#1E3A8A] shrink-0">{c.price}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {matchedArticles.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#F59E0B] mb-2">
                          Tin tức &amp; Góc học tập
                        </p>
                        <div className="space-y-1.5">
                          {matchedArticles.slice(0, 4).map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                setReadingArticle(a);
                              }}
                              className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 cursor-pointer"
                            >
                              <p className="font-bold text-sm text-slate-900">{a.title}</p>
                              <p className="text-xs text-slate-500 truncate">{a.summary}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {matchedHonors.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#1E3A8A] mb-2">Vinh danh học viên</p>
                        <div className="space-y-1.5">
                          {matchedHonors.slice(0, 3).map((h) => (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                scrollToSection('honors');
                              }}
                              className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-bold text-sm text-slate-900">
                                #{h.rank} {h.name} ({h.className})
                              </span>
                              <span className="text-xs font-bold text-[#0D9488]">{h.score}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
