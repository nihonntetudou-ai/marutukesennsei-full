import React, { useEffect, useState } from 'react';
import { X, Sparkles, Eye, EyeOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { ProblemItem } from '../types';
import { fetchSimilarProblems } from '../api';

interface SimilarProblemModalProps {
  baseProblem: ProblemItem;
  onClose: () => void;
}

export const SimilarProblemModal: React.FC<SimilarProblemModalProps> = ({
  baseProblem,
  onClose,
}) => {
  const [similars, setSimilars] = useState<ProblemItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    setRevealed({});
    setUserAnswers({});
    try {
      const res = await fetchSimilarProblems(baseProblem);
      setSimilars(res.problems);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [baseProblem.id]);

  return (
    <div className="no-print fixed inset-0 z-[60] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl border border-stone-200">
        <div className="sticky top-0 bg-white border-b border-stone-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <div className="text-xs font-bold text-amber-600 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              その場類題ジェネレーター
            </div>
            <h3 className="font-bold text-lg text-stone-900 font-maru">
              「{baseProblem.unit}」の類題にすぐ挑戦！
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold hover:bg-stone-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              別の類題を作る
            </button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-stone-100 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {loading ? (
            <div className="py-12 text-center text-sm text-stone-500">
              数値や表現を変えた類題を作成中...
            </div>
          ) : (
            similars.map((prob, idx) => (
              <div
                key={prob.id}
                className="rounded-2xl border border-stone-200 bg-stone-50/50 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                    類題 {idx + 1}（{prob.subject}）
                  </span>
                  <span className="text-xs text-stone-400">ヒント：{prob.hint}</span>
                </div>

                <p className="text-stone-900 whitespace-pre-wrap text-[15px] leading-relaxed font-medium">
                  {prob.question}
                </p>

                <textarea
                  rows={2}
                  value={userAnswers[prob.id] || ''}
                  onChange={(e) =>
                    setUserAnswers({ ...userAnswers, [prob.id]: e.target.value })
                  }
                  placeholder="ここに答えや途中式を入力して確認できます..."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />

                <div className="flex items-center justify-between">
                  <button
                    onClick={() =>
                      setRevealed({ ...revealed, [prob.id]: !revealed[prob.id] })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E63946] text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
                  >
                    {revealed[prob.id] ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        答えを閉じる
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        答え合わせをする
                      </>
                    )}
                  </button>
                  {revealed[prob.id] && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      解き直し完了！
                    </span>
                  )}
                </div>

                {revealed[prob.id] && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs space-y-1">
                    <div className="font-bold text-[#E63946]">【正解】{prob.answer}</div>
                    <div className="text-stone-700">{prob.explanation}</div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
