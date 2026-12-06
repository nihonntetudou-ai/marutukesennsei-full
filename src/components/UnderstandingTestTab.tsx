import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Sparkles,
  XCircle,
  AlertCircle,
  Brain,
  RefreshCw,
} from 'lucide-react';
import { AppState, ProblemItem } from '../types';
import {
  ConfidenceLevel,
  createUnderstandingTest,
  gradeUnderstandingTest,
  StepTestResultItem,
} from '../api';
import { HanamaruStamp, RedPenMark } from './RedPenMark';

interface UnderstandingTestTabProps {
  grade: string;
  difficulty: string;
  maxQuestions?: number;
  onSyncedResult: (payload: {
    wrongBank: AppState['wrongBank'];
    schoolNotes: AppState['schoolNotes'];
    lastAdvice?: AppState['lastAdvice'];
  }) => void;
  onNotify: (msg: string) => void;
}

const SUBJECT_OPTIONS = ['全教科', '算数・数学', '国語', '英語', '理科', '社会'];

export const UnderstandingTestTab: React.FC<UnderstandingTestTabProps> = ({
  grade,
  difficulty,
  maxQuestions = 5,
  onSyncedResult,
  onNotify,
}) => {
  const [subject, setSubject] = useState('算数・数学');
  const [count, setCount] = useState(Math.min(5, maxQuestions));
  const [problems, setProblems] = useState<ProblemItem[]>([]);
  const [stepsMap, setStepsMap] = useState<Record<string, string>>({});
  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});
  const [confidenceMap, setConfidenceMap] = useState<Record<string, ConfidenceLevel>>({});
  const [results, setResults] = useState<StepTestResultItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [grading, setGrading] = useState(false);

  const handleCreateTest = async () => {
    setLoading(true);
    setResults(null);
    try {
      const res = await createUnderstandingTest({ subject, count });
      setProblems(res.problems);
      setStepsMap({});
      setAnswersMap({});
      const initConf: Record<string, ConfidenceLevel> = {};
      res.problems.forEach((p) => {
        initConf[p.id] = 'unsure';
      });
      setConfidenceMap(initConf);
      onNotify(`理解度チェックテスト（${res.problems.length}問）を作成しました！`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'テスト作成エラー');
    } finally {
      setLoading(false);
    }
  };

  const handleGrade = async () => {
    if (problems.length === 0) return;
    setGrading(true);
    try {
      const items = problems.map((problem) => ({
        problem,
        steps: stepsMap[problem.id] || '',
        studentAnswer: answersMap[problem.id] || '',
        confidence: confidenceMap[problem.id] || 'unsure',
      }));
      const res = await gradeUnderstandingTest(items);
      setResults(res.results);
      onSyncedResult({
        wrongBank: res.wrongBank,
        schoolNotes: res.schoolNotes,
        lastAdvice: res.lastAdvice,
      });
      onNotify('途中式チェック＆採点完了！まちがい集と勉強法・ノートに保存しました。');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '採点エラー');
    } finally {
      setGrading(false);
    }
  };

  const okCount = results ? results.filter((r) => r.mark === '○').length : 0;
  const accuracy = results && results.length > 0 ? Math.round((okCount / results.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* ヘッダー設定カード */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E63946] mb-1">
              <Brain className="w-4 h-4" />
              「自分は本当にわかってる？」途中式ステップ診断テスト
            </div>
            <h2 className="text-xl font-bold text-stone-900 font-maru">
              理解度チェックテスト（{grade}・{difficulty}）
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              「わかってる／不安」を自己チェックし、途中式を1行ずつ書いて採点すると、<strong>どの行の式が間違っているか</strong>を赤ペンで指摘します。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap gap-1.5">
            {SUBJECT_OPTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubject(s)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  subject === s
                    ? 'bg-[#E63946] text-white border-[#E63946]'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[3, 5, 10, 15, 20].map((n) => {
              const locked = n > maxQuestions;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={locked}
                  onClick={() => setCount(n)}
                  title={locked ? `現在のプラン上限は${maxQuestions}問です` : `${n}問で出題`}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    locked
                      ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed'
                      : count === n
                      ? 'bg-stone-900 text-white border-stone-900 cursor-pointer'
                      : 'bg-white text-stone-700 border-stone-200 cursor-pointer'
                  }`}
                >
                  {n}問{locked ? '🔒' : ''}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleCreateTest}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E63946] text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-50 shadow-sm cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {problems.length > 0 ? '新しいテストを作り直す' : '理解度チェックテストを作成'}
          </button>
        </div>
      </div>

      {/* 採点サマリー */}
      {results && (
        <div className="bg-rose-50/80 border border-rose-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#E63946]">理解度テスト採点結果</div>
            <div className="text-2xl font-extrabold text-stone-900">
              {okCount} / {results.length} 問正解（正答率 {accuracy}%）
            </div>
            <p className="text-xs text-stone-600">
              間違えた式・問題は「まちがい集」と「勉強法・ノート」に自動保存されました！
            </p>
          </div>
          {accuracy >= 80 && <HanamaruStamp size={84} />}
        </div>
      )}

      {/* 問題カード一覧 */}
      {problems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-3">
          <ClipboardCheck className="w-10 h-10 text-[#E63946] mx-auto" />
          <h3 className="font-bold text-stone-900">まずは理解度テストを作成してみましょう</h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
            まちがい集の弱点問題も自動で出題されます。途中式を1行ずつ書くと「2行目の移項の符号ミス」「計算間違い」を自動で発見します！
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {problems.map((prob, idx) => {
            const conf = confidenceMap[prob.id] || 'unsure';
            const res = results?.find((r) => r.problemId === prob.id);
            return (
              <div
                key={prob.id}
                className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-900 text-white text-xs font-extrabold">
                        問{idx + 1}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                        {prob.subject}
                      </span>
                      <span className="text-xs font-bold text-stone-700">{prob.unit}</span>
                    </div>
                    <p className="text-sm sm:text-base font-medium text-stone-900 whitespace-pre-wrap pt-1">
                      {prob.question}
                    </p>
                  </div>
                  {res && <RedPenMark mark={res.mark} size={44} />}
                </div>

                {/* 自分はわかってるか自己チェック */}
                <div className="flex flex-wrap items-center gap-2 bg-stone-50 rounded-xl p-2.5 border border-stone-200">
                  <span className="text-xs font-bold text-stone-600 mr-1">自分はわかってる？：</span>
                  {(
                    [
                      ['confident', 'わかってる！'],
                      ['unsure', 'ちょっと不安'],
                      ['unknown', 'わからない'],
                    ] as [ConfidenceLevel, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setConfidenceMap((prev) => ({ ...prev, [prob.id]: val }))}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        conf === val
                          ? val === 'confident'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : val === 'unsure'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-stone-600 border-stone-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* 途中式 & 答え入力 */}
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      途中式（1行に1つずつ書くと行ごとに間違いを判定！）
                    </label>
                    <textarea
                      rows={3}
                      value={stepsMap[prob.id] || ''}
                      onChange={(e) => setStepsMap((prev) => ({ ...prev, [prob.id]: e.target.value }))}
                      placeholder={'例：\n3x - 5 = 7\n3x = 7 + 5\n3x = 12'}
                      className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3 py-2 text-sm font-mono focus:bg-white focus:outline-none focus:border-[#E63946]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      最終の答え（単位も書こう）
                    </label>
                    <input
                      type="text"
                      value={answersMap[prob.id] || ''}
                      onChange={(e) => setAnswersMap((prev) => ({ ...prev, [prob.id]: e.target.value }))}
                      placeholder="例：x = 4 / 1200円 など"
                      className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3 py-2.5 text-sm font-bold focus:bg-white focus:outline-none focus:border-[#E63946]"
                    />
                    {prob.hint && (
                      <p className="text-[11px] text-stone-500 mt-1.5">ヒント：{prob.hint}</p>
                    )}
                  </div>
                </div>

                {/* 途中式ステップ診断結果 */}
                {res && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#E63946] text-white">
                        {res.understandingDiagnosis}
                      </span>
                      {res.mistakeTag && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          {res.mistakeTag}
                        </span>
                      )}
                    </div>

                    <div className="font-handwriting text-base font-bold text-[#E63946]">
                      ✎ {res.redPenTip}
                    </div>
                    <p className="text-xs text-stone-700">{res.reason}</p>

                    {res.stepsAnalyzed && res.stepsAnalyzed.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-bold text-stone-600">
                          途中式 1行ごとのチェック結果：
                        </div>
                        {res.stepsAnalyzed.map((st) => (
                          <div
                            key={`${prob.id}-line-${st.lineNumber}`}
                            className={`flex items-start gap-2 text-xs p-2 rounded-lg border ${
                              st.ok
                                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                                : 'bg-white border-rose-300 text-[#E63946] font-bold'
                            }`}
                          >
                            {st.ok ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                            ) : (
                              <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E63946]" />
                            )}
                            <div>
                              <span className="font-mono">
                                {st.lineNumber}行目: {st.line}
                              </span>
                              <div className="text-[11px] mt-0.5">{st.comment}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="text-xs font-bold text-stone-800 pt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-[#E63946]" />
                      正解：{prob.answer}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            disabled={grading}
            onClick={handleGrade}
            className="w-full py-3.5 rounded-2xl bg-[#E63946] text-white font-extrabold text-base hover:bg-rose-700 disabled:opacity-50 shadow-md cursor-pointer flex items-center justify-center gap-2"
          >
            <Sparkles className="w-5 h-5" />
            {grading ? '途中式を1行ずつ赤ペン診断中...' : '途中式と答えを赤ペン判定する'}
          </button>
        </div>
      )}
    </div>
  );
};
