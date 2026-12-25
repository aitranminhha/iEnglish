import { useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Square, Volume2 } from 'lucide-react';

export interface RecordedAudioPayload {
  base64: string;
  mime: string;
  durationSec: number;
}

interface SpeakingRecorderProps {
  highlighted?: boolean;
  onAudioChange: (payload: RecordedAudioPayload | null) => void;
}

const MAX_SECONDS = 120;

export function SpeakingRecorder({ highlighted = false, onAudioChange }: SpeakingRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);

  const cleanupMedia = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupMedia();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Trình duyệt hiện tại chưa hỗ trợ ghi âm. Vui lòng dùng Chrome hoặc Edge.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });

      chunksRef.current = [];
      secondsRef.current = 0;
      setSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        cleanupMedia();
        setRecording(false);
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const dur = Math.max(1, secondsRef.current);

        if (blob.size > 650000) {
          setErrorMsg('Bản ghi âm hơi lớn. Thầy/bạn vui lòng ghi ngắn gọn hơn (tối đa 2 phút).');
          onAudioChange(null);
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result || '');
          const base64 = result.includes(',') ? result.split(',')[1] : '';
          if (!base64) {
            setErrorMsg('Không thể xử lý tệp ghi âm. Vui lòng thử lại.');
            return;
          }
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          setPreviewUrl(URL.createObjectURL(blob));
          setDurationSec(dur);
          onAudioChange({
            base64,
            mime: finalMime.split(';')[0] || 'audio/webm',
            durationSec: dur,
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);

      timerRef.current = window.setInterval(() => {
        secondsRef.current += 1;
        setSeconds(secondsRef.current);
        if (secondsRef.current >= MAX_SECONDS) {
          recorder.stop();
        }
      }, 1000);
    } catch {
      cleanupMedia();
      setRecording(false);
      setErrorMsg('Không thể truy cập micro. Vui lòng cấp quyền micro trên trình duyệt.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const resetRecording = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setDurationSec(0);
    setSeconds(0);
    setErrorMsg(null);
    onAudioChange(null);
  };

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const r = (s % 60).toString().padStart(2, '0');
    return `${m}:${r}`;
  };

  return (
    <div
      className={`rounded-xl border p-4 space-y-3 ${
        highlighted
          ? 'bg-teal-50/70 border-[#0D9488]/50'
          : 'bg-slate-50 border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Volume2 className="h-4 w-4 text-[#0D9488]" />
            Ghi âm Speaking trực tiếp {highlighted ? '(Khuyên dùng cho bài Nói)' : '(Tùy chọn)'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tối đa 2 phút (02:00). Giáo viên sẽ nghe trực tiếp giọng nói của bạn để chấm điểm.
          </p>
        </div>
        <span className="text-xs font-mono font-bold text-[#1E3A8A] bg-white px-2.5 py-1 rounded-lg border border-slate-200">
          {recording ? `Đang ghi ${formatSec(seconds)} / 02:00` : previewUrl ? `Đã ghi ${formatSec(durationSec)}` : '00:00 / 02:00'}
        </span>
      </div>

      {errorMsg && (
        <p className="text-xs text-red-600 font-medium bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!recording && !previewUrl && (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] hover:bg-teal-600 text-white font-bold px-4 py-2 text-xs transition cursor-pointer"
          >
            <Mic className="h-4 w-4" /> Bắt đầu ghi âm
          </button>
        )}

        {recording && (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2 text-xs transition animate-pulse cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" /> Dừng ghi âm
          </button>
        )}

        {!recording && previewUrl && (
          <>
            <audio controls src={previewUrl} className="h-9 max-w-xs" />
            <button
              type="button"
              onClick={resetRecording}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-3 py-2 text-xs transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Ghi lại
            </button>
          </>
        )}
      </div>
    </div>
  );
}
