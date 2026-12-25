import { ArrowRight, ExternalLink, GraduationCap, PenTool, ShieldCheck, X } from 'lucide-react';
import { IELogo } from './IELogo';
import { getStandaloneBrowserUrl, isEmbeddedWebview } from '../lib/firebase';

interface AuthGateModalProps {
  open: boolean;
  signingIn: boolean;
  errorMessage: string | null;
  needsStandaloneBrowser: boolean;
  onClose: () => void;
  onSignInGoogle: () => void;
}

export function AuthGateModal({
  open,
  signingIn,
  errorMessage,
  needsStandaloneBrowser,
  onClose,
  onSignInGoogle,
}: AuthGateModalProps) {
  if (!open) return null;

  const embedded = isEmbeddedWebview();
  const standaloneUrl = getStandaloneBrowserUrl();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-7 sm:p-8 shadow-2xl relative animate-ie-fade">
        <button
          type="button"
          aria-label="Đóng cửa sổ đăng nhập"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <IELogo className="h-14 w-14 rounded-2xl shadow-lg mb-4" />
          <h2 className="text-2xl font-extrabold text-[#1E3A8A]">Đăng nhập Hệ thống LMS iEnglish</h2>
          <p className="text-sm text-slate-500 mt-1.5">
            Sử dụng tài khoản Google để truy cập cổng học tập, làm bài thi trực tuyến, nộp bài và đồng bộ điểm số.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mb-6 text-center">
          <div className="rounded-xl bg-teal-50 border border-teal-100 p-3">
            <GraduationCap className="h-5 w-5 text-[#0D9488] mx-auto mb-1" />
            <p className="text-xs font-bold text-slate-800">Học viên</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Thi thử &amp; bài tập</p>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-100 p-3">
            <PenTool className="h-5 w-5 text-[#F59E0B] mx-auto mb-1" />
            <p className="text-xs font-bold text-slate-800">Giáo viên</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Soạn bài &amp; chấm điểm</p>
          </div>
          <div className="rounded-xl bg-blue-50 border border-blue-100 p-3">
            <ShieldCheck className="h-5 w-5 text-[#1E3A8A] mx-auto mb-1" />
            <p className="text-xs font-bold text-slate-800">Quản trị</p>
            <p className="text-[11px] text-slate-500 mt-0.5">KPI &amp; tuyển sinh</p>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-medium text-amber-900"
          >
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          id="google-signin-btn"
          disabled={signingIn}
          onClick={onSignInGoogle}
          className="w-full rounded-xl bg-[#1E3A8A] hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-3.5 px-5 text-sm shadow-md hover:shadow-lg transition flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <span>{signingIn ? 'Đang xác thực với Google...' : 'Đăng nhập bằng Google'}</span>
          <ArrowRight className="h-4 w-4 text-[#F59E0B]" />
        </button>

        {(embedded || needsStandaloneBrowser) && (
          <div className="mt-4 pt-4 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-500 mb-2">
              Nếu trình duyệt nhúng chặn cửa sổ đăng nhập, hãy mở trực tiếp trong tab mới:
            </p>
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488] hover:underline"
            >
              Open in Browser to Sign In <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
