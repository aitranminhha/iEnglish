import { useEffect, useRef } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Underline,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>(value);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastHtmlRef.current && el.innerHTML !== value) {
      el.innerHTML = value || '';
      lastHtmlRef.current = value;
    }
  }, [value]);

  const exec = (command: string, arg?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, arg);
    const html = el.innerHTML;
    lastHtmlRef.current = html;
    onChange(html);
  };

  const handleInput = () => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastHtmlRef.current = html;
    onChange(html);
  };

  const btnCls =
    'p-1.5 rounded-lg text-slate-600 hover:text-[#1E3A8A] hover:bg-blue-50 transition cursor-pointer';

  return (
    <div className="rounded-xl border border-slate-300 overflow-hidden bg-white focus-within:border-[#1E3A8A] focus-within:ring-2 focus-within:ring-blue-100">
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 bg-slate-50 border-b border-slate-200">
        <button type="button" title="In đậm" onClick={() => exec('bold')} className={btnCls}>
          <Bold className="h-4 w-4" />
        </button>
        <button type="button" title="In nghiêng" onClick={() => exec('italic')} className={btnCls}>
          <Italic className="h-4 w-4" />
        </button>
        <button type="button" title="Gạch chân" onClick={() => exec('underline')} className={btnCls}>
          <Underline className="h-4 w-4" />
        </button>
        <div className="h-4 w-px bg-slate-300 mx-1" />
        <button
          type="button"
          title="Tiêu đề mục"
          onClick={() => exec('formatBlock', 'H3')}
          className={btnCls}
        >
          <Heading2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Danh sách gạch đầu dòng"
          onClick={() => exec('insertUnorderedList')}
          className={btnCls}
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Danh sách đánh số"
          onClick={() => exec('insertOrderedList')}
          className={btnCls}
        >
          <ListOrdered className="h-4 w-4" />
        </button>
        <div className="h-4 w-px bg-slate-300 mx-1" />
        <button type="button" title="Căn trái" onClick={() => exec('justifyLeft')} className={btnCls}>
          <AlignLeft className="h-4 w-4" />
        </button>
        <button type="button" title="Căn giữa" onClick={() => exec('justifyCenter')} className={btnCls}>
          <AlignCenter className="h-4 w-4" />
        </button>
        <button type="button" title="Căn phải" onClick={() => exec('justifyRight')} className={btnCls}>
          <AlignRight className="h-4 w-4" />
        </button>
        <div className="h-4 w-px bg-slate-300 mx-1" />
        <button type="button" title="Xóa định dạng" onClick={() => exec('removeFormat')} className={btnCls}>
          <Eraser className="h-4 w-4" />
        </button>
      </div>

      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        data-placeholder={placeholder || 'Soạn nội dung giáo án chi tiết tại đây...'}
        className="min-h-[190px] max-h-[340px] overflow-y-auto px-3.5 py-2.5 text-sm text-slate-800 outline-none prose prose-sm max-w-none empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400"
      />
    </div>
  );
}
