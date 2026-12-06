import React, { useState } from 'react';
import {
  Printer,
  Camera,
  Sparkles,
  Eye,
  EyeOff,
  Calendar,
  FileStack,
  FileText,
  Lightbulb,
  Volume2,
  Flame,
  Wand2,
} from 'lucide-react';
import { DailyPrint, MoodLevel, PaperSize, ProblemItem, StoryTheme, StudySettings } from '../types';
import { HanamaruStamp } from './RedPenMark';

interface WeeklyPrintsTabProps {
  prints: DailyPrint[];
  settings: StudySettings;
  generating: boolean;
  onGenerateWeek: (overrideSettings?: StudySettings) => void;
  onMarkPrinted: (printId: string) => void;
  onOpenGrading: (print: DailyPrint) => void;
}

const PAPER_LABELS: Record<PaperSize, string> = {
  A4: 'A4（210×297mm）',
  B5: 'B5（182×257mm）',
  B4: 'B4（257×364mm）',
};

const MOOD_OPTIONS: { id: MoodLevel; label: string; sub: string }[] = [
  { id: 'low', label: '🔋 低め（3分・基礎3問）', sub: '疲れた日もゼロにしない' },
  { id: 'normal', label: '⚡ ふつう', sub: '設定どおり' },
  { id: 'high', label: '🔥 やる気MAX（応用）', sub: '思考力アップ' },
];

const THEME_OPTIONS: { id: StoryTheme; label: string }[] = [
  { id: 'standard', label: '標準' },
  { id: 'rpg', label: '🗡️ RPG冒険' },
  { id: 'sports', label: '⚽ スポーツ' },
  { id: 'cooking', label: '🍳 料理・スイーツ' },
  { id: 'mystery', label: '🔍 ミステリー' },
];

function speakEnglishProblem(prob: ProblemItem) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const raw = `${prob.question} ${prob.answer}`;
  const engMatches = raw.match(/[A-Za-z][A-Za-z0-9\s,.?!'"-]{2,}/g);
  const textToRead = engMatches && engMatches.length > 0 ? engMatches.join('. ') : prob.answer;
  const utter = new SpeechSynthesisUtterance(textToRead);
  utter.lang = 'en-US';
  utter.rate = 0.88;
  window.speechSynthesis.speak(utter);
}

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
  const [moodLevel, setMoodLevel] = useState<MoodLevel>(settings.moodLevel || 'normal');
  const [storyTheme, setStoryTheme] = useState<StoryTheme>(settings.storyTheme || 'standard');
  const [hintStepMap, setHintStepMap] = useState<Record<string, number>>({});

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

  const handleGenerateWithMoodAndTheme = () => {
    setHintStepMap({});
    onGenerateWeek({
      ...settings,
      moodLevel,
      storyTheme,
    });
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
    p.problems.forEach((q) => {
      map[q.subject] = (map[q.subject] || 0) + 1;
    });
    return Object.entries(map)
      .map(([k, v]) => `${k}${v}問`)
      .join('・');
  };

  const prefLabel = settings.targetPrefecture || '秋田県';

  return (
    <div className="space-y-6">
      {/* ========== コントロールバー ========== */}
      <div className="no-print bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 mb-1">
              <Sparkles className="w-4 h-4" />
              {prefLabel}高校入試・模試ベース 逆算カリキュラム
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
              onClick={handleGenerateWithMoodAndTheme}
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

        {/* 今日のやる気連動 ＆ カスタム世界観文章題セレクター */}
        <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-stone-700 inline-flex items-center gap-1 mr-1">
              <Flame className="w-3.5 h-3.5 text-[#E63946]" />
              今日のやる気：
            </span>
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMoodLevel(m.id)}
                title={m.sub}
                className={`px-2.5 py-1.5 rounded-lg font-bold border transition cursor-pointer ${
                  moodLevel === m.id
                    ? 'bg-[#E63946] text-white border-[#E63946]'
                    : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-stone-700 inline-flex items-center gap-1 mr-1">
              <Wand2 className="w-3.5 h-3.5 text-amber-600" />
              文章題の世界観：
            </span>
            {THEME_OPTIONS.map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => setStoryTheme(th.id)}
                className={`px-2.5 py-1.5 rounded-lg font-bold border transition cursor-pointer ${
                  storyTheme === th.id
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {th.label}
              </button>
            ))}
          </div>
        </div>

        {/* 日別タブ */}
        <div className="flex items-center gap-2 overflow-x-auto pt-2 pb-1 border-t border-stone-100">
          {prints.map((p) => {
            const active = !printAllMode && p.dayIndex === selectedDayIndex;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setPrintAllMode(false);
                  setSelectedDayIndex(p.dayIndex);
                }}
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
                    active ? 'bg-white/20 text-white' : statusBadge(p.status)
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
                {showAnswers ? '一括解答を隠す' : '一括で解答を表示'}
              </button>
              <span className="text-xs text-stone-500">
                <FileText className="w-3 h-3 inline mr-0.5" />
                用紙 {PAPER_LABELS[paperSize]}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrintSingle}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-bold text-stone-800 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                この日のプリントを印刷
              </button>
              <button
                onClick={() => onOpenGrading(selectedPrint)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E63946] hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                写真・手書きで丸つけ採点
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 採点済みサマリーバナー */}
      {selectedPrint && selectedPrint.status === '採点済み' && !printAllMode && (
        <div className="no-print bg-rose-50/80 border border-rose-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-[240px]">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#E63946] text-white text-xs font-bold">
                赤ペン採点済み
              </span>
              {selectedPrint.handwritingQuality && (
                <span className="text-xs text-stone-600 font-semibold">
                  文字：{selectedPrint.handwritingQuality}
                </span>
              )}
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
          const dateLabel = `${dateObj.getFullYear()}年${dateObj.getMonth() + 1}月${dateObj.getDate()}日（${
            ['日', '月', '火', '水', '木', '金', '土'][dateObj.getDay()]
          }）`;
          const gradedMap = new Map((printItem.gradingResults || []).map((r) => [r.problemId, r]));

          return (
            <div
              key={printItem.id}
              className={`school-sheet ${previewClass} ${
                sheetIdx < printsToRender.length - 1 ? 'print-page-break' : ''
              }`}
            >
              {/* ===== ヘッダー帯 ===== */}
              <div className="school-sheet-header">
                <div className="subject-badge">
                  {(() => {
                    const unique = Array.from(new Set(printItem.problems.map((p) => p.subject)));
                    if (unique.length !== 1) return '総合';
                    if (unique[0] === '算数・数学') {
                      return /^中/.test(printItem.grade) ? '数学' : '算数';
                    }
                    return unique[0];
                  })()}
                </div>
                <div className="title-area">
                  <h2>
                    毎日プリント No.{printItem.dayIndex}
                    <span style={{ fontSize: 13, fontWeight: 500, marginLeft: 10, color: '#555' }}>
                      ― {printItem.grade} {printItem.difficulty} ―
                    </span>
                  </h2>
                  <p>
                    {subjectCounts(printItem)} ／ 目安 {totalMinutes(printItem)}分
                  </p>
                </div>
                <div style={{ textAlign: 'right', fontSize: 12, color: '#555', flexShrink: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{dateLabel}</div>
                  <div>{prefLabel}高校入試対策</div>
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
                  <span className="cell-value">{settings.studentName || ''}</span>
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
                const answerHeight = paperSize === 'B4' ? 80 : paperSize === 'B5' ? 48 : 60;
                const step = hintStepMap[prob.id] || 0;
                const secondHint =
                  prob.hint2 ||
                  (prob.explanation
                    ? `${prob.explanation.split('。')[0]}。`
                    : '数字やキーワードに線を引いて1行目を書いてみよう！');

                return (
                  <div key={prob.id} className="school-question print-avoid-break">
                    <div className="q-number">{qNum}</div>

                    <div className="q-body">
                      <div className="q-meta">
                        <span className="unit-name">
                          【{prob.subject}】{prob.unit}
                        </span>
                        <span>（{prob.estimatedMinutes}分）</span>
                        {prob.akitaTag && (
                          <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                            ▸ {prob.akitaTag.replace(/秋田県/g, prefLabel)}
                          </span>
                        )}

                        {/* 英語リスニング・発音読み上げボタン */}
                        {prob.subject === '英語' && (
                          <button
                            type="button"
                            onClick={() => speakEnglishProblem(prob)}
                            className="no-print inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-bold hover:bg-sky-100 cursor-pointer"
                          >
                            <Volume2 className="w-3 h-3" />
                            英語音声を聞く
                          </button>
                        )}

                        {graded && (
                          <span
                            className="no-print"
                            style={{
                              fontSize: 18,
                              fontWeight: 900,
                              marginLeft: 'auto',
                              color:
                                graded.mark === '○'
                                  ? '#059669'
                                  : graded.mark === '△'
                                  ? '#d97706'
                                  : '#dc2626',
                            }}
                          >
                            {graded.mark}
                          </span>
                        )}
                      </div>

                      <div className="q-text">{prob.question}</div>
                    </div>

                    {/* 解答欄 */}
                    <div className="school-answer-box" style={{ minHeight: answerHeight }}>
                      <span className="box-label">こたえ（とちゅうの式も書くこと）</span>
                    </div>

                    {/* 画面専用：答えをすぐ見せない「段階ヒント」ボタン */}
                    {!showAnswers && (
                      <div className="no-print mt-2 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setHintStepMap((prev) => ({
                                ...prev,
                                [prob.id]: ((prev[prob.id] || 0) + 1) % 4,
                              }))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer"
                          >
                            <Lightbulb className="w-3 h-3 text-amber-600" />
                            {step === 0
                              ? 'ヒント1（着眼点）を見る'
                              : step === 1
                              ? 'ヒント2（解き方の糸口）を見る'
                              : step === 2
                              ? 'こたえを確認する'
                              : 'ヒントを閉じる'}
                          </button>
                        </div>

                        {step >= 1 && prob.hint && (
                          <div className="rounded-lg bg-amber-50/70 border border-amber-200 px-3 py-1.5 text-xs text-amber-950">
                            <strong>💡 ヒント1：</strong>
                            {prob.hint}
                          </div>
                        )}
                        {step >= 2 && (
                          <div className="rounded-lg bg-sky-50/70 border border-sky-200 px-3 py-1.5 text-xs text-sky-950">
                            <strong>🧭 ヒント2：</strong>
                            {secondHint}
                          </div>
                        )}
                        {step >= 3 && (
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
                    )}

                    {/* 一括解答表示時（または印刷用解答シート） */}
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
                <span>丸つけ先生 — {prefLabel}高校入試対策プログラム</span>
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
