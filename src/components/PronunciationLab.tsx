import { useCallback, useEffect, useState } from 'react';
import { Award, History, Mic, Sparkles, Volume2 } from 'lucide-react';
import { auth } from '../lib/firebase';
import { scorePronunciation } from '../lib/pronunciationScore';
import type { PronunciationAttempt, PronunciationSentence, PronunciationWordResult } from '../types';

interface PronunciationLabProps {
  showToast: (msg: string, type?: 'success' | 'warning') => void;
  onProgressUpdated?: (streakDays: number, courseProgress: number) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
  length: number;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function PronunciationLab({ showToast, onProgressUpdated }: PronunciationLabProps) {
  const [sentences, setSentences] = useState<PronunciationSentence[]>([]);
  const [attempts, setAttempts] = useState<PronunciationAttempt[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<string>('Tất cả');
  const [activeSentenceId, setActiveSentenceId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [listening, setListening] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<{
    transcript: string;
    accuracy: number;
    score: number;
    words: PronunciationWordResult[];
  } | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  const loadData = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const [sentRes, attRes] = await Promise.all([
        fetch('/api/pronunciation/sentences', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/pronunciation/attempts', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (sentRes.ok) {
        const data = await sentRes.json();
        const list: PronunciationSentence[] = data.sentences || [];
        setSentences(list);
        if (list.length > 0) {
          setActiveSentenceId((prev) => prev || list[0].id);
        }
      }
      if (attRes.ok) {
        const data = await attRes.json();
        setAttempts(data.attempts || []);
      }
    } catch {
      showToast('Không thể tải dữ liệu luyện phát âm.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredSentences =
    selectedLevel === 'Tất cả' ? sentences : sentences.filter((s) => s.level === selectedLevel);
  const activeSentence =
    filteredSentences.find((s) => s.id === activeSentenceId) || filteredSentences[0] || sentences[0] || null;

  const handleSpeakSample = () => {
    if (!activeSentence || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('Trình duyệt không hỗ trợ phát giọng mẫu.', 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activeSentence.text);
    utter.lang = 'en-US';
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  };

  const handlePracticeSpeech = () => {
    if (!activeSentence || listening || saving) return;
    const win = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Vui lòng dùng trình duyệt Chrome hoặc Edge trên máy tính/Android để chấm phát âm AI.', 'warning');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    setListening(true);
    setLastResult(null);

    recognition.onresult = async (event) => {
      setListening(false);
      const firstResult = event.results?.[0];
      if (!firstResult || firstResult.length === 0) {
        showToast('Chưa nghe rõ giọng đọc, bạn thử đọc lại nhé.', 'warning');
        return;
      }

      // Pick the alternative that aligns best with target sentence
      let bestAlt = firstResult[0];
      let bestPreview = scorePronunciation(activeSentence.text, bestAlt.transcript, bestAlt.confidence);
      for (let i = 1; i < firstResult.length; i += 1) {
        const alt = firstResult[i];
        const preview = scorePronunciation(activeSentence.text, alt.transcript, alt.confidence);
        if (preview.score > bestPreview.score) {
          bestAlt = alt;
          bestPreview = preview;
        }
      }

      setLastResult({
        transcript: bestAlt.transcript,
        accuracy: bestPreview.accuracy,
        score: bestPreview.score,
        words: bestPreview.words,
      });

      const user = auth.currentUser;
      if (!user) return;
      setSaving(true);
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/pronunciation/attempts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sentenceId: activeSentence.id,
            transcript: bestAlt.transcript,
            confidence: bestAlt.confidence,
          }),
        });
        const data = await res.json();
        if (res.ok && data.attempt) {
          setLastResult({
            transcript: data.attempt.transcript,
            accuracy: data.attempt.accuracy,
            score: data.attempt.score,
            words: data.words || bestPreview.words,
          });
          setAttempts((prev) => [data.attempt, ...prev].slice(0, 20));
          if (typeof data.streakDays === 'number' && typeof data.courseProgress === 'number') {
            onProgressUpdated?.(data.streakDays, data.courseProgress);
          }
          showToast(`Điểm phát âm AI: ${data.attempt.score}/100!`);
        }
      } catch {
        showToast('Đã chấm điểm nhưng chưa lưu được lịch sử.', 'warning');
      } finally {
        setSaving(false);
      }
    };

    recognition.onerror = (ev) => {
      setListening(false);
      if (ev.error === 'not-allowed') {
        showToast('Vui lòng cấp quyền micro để sử dụng AI chấm phát âm.', 'warning');
      } else {
        showToast('Chưa nhận diện được giọng nói. Vui lòng nói rõ hơn và thử lại.', 'warning');
      }
    };

    recognition.onend = () => {
      setListening(false);
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
      showToast('Không thể khởi động micro lúc này.', 'warning');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Đang tải phòng luyện phát âm AI...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-ie-fade">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-[#0D9488]" /> Luyện phát âm AI
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Nghe giọng mẫu chuẩn bản ngữ, đọc lại và nhận điểm từng từ ngay lập tức.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['Tất cả', 'Cơ bản', 'Trung cấp', 'Nâng cao'].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                selectedLevel === lvl
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-[#1E3A8A]'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {!speechSupported && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
          Trình duyệt hiện tại chưa hỗ trợ chấm phát âm trực tiếp. Vui lòng mở bằng <strong>Google Chrome</strong> hoặc{' '}
          <strong>Microsoft Edge</strong> trên máy tính / Android để sử dụng đầy đủ tính năng này.
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: Sentence List */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2 max-h-[520px] overflow-y-auto">
          <h2 className="text-xs font-bold uppercase text-slate-500 px-2 pb-1">Chọn câu luyện tập</h2>
          {filteredSentences.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveSentenceId(s.id);
                setLastResult(null);
              }}
              className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                activeSentence?.id === s.id
                  ? 'bg-blue-50 border-[#1E3A8A]'
                  : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
              }`}
            >
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 mb-1">
                {s.level}
              </span>
              <p className="text-sm font-semibold text-slate-900 leading-snug">{s.text}</p>
            </button>
          ))}
        </div>

        {/* Right: Practice Card + History */}
        <div className="lg:col-span-2 space-y-6">
          {activeSentence && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-blue-100 text-[#1E3A8A] text-xs font-bold">
                  Cấp độ: {activeSentence.level}
                </span>
                <span className="text-xs text-slate-400">Giọng chuẩn Anh - Mỹ</span>
              </div>

              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-2">
                <p className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-relaxed">
                  {lastResult
                    ? lastResult.words.map((w, idx) => (
                        <span
                          key={idx}
                          className={`inline-block mr-2 px-1.5 py-0.5 rounded-lg ${
                            w.correct ? 'bg-teal-100 text-teal-800' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {w.word}
                        </span>
                      ))
                    : activeSentence.text}
                </p>
                <p className="text-sm text-slate-600">{activeSentence.meaning}</p>
                <p className="text-xs text-[#0D9488] font-medium pt-1">Mẹo phát âm: {activeSentence.tip}</p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSpeakSample}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold px-4 py-2.5 text-sm transition cursor-pointer"
                >
                  <Volume2 className="h-4 w-4 text-[#1E3A8A]" /> Nghe mẫu
                </button>
                <button
                  type="button"
                  disabled={listening || saving}
                  onClick={handlePracticeSpeech}
                  className={`inline-flex items-center gap-2 rounded-xl font-bold px-5 py-2.5 text-sm text-white transition cursor-pointer ${
                    listening
                      ? 'bg-red-600 animate-pulse'
                      : 'bg-[#0D9488] hover:bg-teal-600 disabled:opacity-60'
                  }`}
                >
                  <Mic className="h-4 w-4" />
                  {listening ? 'Đang nghe giọng bạn...' : saving ? 'Đang chấm điểm...' : 'Đọc & Chấm điểm AI'}
                </button>
              </div>

              {lastResult && (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <Award className="h-5 w-5 text-[#F59E0B]" />
                      Kết quả chấm phát âm
                    </span>
                    <span className="text-2xl font-extrabold text-[#1E3A8A]">{lastResult.score} / 100</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Độ chính xác từng từ: <strong>{lastResult.accuracy}%</strong> • AI nghe được:{' '}
                    <span className="italic">“{lastResult.transcript}”</span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Recent Attempts */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
              <History className="h-4 w-4 text-[#1E3A8A]" /> Lịch sử luyện phát âm gần đây
            </h3>
            {attempts.length === 0 ? (
              <p className="text-sm text-slate-400">Bạn chưa có lượt luyện nào. Hãy bấm “Đọc &amp; Chấm điểm AI”!</p>
            ) : (
              <div className="space-y-2.5">
                {attempts.slice(0, 6).map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-800 truncate">{a.sentence}</p>
                      <p className="text-xs text-slate-500 truncate">Bạn đọc: “{a.transcript}”</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-blue-100 text-[#1E3A8A] text-xs font-extrabold shrink-0">
                      {a.score}/100 ({a.accuracy}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
