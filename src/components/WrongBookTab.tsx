import React, { useState } from 'react';
import {
  Printer,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  Eye,
  EyeOff,
  Clock,
  BookOpenCheck,
  MessageCircle,
  Tag,
} from 'lucide-react';
import { ProblemItem, StudySettings, WrongProblemRecord } from '../types';

interface WrongBookTabProps {
  wrongBank: WrongProblemRecord[];
  settings: StudySettings;
  onResolve: (id: string, resolved: boolean) => void;
  onOpenSimilar: (problem: ProblemItem) => void;
  onOpenChat: (ctx: {
    problem: ProblemItem;
    redPenComment?: string;
  }) => void;
}

function getForgettingCurveBadge(item: WrongProblemRecord): {
  label: string;
  isDue: boolean;
  tone: string;
} {
  const baseDateStr = item.createdAt || item.originalDate;
  const baseDate = new Date(baseDateStr);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - baseDate.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays >= 7 && item.reviewedCount < 2) {
    return {
      label: '忘却曲線：7日後リベンジ対象！',
      isDue: true,
      tone: 'bg-rose-100 text-[#E63946] border-rose-300',
    };
  }
  if (diffDays >= 3 && item.reviewedCount < 1) {
    return {
      label: '忘却曲線：3日後リベンジ対象！',
      isDue: true,
      tone: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }
  return {
    label: `${Math.max(0, diffDays)}日前のまちがい（3日後・7日後に出題）`,
    isDue: false,
    tone: 'bg-stone-100 text-stone-600 border-stone-200',
  };
}

export const WrongBookTab: React.FC<WrongBookTabProps> = ({
  wrongBank,
  settings,
  onResolve,
  onOpenSimilar,
  onOpenChat,
}) => {
  const [filter, setFilter] = useState<'unresolved' | 'revenge' | 'all'>('unresolved');
  const [showAnswers, setShowAnswers] = useState(false);

  const dueRevengeItems = wrongBank.filter(
    (w) => !w.resolved && getForgettingCurveBadge(w).isDue
  );

  const visibleItems = wrongBank.filter((w) => {
    if (filter === 'unresolved') return !w.resolved;
    if (filter === 'revenge') return !w.resolved && getForgettingCurveBadge(w).isDue;
    return true;
  });

  const unresolvedCount = wrongBank.filter((w) => !w.resolved).length;
  const triangleCount = wrongBank.filter((w) => !w.resolved && w.mark === '△').length;
  const crossCount = wrongBank.filter((w) => !w.resolved && w.mark === '×').length;

  const handlePrintA4 = () => {
    document.body.classList.remove('paper-b5', 'paper-b4');
    document.body.classList.add('paper-a4');
    setTimeout(() => window.print(), 100);
  };

  return (
    <div className="space-y-6">
      <div className="no-print bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-stone-900 font-maru">
              やりっぱなし防止・まちがい復習ストック
            </h2>
            <p className="text-sm text-stone-500 mt-0.5">
              エビングハウスの忘却曲線（3日後・7日後）でリベンジ通知！間違いだけのA4復習プリントもそのまま印刷できます。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowAnswers((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              {showAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {showAnswers ? '解答を隠す' : '解答を表示'}
            </button>
            <button
              onClick={handlePrintA4}
              disabled={visibleItems.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E63946] text-white font-semibold text-sm hover:bg-rose-700 disabled:opacity-40 transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              間違いだけA4復習プリント出力
            </button>
          </div>
        </div>

        {/* 忘却曲線リベンジバナー */}
        {dueRevengeItems.length > 0 && (
          <div className="bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#E63946]">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                忘却曲線リベンジ通知：3日後・7日後の復習タイミングを迎えた問題が{' '}
                {dueRevengeItems.length}問あります！
              </span>
            </div>
            <button
              onClick={() => setFilter('revenge')}
              className="px-3 py-1 rounded-lg bg-[#E63946] text-white text-xs font-bold hover:bg-rose-700 cursor-pointer shrink-0"
            >
              リベンジ問題だけ表示
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1 rounded-full bg-rose-50 text-[#E63946] border border-rose-200 font-semibold">
              未解決：{unresolvedCount}問
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
              △（惜しい・文字）：{triangleCount}問
            </span>
            <span className="px-3 py-1 rounded-full bg-stone-100 text-stone-700 border border-stone-200 font-semibold">
              ×（不正解）：{crossCount}問
            </span>
          </div>

          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setFilter('unresolved')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                filter === 'unresolved' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
              }`}
            >
              未クリア
            </button>
            <button
              onClick={() => setFilter('revenge')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                filter === 'revenge' ? 'bg-white text-[#E63946] shadow-xs' : 'text-stone-500'
              }`}
            >
              3日/7日リベンジ ({dueRevengeItems.length})
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                filter === 'all' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
              }`}
            >
              すべて
            </button>
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="font-bold text-stone-800">
            表示するまちがい・△問題はありません！
          </p>
          <p className="text-sm text-stone-500">
            プリントを採点すると、△・×の問題がここに自動ストックされ、3日後・7日後に復習できます。
          </p>
        </div>
      ) : (
        <div className="school-sheet p-6 md:p-8 space-y-5">
          <div className="school-sheet-header">
            <div className="subject-badge">復習</div>
            <div className="title-area">
              <h2>A4 まちがい直し・弱点克服プリント</h2>
              <p>△・×になった問題だけの専用復習シート（計 {visibleItems.length}問）</p>
            </div>
            <div style={{ textAlign: 'right', fontSize: 12 }}>
              名前：<strong>{settings.studentName}</strong>
            </div>
          </div>

          <div className="space-y-4">
            {visibleItems.map((item, idx) => {
              const curve = getForgettingCurveBadge(item);
              return (
                <div
                  key={item.id}
                  className={`school-question print-avoid-break ${
                    item.resolved ? 'bg-emerald-50/30' : ''
                  }`}
                >
                  <div className="q-number">{idx + 1}</div>
                  <div className="q-body space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-[#E63946] border border-rose-200 text-xs font-bold">
                          {item.problem.subject}
                        </span>
                        <span className="text-xs font-bold text-stone-800">
                          {item.problem.unit}
                        </span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded border ${
                            item.mark === '△'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-rose-50 text-[#E63946] border-rose-300'
                          }`}
                        >
                          前回：{item.mark}
                        </span>
                        {item.mistakeTag && (
                          <span className="no-print inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-semibold">
                            <Tag className="w-3 h-3" />
                            {item.mistakeTag}
                          </span>
                        )}
                        <span className={`no-print text-[11px] px-2 py-0.5 rounded-full border font-semibold ${curve.tone}`}>
                          {curve.label}
                        </span>
                      </div>

                      <div className="no-print flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => onOpenSimilar(item.problem)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold hover:bg-amber-100 cursor-pointer"
                        >
                          <BookOpenCheck className="w-3.5 h-3.5" />
                          類題を解く
                        </button>
                        <button
                          onClick={() =>
                            onOpenChat({
                              problem: item.problem,
                              redPenComment: item.redPenTip || item.reason,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-[#E63946] border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          先生に質問
                        </button>
                        <button
                          onClick={() => onResolve(item.id, !item.resolved)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            item.resolved
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-emerald-50'
                          }`}
                        >
                          {item.resolved ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              クリア済
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              クリア！
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="no-print text-xs text-[#E63946] font-handwriting bg-rose-50/70 border border-rose-200 rounded-lg px-3 py-1.5 flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>赤ペン指摘：{item.redPenTip || item.reason}</span>
                    </div>

                    <div className="q-text">{item.problem.question}</div>

                    <div className="school-answer-box" style={{ marginLeft: 0 }}>
                      <span className="box-label">リベンジ解答欄（途中式も丁寧に書こう）</span>
                    </div>

                    {showAnswers && (
                      <div className="school-answer-reveal" style={{ marginLeft: 0 }}>
                        <div className="answer-label">【正解】{item.problem.answer}</div>
                        <div className="explanation">{item.problem.explanation}</div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
