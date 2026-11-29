import React, { useState } from 'react';
import { X, Upload, Camera, Sparkles, AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import { DailyPrint, MarkStatus } from '../types';

interface GradingModalProps {
  print: DailyPrint;
  hasApiKey: boolean;
  onClose: () => void;
  onSubmitGrade: (
    printId: string,
    payload: { imageDataUrl?: string; simulatedQuality?: 'auto' | 'messy' }
  ) => Promise<void>;
  onOverrideMark: (printId: string, problemId: string, mark: MarkStatus) => Promise<void>;
}

export const GradingModal: React.FC<GradingModalProps> = ({
  print,
  hasApiKey,
  onClose,
  onSubmitGrade,
  onOverrideMark,
}) => {
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(print.uploadedImageDataUrl);
  const [simulatedQuality, setSimulatedQuality] = useState<'auto' | 'messy'>('auto');
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunGrade = async () => {
    setLoading(true);
    try {
      await onSubmitGrade(print.id, { imageDataUrl, simulatedQuality });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200">
        {/* ヘッダー */}
        <div className="sticky top-0 bg-white border-b border-stone-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h3 className="text-lg font-bold text-stone-900 font-maru flex items-center gap-2">
              <Camera className="w-5 h-5 text-emerald-600" />
              プリント画像を読み込んで採点：{print.title}
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              印刷して解いたプリントの写真・スキャン画像をアップロードしてください
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* △ルールの案内 */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-bold">丸つけ先生の採点ルール（○ / △ / ×）</p>
              <p className="text-xs mt-1 leading-relaxed">
                正解でも<strong>「文字が汚い」「薄くて読み込めない」「数字や漢字が判別しにくい」</strong>場合は、入試本番での減点を防ぐため<strong>「△（三角）」</strong>として採点し、週1回のまちがい直し問題集に登録されます。
              </p>
            </div>
          </div>

          {/* 画像アップロードエリア */}
          <div className="grid md:grid-cols-2 gap-5">
            <label className="border-2 border-dashed border-stone-300 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition min-h-[220px]">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              {imageDataUrl ? (
                <div className="space-y-2 w-full">
                  <img
                    src={imageDataUrl}
                    alt="解答プリント"
                    className="max-h-52 mx-auto rounded-lg border border-stone-200 object-contain"
                  />
                  <p className="text-xs text-emerald-700 font-semibold">
                    別の画像を選び直す場合はクリック
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload className="w-10 h-10 text-stone-400 mx-auto" />
                  <p className="text-sm font-semibold text-stone-700">
                    ここをクリックしてプリント写真を選択
                  </p>
                  <p className="text-xs text-stone-400">
                    JPG / PNG / スマホ撮影写真に対応
                  </p>
                </div>
              )}
            </label>

            <div className="flex flex-col justify-between bg-stone-50 rounded-2xl p-5 border border-stone-200 space-y-4">
              <div className="space-y-3">
                <h4 className="font-bold text-stone-800 text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-rose-500" />
                  AI自動採点オプション
                </h4>
                {!hasApiKey ? (
                  <div className="space-y-2">
                    <p className="text-xs text-stone-600 leading-relaxed">
                      現在「ローカル体験モード」です（設定画面でGemini APIキーを入力すると、実際の写真文字をAIが直接読み取って採点します）。
                    </p>
                    <div className="space-y-1.5 pt-1">
                      <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                        <input
                          type="radio"
                          checked={simulatedQuality === 'auto'}
                          onChange={() => setSimulatedQuality('auto')}
                        />
                        標準採点（通常の手書き品質として採点）
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium text-amber-800 cursor-pointer">
                        <input
                          type="radio"
                          checked={simulatedQuality === 'messy'}
                          onChange={() => setSimulatedQuality('messy')}
                        />
                        「文字が汚い・読み込めない」場合の △ 判定をテスト
                      </label>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-emerald-700 leading-relaxed">
                    Gemini Vision AIが有効です。アップロードされた写真の手書き文字を1問ずつ読み取り、○ / △ / × で採点します。
                  </p>
                )}
              </div>

              <button
                onClick={handleRunGrade}
                disabled={loading}
                className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm cursor-pointer"
              >
                {loading ? 'AIが丸つけ中...' : 'このプリントを採点する'}
              </button>
            </div>
          </div>

          {/* 採点結果リスト */}
          {print.gradingResults && print.gradingResults.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-stone-200">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-stone-900 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  採点結果（先生・保護者による ○ / △ / × の微調整も可能）
                </h4>
                {print.handwritingQuality && (
                  <span className="text-xs px-3 py-1 rounded-full bg-stone-100 text-stone-700 font-semibold">
                    文字の判定：{print.handwritingQuality}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {print.problems.map((prob, idx) => {
                  const res = print.gradingResults?.find((r) => r.problemId === prob.id);
                  if (!res) return null;
                  return (
                    <div
                      key={prob.id}
                      className="rounded-xl border border-stone-200 p-4 bg-white space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-sm text-stone-800">
                          問{idx + 1} [{prob.subject}] {prob.unit}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {(['○', '△', '×'] as MarkStatus[]).map((m) => (
                            <button
                              key={m}
                              onClick={() => onOverrideMark(print.id, prob.id, m)}
                              className={`w-9 h-9 rounded-lg font-extrabold text-base border transition cursor-pointer ${
                                res.mark === m
                                  ? m === '○'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : m === '△'
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-stone-50 text-stone-500 border-stone-200 hover:bg-stone-100'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="text-xs text-stone-600 bg-stone-50 rounded-lg p-2.5 space-y-1">
                        <div>
                          <span className="font-semibold">読み取った解答：</span>
                          {res.studentAnswerRead}
                        </div>
                        <div className="flex items-start gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                          <span>
                            <span className="font-semibold">丸つけ先生コメント：</span>
                            {res.reason}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
