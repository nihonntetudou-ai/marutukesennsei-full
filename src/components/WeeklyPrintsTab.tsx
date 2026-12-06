import React, { useState } from 'react';
import {
  Printer,
  Camera,
  Sparkles,
  CheckCircle2,
  Eye,
  EyeOff,
  Calendar,
  Clock,
  FileStack,
  FileText,
} from 'lucide-react';
import { DailyPrint, PaperSize, StudySettings } from '../types';
import { HanamaruStamp } from './RedPenMark';

interface WeeklyPrintsTabProps {
  prints: DailyPrint[];
  settings: StudySettings;
  generating: boolean;
  onGenerateWeek: () => void;
  onMarkPrinted: (printId: string) => void;
  onOpenGrading: (print: DailyPrint) => void;
}

const PAPER_LABELS: Record<PaperSize, string> = {
  A4: 'A4（210×297mm）',
  B5: 'B5（182×257mm）',
  B4: 'B4（257×364mm）',
};

export const WeeklyPrintsTab: React.FC<WeeklyPrintsTabProps> = ({
  prints,
  settings,
  generating,
  onGenerateWeek,
  onMarkPrinted,
  onOpenGrading,
}) => {
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(1);
  const [printAllMode, setPrintAllMode] = useState<boolean>(false);
  const [showAnswers, setShowAnswers] = useState<boolean>(false);

  const selectedPrint = prints.find((p) => p.dayIndex === selectedDayIndex) || prints[0];
  const printsToRender = printAllMode ? prints : selectedPrint ? [selectedPrint] : [];

  const paperSize = settings.paperSize || 'A4';
  const paperClass = `paper-${paperSize.toLowerCase()}`;
  const previewClass = paperSize === 'B4' ? 'preview-b4' : '';

  const applyPaperBodyClass = () => {
    document.body.classList.remove('paper-a4', 'paper-b5', 'paper-b4');
    document.body.classList.add(paperClass);
  };

  const handlePrintSingle = () => {
    setPrintAllMode(false);
    applyPaperBodyClass();
    if (selectedPrint) onMarkPrinted(selectedPrint.id);
    setTimeout(() => window.print(), 120);
  };

  const handlePrintAllWeek = () => {
    setPrintAllMode(true);
    applyPaperBodyClass();
    prints.forEach((p) => onMarkPrinted(p.id));
    setTimeout(() => window.print(), 180);
  };

  const statusBadge = (status: DailyPrint['status']) => {
    if (status === '採点済み') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (status === '印刷済み') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-stone-100 text-stone-700 border-stone-200';
  };

  const totalMinutes = (p: DailyPrint) =>
    p.problems.reduce((s, q) => s + (q.estimatedMinutes || 6), 0);

  const subjectCounts = (p: DailyPrint) => {
    const map: Record<string, number> = {};
    p.problems.forEach((q) => { map[q.subject] = (map[q.subject] || 0) + 1; });
    return Object.entries(map).map(([k, v]) => `${k}${v}問`).join('・');
  };

  return (
    <div className="space-y-6">
      {/* ========== コントロールバー ========== */}
      <div className="no-print bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 mb-1">
              <Sparkles className="w-4 h-4" />
              {settings.targetPrefecture || '秋田県'}高校入試・模試ベース 逆算カリキュラム
            </div>
            <h2 className="text-xl font-bold text-stone-900 font-maru">
              今週の毎日プリント（7日分）
            </h2>
            <p className="text-sm text-stone-500 mt-0.5">
              {settings.grade}・{settings.difficulty} ／ 1日{settings.dailyProblemCount}問（{settings.dailyTargetMinutes}分）
              ／ 用紙：{PAPER_LABELS[paperSize]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onGenerateWeek}
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-sm hover:bg-rose-700 disabled:opacity-50 transition shadow-sm cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? '作成中...' : '新しい1週間分を作成'}
            </button>
            <button
              onClick={handlePrintAllWeek}
              disabled={prints.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-800 text-white font-semibold text-sm hover:bg-stone-900 transition shadow-sm cursor-pointer"
            >
              <FileStack className="w-4 h-4" />
              1週間分まとめて印刷
            </button>
          </div>
        </div>

        {/* 日別タブ */}
        <div className="flex items-center gap-2 overflow-x-auto pt-3 pb-1 border-t border-stone-100">
          {prints.map((p) => {
            const active = !printAllMode && p.dayIndex === selectedDayIndex;
            return (
              <button
                key={p.id}
                onClick={() => { setPrintAllMode(false); setSelectedDayIndex(p.dayIndex); }}
                className={`shrink-0 flex flex-col items-start gap-1 px-3.5 py-2.5 rounded-xl text-left border transition cursor-pointer min-w-[106px] ${
                  active
                    ? 'bg-[#E63946] border-[#E63946] text-white shadow-sm'
                    : 'bg-white border-stone-200 text-stone-800 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center justify-between w-full gap-2 text-xs font-extrabold">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Day {p.dayIndex}
                  </span>
                  <span className="opacity-85">{p.problems.length}問</span>
                </div>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : statusBadge(p.status)
                  }`}
                >
                  {p.status}
                </span>
              </button>
            );
          })}
        </div>

        {/* アクションバー */}
        {selectedPrint && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowAnswers((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                {showAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showAnswers ? '解答を隠す（生徒用）' : '解答・解説を表示'}
              </button>
              <span className="text-xs text-stone-500">
                <FileText className="w-3 h-3 inline mr-0.5" />
                用紙 {PAPER_LABELS[paperSize]}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrintSingle}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-800 text-sm font-semibold hover:bg-stone-50 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-stone-600" />
                この日を印刷
              </button>
              <button
                onClick={() => onOpenGrading(selectedPrint)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                画像で採点
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 採点済みサマリー */}
      {!printAllMode && selectedPrint?.status === '採点済み' && selectedPrint.gradingResults && (
        <div className="no-print bg-rose-50/70 border border-rose-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-[240px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#E63946]" />
                <h3 className="font-bold text-stone-900">丸つけ先生の赤ペン採点結果</h3>
                {selectedPrint.handwritingQuality && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-white border border-rose-200 text-stone-700 font-medium">
                    文字：{selectedPrint.handwritingQuality}
                  </span>
                )}
              </div>
              <button
                onClick={() => onOpenGrading(selectedPrint)}
                className="text-xs font-bold text-[#E63946] underline hover:text-rose-800 cursor-pointer"
              >
                赤ペン添削画面を開く
              </button>
            </div>
            {(selectedPrint.marginComment || selectedPrint.overallComment) && (
              <p className="font-handwriting text-base text-[#E63946] bg-white/90 rounded-xl p-3 border border-rose-100">
                「{selectedPrint.marginComment || selectedPrint.overallComment}」
              </p>
            )}
          </div>
          {selectedPrint.hanamaruEarned && <HanamaruStamp size={84} />}
        </div>
      )}

      {/* ========== 学校プリント風用紙 ========== */}
      <div className="space-y-10">
        {printsToRender.map((printItem, sheetIdx) => {
          const dateObj = new Date(printItem.dateStr + 'T00:00:00');
          const dateLabel = `${dateObj.getFullYear()}年${dateObj.getMonth() + 1}月${dateObj.getDate()}日（${['日','月','火','水','木','金','土'][dateObj.getDay()]}）`;
          const gradedMap = new Map(
            (printItem.gradingResults || []).map((r) => [r.problemId, r])
          );

          return (
            <div
              key={printItem.id}
              className={`school-sheet ${previewClass} ${sheetIdx < printsToRender.length - 1 ? 'print-page-break' : ''}`}
            >
              {/* ===== ヘッダー帯 ===== */}
              <div className="school-sheet-header">
                <div className="subject-badge">
                  {printItem.problems[0]?.subject === '算数・数学' ? '算数' : '総合'}
                </div>
                <div className="title-area">
                  <h2>
                    毎日プリント No.{printItem.dayIndex}
                    <span style={{ fontSize: 13, fontWeight: 500, marginLeft: 10, color: '#555' }}>
                      ― {printItem.grade} {printItem.difficulty} ―
                    </span>
                  </h2>
                  <p>{subjectCounts(printItem)} ／ 目安 {totalMinutes(printItem)}分</p>
                </div>
                <div style={{ textAlign: 'right', fontSize: 12, color: '#555', flexShrink: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{dateLabel}</div>
                  <div>{settings.targetPrefecture || '秋田県'}高校入試対策</div>
                </div>
              </div>

              {/* ===== 名前欄 ===== */}
              <div className="school-name-row">
                <div style={{ flex: '0 0 auto' }}>
                  <span className="cell-label">学年</span>
                  <span className="cell-value" style={{ minWidth: 36, textAlign: 'center' }}>
                    {settings.grade}
                  </span>
                </div>
                <div className="cell-divider" />
                <div style={{ flex: '0 0 auto' }}>
                  <span className="cell-label">組</span>
                  <span className="cell-value" style={{ minWidth: 36, textAlign: 'center' }}>
                    {settings.className || '　'}
                  </span>
                </div>
                <div className="cell-divider" />
                <div style={{ flex: 1 }}>
                  <span className="cell-label">名前</span>
                  <span className="cell-value">
                    {settings.studentName || ''}
                  </span>
                </div>
                <div className="cell-divider" />
                <div style={{ flex: '0 0 auto' }}>
                  <span className="cell-label">時間</span>
                  <span className="cell-value" style={{ minWidth: 48 }}>
                    {'　　'}分
                  </span>
                </div>
                <div className="score-cell">
                  <span>てん</span>
                  <div>　　/ {printItem.problems.length * 10}</div>
                </div>
              </div>

              {/* ===== 問題一覧 ===== */}
              {printItem.problems.map((prob, idx) => {
                const graded = gradedMap.get(prob.id);
                const qNum = idx + 1;
                // 1問あたりの解答欄の高さ（B4は大きめ）
                const answerHeight = paperSize === 'B4' ? 80 : paperSize === 'B5' ? 48 : 60;

                return (
                  <div key={prob.id} className="school-question print-avoid-break">
                    {/* 問番号 */}
                    <div className="q-number">{qNum}</div>

                    {/* 問題本文 */}
                    <div className="q-body">
                      <div className="q-meta">
                        <span className="unit-name">【{prob.subject}】{prob.unit}</span>
                        <span>（{prob.estimatedMinutes}分）</span>
                        {prob.akitaTag && (
                          <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                            ▸ {prob.akitaTag}
                          </span>
                        )}
                        {/* 画面上の採点マーク */}
                        {graded && (
                          <span
                            className="no-print"
                            style={{
                              fontSize: 18,
                              fontWeight: 900,
                              marginLeft: 'auto',
                              color: graded.mark === '○' ? '#059669' : graded.mark === '△' ? '#d97706' : '#dc2626',
                            }}
                          >
                            {graded.mark}
                          </span>
                        )}
                      </div>

                      <div className="q-text">{prob.question}</div>
                    </div>

                    {/* 解答欄 */}
                    <div
                      className="school-answer-box"
                      style={{ minHeight: answerHeight }}
                    >
                      <span className="box-label">こたえ（とちゅうの式も書くこと）</span>
                    </div>

                    {/* ヒント（解答非表示時のみ） */}
                    {prob.hint && !showAnswers && (
                      <div className="school-hint">{prob.hint}</div>
                    )}

                    {/* 解答・解説（表示時） */}
                    {showAnswers && (
                      <div className="school-answer-reveal">
                        <div>
                          <span className="answer-label">【こたえ】</span>
                          {prob.answer}
                        </div>
                        {prob.explanation && (
                          <div className="explanation">
                            <span style={{ fontWeight: 700 }}>解説：</span>
                            {prob.explanation}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* ===== フッター ===== */}
              <div className="school-sheet-footer">
                <span>丸つけ先生 — 秋田県高校入試対策プログラム</span>
                <span>
                  {settings.schoolName ? `${settings.schoolName}　` : ''}
                  {paperSize}用紙
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
