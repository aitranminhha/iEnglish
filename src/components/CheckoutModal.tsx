import { useState } from 'react';
import { CheckCircle, Copy, PhoneCall, QrCode, X } from 'lucide-react';
import { auth } from '../lib/firebase';
import type { PaymentConfig, TuitionOrder } from '../types';

interface CheckoutModalProps {
  open: boolean;
  order: TuitionOrder | null;
  paymentConfig: PaymentConfig | null;
  onClose: () => void;
  onOrderUpdated: (updated: TuitionOrder) => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function CheckoutModal({
  open,
  order,
  paymentConfig,
  onClose,
  onOrderUpdated,
  showToast,
}: CheckoutModalProps) {
  const [notifying, setNotifying] = useState(false);

  if (!open || !order) return null;

  const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')} đ`;

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Đã sao chép ${label}!`);
    } catch {
      showToast('Không thể sao chép tự động, vui lòng bôi đen để chép.', 'warning');
    }
  };

  const handleNotifyTransferred = async () => {
    const user = auth.currentUser;
    if (!user || notifying) return;
    setNotifying(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/notify`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể gửi xác nhận chuyển khoản.', 'warning');
        return;
      }
      onOrderUpdated(data);
      showToast('Đã ghi nhận! Trung tâm sẽ xác nhận thanh toán trong giờ làm việc.');
      onClose();
    } catch {
      showToast('Lỗi kết nối khi gửi xác nhận.', 'warning');
    } finally {
      setNotifying(false);
    }
  };

  const isConfigured = Boolean(
    paymentConfig?.configured && paymentConfig.bankBin && paymentConfig.accountNo && paymentConfig.accountName
  );

  const qrUrl = isConfigured
    ? `https://img.vietqr.io/image/${paymentConfig!.bankBin}-${paymentConfig!.accountNo}-compact2.png?amount=${order.amount}&addInfo=${encodeURIComponent(order.code)}&accountName=${encodeURIComponent(paymentConfig!.accountName || '')}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-ie-fade my-8">
        <button
          type="button"
          aria-label="Đóng hộp thoại thanh toán"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <span className="text-xs font-bold uppercase text-[#0D9488] flex items-center gap-1.5">
          <QrCode className="h-4 w-4" /> Thanh toán học phí trực tuyến
        </span>
        <h3 className="text-xl font-extrabold text-[#1E3A8A] mt-1">{order.courseTitle}</h3>
        <p className="text-2xl font-extrabold text-[#0D9488] mt-1">{formatVnd(order.amount)}</p>

        {isConfigured ? (
          <div className="mt-4 space-y-4">
            <div className="flex justify-center bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <img
                src={qrUrl}
                alt={`Mã QR chuyển khoản học phí ${order.code}`}
                className="w-56 h-auto rounded-xl shadow-sm bg-white"
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Ngân hàng:</span>
                <span className="font-bold text-slate-900">{paymentConfig!.bankName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Số tài khoản:</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(paymentConfig!.accountNo || '', 'số tài khoản')}
                  className="font-mono font-bold text-[#1E3A8A] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                >
                  {paymentConfig!.accountNo} <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Chủ tài khoản:</span>
                <span className="font-bold text-slate-900">{paymentConfig!.accountName}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
                <span className="text-slate-500">Nội dung CK:</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(order.code, 'nội dung chuyển khoản')}
                  className="font-mono font-extrabold text-[#0D9488] bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200 inline-flex items-center gap-1.5 hover:bg-teal-100 cursor-pointer"
                >
                  {order.code} <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              {paymentConfig!.note && (
                <p className="text-xs text-slate-500 pt-1">{paymentConfig!.note}</p>
              )}
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Vui lòng giữ nguyên mã <strong>{order.code}</strong> trong nội dung chuyển khoản. Trung tâm sẽ xác nhận
              và kích hoạt khóa học trong giờ làm việc. Cần hỗ trợ gấp gọi{' '}
              <a href="tel:0877952666" className="font-bold text-[#1E3A8A] underline">
                0877 952 666
              </a>
              .
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Để sau
              </button>
              {order.status === 'pending' && (
                <button
                  type="button"
                  disabled={notifying}
                  onClick={() => void handleNotifyTransferred()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-teal-600 disabled:opacity-60 text-white font-bold px-5 py-2.5 text-sm transition cursor-pointer"
                >
                  <CheckCircle className="h-4 w-4" />
                  {notifying ? 'Đang gửi...' : 'Tôi đã chuyển khoản'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-3 text-sm text-amber-950">
            <p className="font-bold">Cổng chuyển khoản QR đang được cập nhật.</p>
            <p className="text-xs leading-relaxed">
              Đơn đăng ký mã <strong>{order.code}</strong> của bạn đã được lưu. Vui lòng liên hệ trực tiếp Hotline tư
              vấn tuyển sinh để được hướng dẫn đóng học phí nhanh nhất:
            </p>
            <a
              href="tel:0877952666"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] text-white font-bold px-4 py-2.5 text-sm"
            >
              <PhoneCall className="h-4 w-4 text-[#F59E0B]" /> 0877 952 666
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
