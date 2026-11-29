import React, { useState } from 'react';
import { Printer, CheckCircle2, RotateCcw, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { StudySettings, WrongProblemRecord } from '../types';

interface WrongBookTabProps {
  wrongBank: WrongProblemRecord[];
  settings: StudySettings;
  onResolve: (id: string, resolved: boolean) => void;
}

export const WrongBookTab: React.FC<WrongBookTabProps> = ({
  wrongBank,
  settings,
  onResolve,
}) => {
  const [filter, setFilter] = useState<'unresolved' | 'all'>('unresolved');
  const [showAnswers, setShowAnswers] = useState(false);

  const visibleItems =
    filter === 'unresolved' ? wrongBank.filter((w) => !w.resolved) : wrongBank;

  const unresolvedCount = wrongBank.filter((w) => !w.resolved).length;
  const triangleCount = wrongBank.filter((w) => !w.resolved && w.mark === '△').length;
  const crossCount = wrongBank.filter((w) => !w.resolved && w.mark === '×').length;

  return (
    <div className="space-y-6">
      <div className="no-print bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-stone-900 font-maru">
              週1回・まちがい直し問題集（復習プリント）
            </h2>
            <p className="text-sm text-stone-500 mt-0.5">
              1週間の採点で「×」または「△（文字が汚い・読みにくい）」になった問題を自動で集めています。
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
              onClick={() => window.print()}
              disabled={visibleItems.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-sm hover:bg-rose-700 disabled:opacity-40 transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              まちがい直しプリントを印刷
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
          <div className="flex items-center gap-3 text-xs">
            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
              未解決：{unresolvedCount}問
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
              うち △（文字・曖昧）：{triangleCount}問
            </span>
            <span className="px-3 py-1 rounded-full bg-stone-100 text-stone-700 border border-stone-200 font-semibold">
              うち ×（不正解）：{crossCount}問
            </span>
          </div>

          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setFilter('unresolved')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                filter === 'unresolved' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
              }`}
            >
              まだ解けていない問題
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                filter === 'all' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
              }`}
            >
              すべて表示（クリア済み含む）
            </button>
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="font-bold text-stone-800">
            今週のまちがい・△問題はありません！
          </p>
          <p className="text-sm text-stone-500">
            毎日のプリントを採点すると、まちがえた問題や文字が読みにくかった問題がここに集まります。
          </p>
        </div>
      ) : (
        <div className="print-sheet bg-white rounded-2xl border border-stone-200 p-6 md:p-10 shadow-sm space-y-6">
          <div className="border-b-2 border-stone-800 pb-4 flex items-end justify-between">
            <div>
              <div className="text-xs font-bold text-rose-600">
                丸つけ先生 週1回 弱点克服プリント
              </div>
              <h3 className="text-2xl font-bold text-stone-900 font-maru mt-1">
                今週のまちがい直し問題集
              </h3>
            </div>
            <div className="text-sm text-stone-600">
              なまえ：<span className="font-bold text-stone-900">{settings.studentName}</span>
            </div>
          </div>

          <div className="space-y-5">
            {visibleItems.map((item, idx) => (
              <div
                key={item.id}
                className={`print-avoid-break rounded-xl border p-4 md:p-5 space-y-3 ${
                  item.resolved
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-stone-50/50 border-stone-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-stone-800 text-white text-sm font-bold inline-flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                      {item.problem.subject}
                    </span>
                    <span className="text-xs font-semibold text-stone-700">
                      {item.problem.unit}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-md border ${
                        item.mark === '△'
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : 'bg-rose-50 text-rose-700 border-rose-300'
                      }`}
                    >
                      前回：{item.mark}
                      {item.isHandwritingIssue ? '（文字・読みにくさ）' : ''}
                    </span>
                  </div>

                  <button
                    onClick={() => onResolve(item.id, !item.resolved)}
                    className={`no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      item.resolved
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-stone-700 border-stone-300 hover:bg-emerald-50 hover:border-emerald-300'
                    }`}
                  >
                    {item.resolved ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        クリア済み（戻す）
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        解き直してクリア！
                      </>
                    )}
                  </button>
                </div>

                <div className="text-xs text-amber-800 bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>前回の理由：{item.reason}</span>
                </div>

                <p className="text-stone-900 whitespace-pre-wrap text-[15px] leading-relaxed">
                  {item.problem.question}
                </p>

                <div className="border border-dashed border-stone-300 rounded-lg bg-white min-h-[70px] p-3">
                  <span className="text-[11px] text-stone-400">
                    まちがい直しスペース（こんどはていねいに最後まで書こう）
                  </span>
                </div>

                {showAnswers && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs space-y-1">
                    <div className="font-bold text-rose-800">【こたえ】{item.problem.answer}</div>
                    <div className="text-stone-700">{item.problem.explanation}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
