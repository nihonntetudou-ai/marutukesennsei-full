import React, { useState } from 'react';
import { Camera, Upload, Trash2, Sparkles, BookOpen } from 'lucide-react';
import { SchoolNote, Subject } from '../types';

interface SchoolNotesTabProps {
  notes: SchoolNote[];
  onAddNote: (payload: {
    subject: Subject;
    title: string;
    memo: string;
    imageDataUrl?: string;
  }) => Promise<void>;
  onDeleteNote: (id: string) => void;
}

const SUBJECTS: Subject[] = ['国語', '算数・数学', '英語', '理科', '社会'];

export const SchoolNotesTab: React.FC<SchoolNotesTabProps> = ({
  notes,
  onAddNote,
  onDeleteNote,
}) => {
  const [subject, setSubject] = useState<Subject>('算数・数学');
  const [title, setTitle] = useState('');
  const [memo, setMemo] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          setImageDataUrl(canvas.toDataURL('image/jpeg', 0.82));
        } else {
          setImageDataUrl(reader.result as string);
        }
      };
      img.onerror = () => {
        setImageDataUrl(reader.result as string);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !imageDataUrl) return;
    setSubmitting(true);
    try {
      await onAddNote({
        subject,
        title: title.trim() || `${subject}の学校ノート`,
        memo: memo.trim(),
        imageDataUrl,
      });
      setTitle('');
      setMemo('');
      setImageDataUrl(undefined);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-xl font-bold text-stone-900 font-maru flex items-center gap-2">
            <Camera className="w-5 h-5 text-rose-600" />
            学校のノート・プリント共有（今習っているところ）
          </h2>
          <p className="text-sm text-stone-500 mt-0.5">
            学校で今習っているノートやプリントを写真で撮って送ると、AIが単元を読み取り、次回の1週間プリントに反映します。
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-5 pt-2">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">教科</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as Subject)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                単元名・タイトル（例：分数のかけ算、江戸時代の幕府）
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="今日学校で習ったところ"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                メモ・わからなかったところ
              </label>
              <textarea
                rows={3}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="例：約分のやり方があやふや、先生がテストに出ると言っていた など"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-3">
            <label className="border-2 border-dashed border-stone-300 rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer hover:border-rose-400 hover:bg-rose-50/20 transition flex-1 min-h-[160px]">
              <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
              {imageDataUrl ? (
                <img
                  src={imageDataUrl}
                  alt="学校ノート"
                  className="max-h-40 rounded-lg object-contain"
                />
              ) : (
                <div className="space-y-1.5">
                  <Upload className="w-8 h-8 text-stone-400 mx-auto" />
                  <p className="text-sm font-semibold text-stone-700">
                    ノート・プリントの写真をアップロード
                  </p>
                  <p className="text-xs text-stone-400">写真なし（メモだけ）でも登録できます</p>
                </div>
              )}
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-sm hover:bg-rose-700 disabled:opacity-50 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {submitting ? 'AIがノートを読み取り中...' : '学校の新着として共有する'}
            </button>
          </div>
        </form>
      </div>

      {/* 登録済みノート一覧 */}
      <div className="space-y-3">
        <h3 className="font-bold text-stone-800 text-sm">
          共有済みの学校ノート・プリント（{notes.length}件）
        </h3>

        {notes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">
            まだ共有されたノートはありません。上のフォームから今日の授業内容を登録してみましょう！
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {notes.map((n) => (
              <div
                key={n.id}
                className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold mb-1">
                      {n.subject}
                    </span>
                    <h4 className="font-bold text-stone-900 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-stone-400" />
                      {n.title}
                    </h4>
                    <span className="text-[11px] text-stone-400">
                      {new Date(n.createdAt).toLocaleString('ja-JP')}
                    </span>
                  </div>
                  <button
                    onClick={() => onDeleteNote(n.id)}
                    className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                    title="削除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {n.imageDataUrl && (
                  <img
                    src={n.imageDataUrl}
                    alt={n.title}
                    className="w-full max-h-44 object-contain rounded-xl bg-stone-50 border border-stone-100"
                  />
                )}

                {n.memo && (
                  <p className="text-xs text-stone-600 bg-stone-50 rounded-lg p-2.5">{n.memo}</p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {n.extractedTopics.map((t, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200"
                    >
                      #{t}
                    </span>
                  ))}
                </div>

                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                  {n.aiSummary}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
