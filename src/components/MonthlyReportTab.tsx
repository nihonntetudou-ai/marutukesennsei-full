import React from 'react';
import { Award, Printer, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DailyPrint, StudySettings, Subject, WrongProblemRecord } from '../types';

interface MonthlyReportTabProps {
  prints: DailyPrint[];
  wrongBank: WrongProblemRecord[];
  settings: StudySettings;
}

const ALL_SUBJECTS: Subject[] = ['国語', '算数・数学', '英語', '理科', '社会'];

export const MonthlyReportTab: React.FC<MonthlyReportTabProps> = ({
  prints,
  wrongBank,
  settings,
}) => {
  const gradedPrints = prints.filter((p) => p.status === '採点済み');
  let total = 0;
  let circle = 0;
  let triangle = 0;
  let cross = 0;
  let handwritingIssues = 0;

  const subjectStats: Record<Subject, { total: number; circle: number; triangle: number; cross: number }> = {
    国語: { total: 0, circle: 0, triangle: 0, cross: 0 },
    '算数・数学': { total: 0, circle: 0, triangle: 0, cross: 0 },
    英語: { total: 0, circle: 0, triangle: 0, cross: 0 },
    理科: { total: 0, circle: 0, triangle: 0, cross: 0 },
    社会: { total: 0, circle: 0, triangle: 0, cross: 0 },
  };

  for (const pr of gradedPrints) {
    for (const r of pr.gradingResults || []) {
      const prob = pr.problems.find((p) => p.id === r.problemId);
      total++;
      if (r.mark === '○') circle++;
      else if (r.mark === '△') triangle++;
      else cross++;
      if (r.isHandwritingIssue) handwritingIssues++;

      if (prob && subjectStats[prob.subject]) {
        subjectStats[prob.subject].total++;
        if (r.mark === '○') subjectStats[prob.subject].circle++;
        else if (r.mark === '△') subjectStats[prob.subject].triangle++;
        else subjectStats[prob.subject].cross++;
      }
    }
  }

  const accuracy = total > 0 ? Math.round(((circle + triangle * 0.5) / total) * 100) : 0;
  const resolvedCount = wrongBank.filter((w) => w.resolved).length;
  const currentMonth = new Date().toLocaleDateString('ja-JP', { year: 'numeric', month: 'long' });

  const akitaRank =
    total === 0
      ? 'データ集計中（プリントを採点すると判定されます）'
      : accuracy >= 85
      ? 'A判定相当（秋田県高校入試・上位校の基礎力十分！）'
      : accuracy >= 70
      ? 'B判定相当（標準力を着実に定着中。記述と△をなくそう）'
      : 'C判定相当（基礎の反復中。まちがい直しプリントで伸びしろ大！）';

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-stone-900 font-maru">
            月1回・成績表（月次レポートカード）
          </h2>
          <p className="text-sm text-stone-500 mt-0.5">
            今月の正答率、5教科バランス、文字のていねいさ（△率）、秋田県模試基準の到達度をまとめています。
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-800 text-white font-semibold text-sm hover:bg-stone-900 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          成績表を印刷する
        </button>
      </div>

      {/* 成績表本体 */}
      <div className="print-sheet bg-white rounded-2xl border-2 border-stone-300 p-6 md:p-10 shadow-sm space-y-8">
        {/* タイトル */}
        <div className="border-b-2 border-stone-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-rose-600 tracking-wider">
              丸つけ先生 月次学習レポート
            </div>
            <h3 className="text-2xl font-bold text-stone-900 font-maru mt-1">
              {currentMonth} 成績表
            </h3>
          </div>
          <div className="text-sm space-y-0.5 text-right">
            <div>
              氏名：<span className="font-bold text-stone-900 text-base">{settings.studentName}</span>
            </div>
            <div className="text-stone-600">
              コース：{settings.grade}（{settings.difficulty}）／ 秋田県高校入試対策
            </div>
          </div>
        </div>

        {/* サマリーカード */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4">
            <div className="text-xs font-semibold text-rose-700">総合到達度</div>
            <div className="text-3xl font-extrabold text-rose-900 mt-1">
              {accuracy}
              <span className="text-base font-bold ml-0.5">%</span>
            </div>
            <div className="text-[11px] text-rose-700 mt-1">採点済み {gradedPrints.length}日分</div>
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
            <div className="text-xs font-semibold text-emerald-700">○（よくできた）</div>
            <div className="text-3xl font-extrabold text-emerald-900 mt-1">{circle}問</div>
            <div className="text-[11px] text-emerald-700 mt-1">全 {total}問中</div>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
            <div className="text-xs font-semibold text-amber-800">△（文字・もう一歩）</div>
            <div className="text-3xl font-extrabold text-amber-900 mt-1">{triangle}問</div>
            <div className="text-[11px] text-amber-800 mt-1">
              うち文字の読みにくさ {handwritingIssues}件
            </div>
          </div>

          <div className="rounded-xl bg-stone-100 border border-stone-200 p-4">
            <div className="text-xs font-semibold text-stone-700">まちがい直しクリア</div>
            <div className="text-3xl font-extrabold text-stone-900 mt-1">
              {resolvedCount}
              <span className="text-sm font-medium text-stone-500"> / {wrongBank.length}問</span>
            </div>
            <div className="text-[11px] text-stone-600 mt-1">週1復習の成果</div>
          </div>
        </div>

        {/* 教科別成績バー */}
        <div className="space-y-3">
          <h4 className="font-bold text-stone-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-rose-600" />
            教科別 正答率・取り組み状況
          </h4>
          <div className="space-y-3">
            {ALL_SUBJECTS.map((subj) => {
              const s = subjectStats[subj];
              const pct = s.total > 0 ? Math.round(((s.circle + s.triangle * 0.5) / s.total) * 100) : 0;
              return (
                <div key={subj} className="border border-stone-200 rounded-xl p-3.5">
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-bold text-stone-800">{subj}</span>
                    <span className="text-xs text-stone-600">
                      {s.total > 0
                        ? `○:${s.circle} / △:${s.triangle} / ×:${s.cross}（到達度 ${pct}%）`
                        : 'まだ採点データがありません'}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-rose-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 秋田県模試換算 & 先生総評 */}
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-stone-200 p-5 bg-stone-50/70 space-y-2">
            <div className="font-bold text-stone-900 flex items-center gap-2 text-sm">
              <Award className="w-4 h-4 text-amber-600" />
              秋田県高校入試・模試 基礎到達度
            </div>
            <p className="text-sm font-semibold text-stone-800">{akitaRank}</p>
            <p className="text-xs text-stone-600 leading-relaxed">
              {['小4', '小5', '小6'].includes(settings.grade)
                ? '小学生の今は、計算・漢字・基礎英語・理由を1文で書く力を固める時期です。到達度80%以上が続いたら中学1年の問題へステップアップしましょう！'
                : '中学生は5教科の「思考力・資料読み取り・記述」が本番で問われます。まちがい直しプリントを毎週ゼロに近づけるのが合格の近道です。'}
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 p-5 bg-stone-50/70 space-y-2">
            <div className="font-bold text-stone-900 flex items-center gap-2 text-sm">
              {handwritingIssues > 0 ? (
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
              丸つけ先生からの今月の総評
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">
              {total === 0
                ? 'まずは今週のプリントを1枚印刷して解いてみましょう！写真を撮って採点すると、ここに詳しい成績とアドバイスが表示されます。'
                : handwritingIssues > 0
                ? `今月は「文字の読みにくさ」による△が${handwritingIssues}件ありました。答えが合っていても読み取れないと入試では減点対象になります。来月は「とめ・はね・数字の丁寧さ」を意識すると一気に点数が伸びます！`
                : `毎日コツコツ取り組めていて素晴らしいです！文字も丁寧に書けています。この調子で「学校のノート共有」も活用しながら来月もステップアップしましょう。`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
