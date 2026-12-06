import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Printer,
  Download,
  Share2,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  ArrowUpRight,
  BookOpen,
} from 'lucide-react';
import { MonthlyReportData, StudySettings } from '../types';
import { fetchMonthlyReport } from '../api';

interface MonthlyReportTabProps {
  settings: StudySettings;
  onGoToReviewPrint: () => void;
  onNotify: (msg: string) => void;
  refreshKey?: string;
}

const currentMonthStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const shiftMonthStr = (m: string, delta: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const monthHash = (m: string) => m.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);

const buildSamplePreview = (m: string, persona: MonthlyReportData['teacher_persona']): MonthlyReportData => {
  const h = monthHash(m);
  const v = (base: number, k: number) => Math.max(30, Math.min(98, base + ((h * k) % 15) - 7));
  const history = [5, 4, 3, 2, 1, 0].map((i) => {
    const mk = shiftMonthStr(m, -i);
    const hh = monthHash(mk);
    return { month: mk, label: `${Number(mk.slice(5, 7))}月`, accuracy: 62 + (hh % 30), total_questions: 200 + (hh % 160) };
  });
  const acc = history[5].accuracy;
  const diff = Number((acc - history[4].accuracy).toFixed(1));
  return {
    ...SAMPLE_PREVIEW,
    target_month: m,
    teacher_persona: persona,
    summary: {
      ...SAMPLE_PREVIEW.summary,
      study_days: 12 + (h % 15),
      total_questions: history[5].total_questions,
      accuracy_rate: acc,
      diff_from_last_month: diff > 0 ? `+${diff}%` : diff < 0 ? `${diff}%` : '±0.0%',
      hanamaru_count: 8 + (h % 14),
    },
    subject_scores: {
      math: v(76, 3),
      english: v(85, 5),
      japanese: v(82, 7),
      science: v(79, 11),
      social: v(86, 13),
    },
    weekly_trend: SAMPLE_PREVIEW.weekly_trend.map((w, i) => ({ ...w, accuracy: v(w.accuracy, i + 2) })),
    predicted_score: { current: Math.round(acc), potential_without_careless: Math.min(100, Math.round(acc) + 10) },
    monthly_history: history,
  };
};

const PERSONA_NAMES = {
  gentle: '褒めて伸ばす優しい先生',
  cool: '簡潔で論理的なクール先生',
  passionate: '熱血応援タイプの先生',
};

const SAMPLE_PREVIEW: MonthlyReportData = {
  target_month: new Date().toISOString().slice(0, 7),
  teacher_persona: 'gentle',
  summary: {
    study_days: 22,
    total_questions: 340,
    accuracy_rate: 81.5,
    diff_from_last_month: '+6.2%',
    hanamaru_count: 18,
  },
  subject_scores: {
    math: 76,
    english: 85,
    japanese: 82,
    science: 79,
    social: 86,
  },
  mistake_breakdown: {
    calculation_error: 42,
    careless_unit_spelling: 28,
    misreading: 12,
    knowledge_gap: 18,
  },
  predicted_score: {
    current: 78,
    potential_without_careless: 88,
  },
  weak_topics: [
    { subject: '算数・数学', topic: '一次関数の利用', accuracy: 54 },
    { subject: '英語', topic: '現在完了形（継続）', accuracy: 62 },
    { subject: '理科', topic: '化学変化と質量保存', accuracy: 68 },
  ],
  weekly_trend: [
    { label: '第1週', accuracy: 74 },
    { label: '第2週', accuracy: 79 },
    { label: '第3週', accuracy: 83 },
    { label: '第4週', accuracy: 86 },
  ],
  teacher_comment:
    '今月は22日も机に向かえて本当に素晴らしいです！特に英語の伸びが光っています。数学の移項での符号ミスが減れば一気に85点超えが狙えるので、来月は途中式を1行ずつ丁寧に書くことを意識しましょう！',
};

const RadarChart: React.FC<{ scores: MonthlyReportData['subject_scores'] }> = ({ scores }) => {
  const cx = 140;
  const cy = 135;
  const rMax = 88;
  const axes = [
    { label: '数学', val: scores.math },
    { label: '英語', val: scores.english },
    { label: '国語', val: scores.japanese },
    { label: '理科', val: scores.science },
    { label: '社会', val: scores.social },
  ];

  const getPoint = (idx: number, pct: number) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / axes.length;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * rMax;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const dataPoints = axes.map((a, i) => getPoint(i, a.val).join(',')).join(' ');

  return (
    <svg viewBox="0 0 280 265" className="w-full max-w-[280px] mx-auto">
      {[20, 40, 60, 80, 100].map((level) => (
        <polygon
          key={level}
          points={axes.map((_, i) => getPoint(i, level).join(',')).join(' ')}
          fill="none"
          stroke="#e7e5e4"
          strokeWidth="1"
        />
      ))}
      {axes.map((_, i) => {
        const [x, y] = getPoint(i, 100);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#e7e5e4" strokeWidth="1" />;
      })}
      <polygon
        points={dataPoints}
        fill="rgba(230, 57, 70, 0.18)"
        stroke="#E63946"
        strokeWidth="2.5"
        style={{ transition: 'all 0.5s ease' }}
      />
      {axes.map((a, i) => {
        const [px, py] = getPoint(i, a.val);
        const [lx, ly] = getPoint(i, 122);
        return (
          <g key={a.label}>
            <circle cx={px} cy={py} r="4" fill="#E63946" style={{ transition: 'all 0.5s ease' }} />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-stone-700 text-[11px] font-bold"
            >
              {a.label} ({a.val}%)
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const MistakePieChart: React.FC<{ breakdown: MonthlyReportData['mistake_breakdown'] }> = ({
  breakdown,
}) => {
  const items = [
    { label: '計算ミス', pct: breakdown.calculation_error, color: '#E63946' },
    { label: '単位・ケアレス', pct: breakdown.careless_unit_spelling, color: '#F59E0B' },
    { label: '読み落とし', pct: breakdown.misreading, color: '#FB923C' },
    { label: '知識・理解不足', pct: breakdown.knowledge_gap, color: '#57534E' },
  ];
  const total = items.reduce((s, it) => s + it.pct, 0);
  const carelessPct =
    breakdown.calculation_error + breakdown.careless_unit_spelling + breakdown.misreading;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#f5f5f4" strokeWidth="20" />
          {total > 0 &&
            items.map((it) => {
              const seg = (it.pct / total) * circumference;
              const dashArray = `${seg} ${circumference - seg}`;
              const dashOffset = -offset;
              offset += seg;
              return (
                <circle
                  key={it.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={it.color}
                  strokeWidth="20"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dasharray 0.5s ease, stroke-dashoffset 0.5s ease' }}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] text-stone-500 font-semibold">ケアレス率</span>
          <span className="text-lg font-extrabold text-[#E63946]">{carelessPct}%</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 text-xs">
        {items.map((it) => (
          <div key={it.label} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: it.color }} />
              <span className="text-stone-700 font-medium">{it.label}</span>
            </div>
            <span className="font-bold text-stone-900">{it.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const MonthlyReportTab: React.FC<MonthlyReportTabProps> = ({
  settings,
  onGoToReviewPrint,
  onNotify,
  refreshKey,
}) => {
  const [targetMonth, setTargetMonth] = useState(currentMonthStr());
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [isSamplePreview, setIsSamplePreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const reqIdRef = useRef(0);

  const loadReport = async (m: string) => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    try {
      const res = await fetchMonthlyReport(m);
      if (reqId !== reqIdRef.current) return; // 古いリクエストの結果は破棄
      setReport(res.monthly_report);
    } catch (e) {
      console.error(e);
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(targetMonth);
  }, [targetMonth, settings.teacherPersona, refreshKey]);

  const activeReport: MonthlyReportData = isSamplePreview
    ? buildSamplePreview(targetMonth, settings.teacherPersona)
    : report && report.target_month === targetMonth
    ? report
    : report || buildSamplePreview(targetMonth, settings.teacherPersona);
  const isCurrentMonth = targetMonth === currentMonthStr();
  const history = activeReport.monthly_history || [];
  const historyMax = Math.max(100, ...history.map((h) => h.accuracy));

  const handleDownloadImageCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 820;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 背景
    ctx.fillStyle = '#faf8f4';
    ctx.fillRect(0, 0, 960, 820);
    ctx.strokeStyle = '#E63946';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, 920, 780);

    ctx.fillStyle = '#E63946';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(`丸つけ先生 月間成績表（${activeReport.target_month}）`, 52, 76);

    ctx.fillStyle = '#292524';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`生徒：${settings.studentName}（${settings.grade}）`, 52, 118);

    // サマリー箱
    const boxes = [
      { k: '学習日数', v: `${activeReport.summary.study_days}日` },
      { k: '総解答数', v: `${activeReport.summary.total_questions}問` },
      { k: '総合正答率', v: `${activeReport.summary.accuracy_rate}%` },
      { k: '花まる数', v: `${activeReport.summary.hanamaru_count}個` },
    ];
    boxes.forEach((b, i) => {
      const x = 52 + i * 218;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, 150, 200, 100);
      ctx.strokeStyle = '#e7e5e4';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 150, 200, 100);
      ctx.fillStyle = '#78716c';
      ctx.font = '16px sans-serif';
      ctx.fillText(b.k, x + 18, 184);
      ctx.fillStyle = i === 3 ? '#F59E0B' : '#E63946';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(b.v, x + 18, 230);
    });

    // 予想点バー
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(
      `テスト予想点：${activeReport.predicted_score.current}点  →  ケアレスミス0なら ${activeReport.predicted_score.potential_without_careless}点！`,
      52,
      298
    );

    // 左：5教科バランス 棒グラフ
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(52, 320, 420, 220);
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 320, 420, 220);
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('5教科バランス グラフ', 72, 350);

    const subjBars = [
      { label: '算数・数学', val: activeReport.subject_scores.math },
      { label: '英語', val: activeReport.subject_scores.english },
      { label: '国語', val: activeReport.subject_scores.japanese },
      { label: '理科', val: activeReport.subject_scores.science },
      { label: '社会', val: activeReport.subject_scores.social },
    ];
    subjBars.forEach((sb, idx) => {
      const y = 376 + idx * 32;
      ctx.fillStyle = '#44403c';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(sb.label, 72, y + 12);
      ctx.fillStyle = '#f5f5f4';
      ctx.fillRect(160, y, 230, 16);
      ctx.fillStyle = '#E63946';
      ctx.fillRect(160, y, Math.max(6, (230 * Math.min(100, sb.val)) / 100), 16);
      ctx.fillStyle = '#E63946';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`${sb.val}%`, 400, y + 13);
    });

    // 右：失点原因内訳 グラフ
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(492, 320, 416, 220);
    ctx.strokeStyle = '#e7e5e4';
    ctx.strokeRect(492, 320, 416, 220);
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('失点原因の内訳（赤ペン分析）', 512, 350);

    const mistakeBars = [
      { label: '計算ミス', val: activeReport.mistake_breakdown.calculation_error, color: '#E63946' },
      { label: 'ケアレスミス', val: activeReport.mistake_breakdown.careless_unit_spelling, color: '#F59E0B' },
      { label: '知識不足', val: activeReport.mistake_breakdown.knowledge_gap, color: '#3B82F6' },
      { label: '読み落とし', val: activeReport.mistake_breakdown.misreading, color: '#8B5CF6' },
    ];
    mistakeBars.forEach((mb, idx) => {
      const y = 382 + idx * 36;
      ctx.fillStyle = '#44403c';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(mb.label, 512, y + 12);
      ctx.fillStyle = '#f5f5f4';
      ctx.fillRect(620, y, 210, 16);
      ctx.fillStyle = mb.color;
      ctx.fillRect(620, y, Math.max(6, (210 * Math.min(100, mb.val)) / 100), 16);
      ctx.fillStyle = '#292524';
      ctx.fillText(`${mb.val}%`, 840, y + 13);
    });

    // 先生総評
    ctx.fillStyle = '#fff1f2';
    ctx.fillRect(52, 565, 856, 200);
    ctx.strokeStyle = '#fecdd3';
    ctx.strokeRect(52, 565, 856, 200);
    ctx.fillStyle = '#E63946';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`先生からの月間総評（${PERSONA_NAMES[activeReport.teacher_persona]}）`, 72, 602);

    ctx.fillStyle = '#292524';
    ctx.font = '18px sans-serif';
    const text = activeReport.teacher_comment;
    const lineLen = 40;
    for (let i = 0; i < 4; i++) {
      ctx.fillText(text.slice(i * lineLen, (i + 1) * lineLen), 72, 640 + i * 30);
    }

    const link = document.createElement('a');
    link.download = `marutsuke-report-${activeReport.target_month}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify('グラフ付き成績表の画像カードを保存しました！');
  };

  const handleShare = async () => {
    const summaryText = `【丸つけ先生 ${activeReport.target_month} 成績表】\n${settings.studentName}（${settings.grade}）\n・学習日数：${activeReport.summary.study_days}日（${activeReport.summary.total_questions}問）\n・総合正答率：${activeReport.summary.accuracy_rate}%（前月比 ${activeReport.summary.diff_from_last_month}）\n・獲得花まる：${activeReport.summary.hanamaru_count}個\n・予想点：${activeReport.predicted_score.current}点 → ケアレスミス0で ${activeReport.predicted_score.potential_without_careless}点\n先生コメント：${activeReport.teacher_comment}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: '丸つけ先生 月間成績表', text: summaryText });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(summaryText);
    onNotify('成績表の共有テキストをコピーしました！LINE等に貼り付けできます。');
  };

  const handlePrintPdf = () => {
    document.body.classList.add('paper-a4');
    const cleanup = () => {
      document.body.classList.remove('paper-a4');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => window.print(), 100);
  };

  return (
    <div className="space-y-6">
      {/* コントロールバー */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-stone-900 font-maru">
            1ヶ月ごとの自動成績表（Monthly Report）
          </h2>
          <p className="text-sm text-stone-500 mt-0.5">
            対象月を選ぶと、レーダーチャート・ミス分析・予想点シミュレーター・先生総評を自動生成します。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden">
            <button
              onClick={() => setTargetMonth((m) => shiftMonthStr(m, -1))}
              className="px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              ◀ 前の月
            </button>
            <input
              type="month"
              value={targetMonth}
              onChange={(e) => e.target.value && setTargetMonth(e.target.value)}
              className="border-x border-stone-200 px-2 py-2 text-sm font-semibold bg-white"
            />
            <button
              onClick={() => setTargetMonth((m) => shiftMonthStr(m, 1))}
              disabled={isCurrentMonth}
              className="px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              次の月 ▶
            </button>
          </div>
          {!isCurrentMonth && (
            <button
              onClick={() => setTargetMonth(currentMonthStr())}
              className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              今月
            </button>
          )}
          {loading && <span className="text-[11px] text-stone-400">読み込み中…</span>}
          {report && report.summary.total_questions === 0 && (
            <button
              onClick={() => setIsSamplePreview((v) => !v)}
              className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 cursor-pointer"
            >
              {isSamplePreview ? '実データ表示に戻す' : 'サンプル成績表でプレビュー'}
            </button>
          )}
          <button
            onClick={handleDownloadImageCard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            画像カード保存
          </button>
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            LINE等で共有
          </button>
          <button
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-800 text-white font-bold text-xs hover:bg-stone-900 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            A4 PDF印刷
          </button>
        </div>
      </div>

      {/* 成績表本体 */}
      <div className="school-sheet p-6 md:p-8 space-y-7">
        {/* ヘッダー */}
        <div className="border-b-2 border-stone-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[#E63946] tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              丸つけ先生 月間成績レポート
              {isSamplePreview && (
                <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px]">
                  サンプルプレビュー
                </span>
              )}
            </div>
            <h3 className="text-2xl font-bold text-stone-900 font-maru mt-1">
              {activeReport.target_month} 成績表
            </h3>
          </div>
          <div className="text-sm text-right">
            <div>
              氏名：<strong className="text-base">{settings.studentName}</strong>
            </div>
            <div className="text-xs text-stone-500">
              {settings.grade}（{settings.difficulty}）
            </div>
          </div>
        </div>

        {/* 1. 月間サマリー */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
            <div className="text-xs font-semibold text-stone-600">学習日数</div>
            <div className="text-3xl font-extrabold text-stone-900 mt-1">
              {activeReport.summary.study_days}
              <span className="text-sm font-bold ml-1">日</span>
            </div>
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
            <div className="text-xs font-semibold text-stone-600">総解答数</div>
            <div className="text-3xl font-extrabold text-stone-900 mt-1">
              {activeReport.summary.total_questions}
              <span className="text-sm font-bold ml-1">問</span>
            </div>
          </div>

          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4">
            <div className="text-xs font-semibold text-[#E63946]">総合正答率</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-extrabold text-[#E63946]">
                {activeReport.summary.accuracy_rate}%
              </span>
              <span
                className={`inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded bg-white border ${
                  activeReport.summary.diff_from_last_month.startsWith('-')
                    ? 'text-rose-700 border-rose-200'
                    : 'text-emerald-700 border-emerald-200'
                }`}
              >
                {activeReport.summary.diff_from_last_month.startsWith('+') && <ArrowUpRight className="w-3 h-3" />}
                {activeReport.summary.diff_from_last_month}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
            <div className="text-xs font-semibold text-amber-800">獲得した花まる</div>
            <div className="text-3xl font-extrabold text-amber-600 mt-1 flex items-center gap-1.5">
              <Award className="w-7 h-7" />
              {activeReport.summary.hanamaru_count}
              <span className="text-sm font-bold">個</span>
            </div>
          </div>
        </div>

        {/* 2. 教科別レーダーチャート & 推移グラフ */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-stone-200 p-5 bg-white">
            <h4 className="font-bold text-stone-900 text-sm mb-2 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#E63946]" />
              5教科バランス（レーダーチャート）
            </h4>
            <RadarChart scores={activeReport.subject_scores} />
          </div>

          <div className="rounded-2xl border border-stone-200 p-5 bg-white flex flex-col justify-between space-y-4">
            <div>
              <h4 className="font-bold text-stone-900 text-sm mb-3">
                3. ミス傾向分析（実力不足 vs ケアレスミス）
              </h4>
              <MistakePieChart breakdown={activeReport.mistake_breakdown} />
            </div>

            {/* 推移ミニグラフ */}
            <div className="pt-3 border-t border-stone-100">
              <div className="text-xs font-bold text-stone-700 mb-2">正答率の推移（今月の週ごと）</div>
              {(activeReport.weekly_trend || []).length === 0 && (
                <div className="text-[11px] text-stone-400 py-6 text-center">この月の採点データはまだありません</div>
              )}
              <div className="flex gap-2 items-end h-20">
                {(activeReport.weekly_trend || []).map((w, i) => (
                  <div key={`${w.label}-${i}`} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[10px] font-bold text-[#E63946]">{w.accuracy}%</span>
                    <div
                      className="w-full max-w-[36px] rounded-t-md bg-[#E63946]/80"
                      style={{ height: `${Math.max(8, w.accuracy * 0.6)}%`, transition: 'height 0.5s ease' }}
                    />
                    <span className="text-[10px] text-stone-500">{w.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 過去6ヶ月の成績推移（タップで月切替） */}
        {history.length > 0 && (
          <div className="rounded-2xl border border-stone-200 p-5 bg-white">
            <h4 className="font-bold text-stone-900 text-sm mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#E63946]" />
              過去6ヶ月の成績推移
              <span className="no-print text-[10px] font-medium text-stone-400 ml-1">（月をタップすると切り替わります）</span>
            </h4>
            <div className="flex gap-2 items-end h-32">
              {history.map((h) => {
                const active = h.month === targetMonth;
                return (
                  <button
                    key={h.month}
                    onClick={() => setTargetMonth(h.month)}
                    className="flex-1 flex flex-col items-center gap-1 h-full justify-end cursor-pointer group"
                  >
                    <span className={`text-[10px] font-bold ${active ? 'text-[#E63946]' : 'text-stone-500'}`}>
                      {h.total_questions > 0 ? `${Math.round(h.accuracy)}%` : '―'}
                    </span>
                    <div
                      className={`w-full max-w-[40px] rounded-t-md ${
                        active ? 'bg-[#E63946]' : 'bg-stone-300 group-hover:bg-rose-300'
                      }`}
                      style={{
                        height: `${h.total_questions > 0 ? Math.max(6, (h.accuracy / historyMax) * 75) : 3}%`,
                        transition: 'height 0.5s ease, background-color 0.2s',
                      }}
                    />
                    <span className={`text-[10px] ${active ? 'font-bold text-stone-900' : 'text-stone-500'}`}>{h.label}</span>
                    <span className="text-[9px] text-stone-400">{h.total_questions}問</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. 予想得点シミュレーター & 5. ワースト苦手単元 TOP3 */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5 space-y-4">
            <h4 className="font-bold text-amber-950 text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-600" />
              予想得点シミュレーター（100点満点換算）
            </h4>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-bold text-stone-700 mb-1">
                  <span>今の実力でのテスト予想点</span>
                  <span className="text-base text-stone-900">
                    {activeReport.predicted_score.current}点
                  </span>
                </div>
                <div className="w-full h-3 bg-white rounded-full overflow-hidden border border-amber-200">
                  <div
                    className="h-full bg-stone-700 rounded-full"
                    style={{ width: `${activeReport.predicted_score.current}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-[#E63946] mb-1">
                  <span>ケアレスミスをゼロにしたポテンシャル点</span>
                  <span className="text-lg font-extrabold">
                    {activeReport.predicted_score.potential_without_careless}点
                  </span>
                </div>
                <div className="w-full h-3.5 bg-white rounded-full overflow-hidden border border-rose-200">
                  <div
                    className="h-full bg-gradient-to-r from-[#E63946] to-amber-500 rounded-full"
                    style={{ width: `${activeReport.predicted_score.potential_without_careless}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="text-xs text-amber-900">
              途中式や単位・符号の見直しだけで、あと{' '}
              <strong>
                +{Math.max(0, activeReport.predicted_score.potential_without_careless - activeReport.predicted_score.current)}点
              </strong>{' '}
              伸ばせるポテンシャルがあります！
            </p>
          </div>

          {/* 苦手単元TOP3 */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between space-y-3">
            <div>
              <h4 className="font-bold text-stone-900 text-sm flex items-center gap-1.5 mb-3">
                <AlertTriangle className="w-4 h-4 text-[#E63946]" />
                今月のワースト苦手単元 TOP3
              </h4>
              {activeReport.weak_topics.length === 0 ? (
                <p className="text-xs text-stone-500">
                  まだ苦手単元は検出されていません（採点を増やすと自動で表示されます）。
                </p>
              ) : (
                <div className="space-y-2">
                  {activeReport.weak_topics.map((wt, i) => (
                    <div
                      key={`${wt.subject}-${wt.topic}`}
                      className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#E63946] text-white font-bold flex items-center justify-center text-[11px]">
                          {i + 1}
                        </span>
                        <span className="font-bold text-stone-800">[{wt.subject}]</span>
                        <span className="text-stone-700">{wt.topic}</span>
                      </div>
                      <span className="font-extrabold text-[#E63946]">{wt.accuracy}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={onGoToReviewPrint}
              className="no-print w-full py-2.5 rounded-xl bg-[#E63946] text-white font-bold text-xs hover:bg-rose-700 transition cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <BookOpen className="w-4 h-4" />
              苦手単元の復習プリントを作る
            </button>
          </div>
        </div>

        {/* 6. 先生からの月間総評 */}
        <div className="rounded-2xl border-2 border-[#E63946]/40 bg-rose-50/60 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#E63946]">
              先生からの月間総評（{PERSONA_NAMES[activeReport.teacher_persona]}）
            </span>
          </div>
          <p className="font-handwriting text-lg text-stone-900 leading-relaxed">
            {activeReport.teacher_comment}
          </p>
        </div>
      </div>
    </div>
  );
};
