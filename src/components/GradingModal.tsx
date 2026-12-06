import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  Camera,
  Sparkles,
  AlertTriangle,
  PenTool,
  Eraser,
  RotateCcw,
  MessageCircle,
  BookOpenCheck,
  Tag,
  RefreshCw,
  Ruler,
} from 'lucide-react';
import { DailyPrint, MarkStatus, ProblemItem, TeacherPersona } from '../types';
import { HanamaruStamp, RedPenMark } from './RedPenMark';
import { recognizeImageText } from '../ocrEngine';

interface GradingModalProps {
  print: DailyPrint;
  hasApiKey: boolean;
  persona: TeacherPersona;
  onClose: () => void;
  onSubmitGrade: (
    printId: string,
    payload: { imageDataUrl?: string; ocrText?: string; simulatedQuality?: 'auto' | 'messy' }
  ) => Promise<void>;
  onOverrideMark: (printId: string, problemId: string, mark: MarkStatus) => Promise<void>;
  onRecheckItem?: (
    printId: string,
    payload: { problemId: string; correctedAnswerText: string; appealComment: string }
  ) => Promise<void>;
  onOpenChat: (ctx: {
    problem: ProblemItem;
    studentAnswerRead?: string;
    redPenComment?: string;
  }) => void;
  onOpenSimilar: (problem: ProblemItem) => void;
}

export const GradingModal: React.FC<GradingModalProps> = ({
  print,
  hasApiKey,
  onClose,
  onSubmitGrade,
  onOverrideMark,
  onRecheckItem,
  onOpenChat,
  onOpenSimilar,
}) => {
  const [inputMode, setInputMode] = useState<'upload' | 'canvas'>('upload');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(print.uploadedImageDataUrl);
  const [simulatedQuality, setSimulatedQuality] = useState<'auto' | 'messy'>('auto');
  const [ocrText, setOcrText] = useState('');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gradeError, setGradeError] = useState('');
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const [appealOpenId, setAppealOpenId] = useState<string | null>(null);
  const [appealAnswerText, setAppealAnswerText] = useState('');
  const [appealReasonText, setAppealReasonText] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);

  // 手書きキャンバス用 state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [hasDrawn, setHasDrawn] = useState(false);

  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // ノート風の薄い罫線
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = 1;
    for (let y = 36; y < canvas.height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
    setHasDrawn(false);
  };

  useEffect(() => {
    if (inputMode === 'canvas') {
      setTimeout(initCanvas, 30);
    }
  }, [inputMode]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : '#1c1917';
    ctx.lineWidth = tool === 'eraser' ? 18 : 3;
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pos = getPointerPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const compressImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const img = new Image();
        img.onload = () => {
          const maxDim = 1800;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scale = maxDim / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(reader.result as string);
            return;
          }
          // 透過PNGのスクショ等でも文字が黒く潰れないよう必ず白背景を敷いてから描画
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        };
        img.onerror = () => resolve(reader.result as string);
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

  const runOcrOnImage = async (dataUrl: string): Promise<string> => {
    setOcrBusy(true);
    setOcrProgress(0);
    try {
      const text = await recognizeImageText(dataUrl, (pct) => setOcrProgress(pct));
      if (text) setOcrText(text);
      return text;
    } finally {
      setOcrBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setImageDataUrl(compressed);
    setOcrText('');
    await runOcrOnImage(compressed);
  };

  const handleRunGrade = async () => {
    setLoading(true);
    setGradeError('');
    try {
      let finalImage = imageDataUrl;
      if (inputMode === 'canvas' && canvasRef.current && hasDrawn) {
        finalImage = canvasRef.current.toDataURL('image/png');
        setImageDataUrl(finalImage);
      }
      let finalOcr = ocrText.trim();
      if (!finalOcr && finalImage) {
        finalOcr = (await runOcrOnImage(finalImage)).trim();
      }
      await onSubmitGrade(print.id, {
        imageDataUrl: finalImage,
        ocrText: finalOcr || undefined,
        simulatedQuality,
      });
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err) {
      setGradeError(err instanceof Error ? err.message : '採点中にエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-stone-200">
        {/* ヘッダー */}
        <div className="sticky top-0 bg-white border-b border-stone-200 px-6 py-4 flex items-center justify-between z-20">
          <div>
            <h3 className="text-lg font-bold text-stone-900 font-maru flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#E63946]" />
              赤ペン先生AI採点：{print.title}
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              カメラ写真・画像アップロード、または直接手書き入力して赤ペン添削を受けられます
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
              <p className="font-bold">丸つけ先生の赤ペン判定（○ / △ / ×）</p>
              <p className="text-xs mt-1 leading-relaxed">
                単位の書き忘れ・スペル1文字ミス・文字が汚くて読みにくい場合は<strong>「△（惜しい）」</strong>として赤ペンでピンポイント指摘します。間違えた箇所をタップするとAI先生にそのまま質問できます！
              </p>
            </div>
          </div>

          {/* 入力モード切替 */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInputMode('upload')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                inputMode === 'upload'
                  ? 'bg-stone-800 text-white border-stone-800'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <Upload className="w-4 h-4" />
              写真・画像をアップロード
            </button>
            <button
              type="button"
              onClick={() => setInputMode('canvas')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                inputMode === 'canvas'
                  ? 'bg-stone-800 text-white border-stone-800'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <PenTool className="w-4 h-4" />
              画面に直接手書きする（タブレット対応）
            </button>
          </div>

          {/* 画像アップロード or 手書きキャンバス */}
          <div className="grid md:grid-cols-2 gap-5">
            {inputMode === 'upload' ? (
              <div className="space-y-2">
                {imageDataUrl ? (
                  <div className="relative rounded-2xl border border-stone-200 bg-stone-50 p-3 overflow-hidden">
                    <div className="relative inline-block w-full">
                      <img
                        src={imageDataUrl}
                        alt="解答プリント"
                        className="w-full max-h-72 mx-auto rounded-lg object-contain"
                      />
                      {/* 赤ペンピンポイント添削オーバーレイ */}
                      {(print.redPenAnnotations || []).map((pin) => {
                        const matchedRes = (print.gradingResults || []).find((r) => r.problemId === pin.problemId);
                        const prob: ProblemItem | undefined =
                          print.problems.find((p) => p.id === pin.problemId) ||
                          (matchedRes
                            ? {
                                id: matchedRes.problemId,
                                subject: matchedRes.detectedSubject || '国語',
                                grade: print.grade,
                                difficulty: print.difficulty,
                                unit: '画像から読み取った問題',
                                akitaTag: '写真直接採点',
                                question: matchedRes.detectedQuestion || '画像内の問題',
                                hint: '',
                                answer: matchedRes.studentAnswerRead,
                                explanation: matchedRes.reason,
                                estimatedMinutes: 5,
                              }
                            : print.problems[0]);
                        return (
                          <button
                            key={pin.id}
                            type="button"
                            onClick={() =>
                              prob &&
                              onOpenChat({
                                problem: prob,
                                studentAnswerRead: matchedRes?.studentAnswerRead,
                                redPenComment: pin.comment,
                              })
                            }
                            style={{ left: `${pin.xPercent}%`, top: `${pin.yPercent}%` }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                            title="タップして先生に質問"
                          >
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#E63946] text-white text-[11px] font-handwriting font-bold shadow-md ring-2 ring-white group-hover:scale-105 transition">
                              ✎ {pin.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <label className="mt-2 block text-center text-xs text-emerald-700 font-semibold cursor-pointer hover:underline">
                      <input type="file" accept="image/*,.heic,.heif" onChange={handleFileChange} className="hidden" />
                      別の写真を選び直す
                    </label>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-stone-300 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-[#E63946] hover:bg-rose-50/20 transition min-h-[240px]">
                    <input type="file" accept="image/*,.heic,.heif" onChange={handleFileChange} className="hidden" />
                    <Upload className="w-10 h-10 text-stone-400 mb-2" />
                    <p className="text-sm font-semibold text-stone-700">
                      ここをクリックしてプリント写真を選択
                    </p>
                    <p className="text-xs text-stone-400 mt-1">
                      iPhone・スマホカメラ撮影 / JPG / PNG / HEIC 対応
                    </p>
                  </label>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between bg-stone-100 px-3 py-1.5 rounded-xl">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTool('pen')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        tool === 'pen' ? 'bg-stone-800 text-white' : 'text-stone-600'
                      }`}
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      黒ペン
                    </button>
                    <button
                      type="button"
                      onClick={() => setTool('eraser')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        tool === 'eraser' ? 'bg-stone-800 text-white' : 'text-stone-600'
                      }`}
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      消しゴム
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={initCanvas}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    消す
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={320}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full rounded-2xl border-2 border-stone-300 bg-white touch-none cursor-crosshair shadow-inner"
                />
                <p className="text-[11px] text-stone-500">
                  ※ 途中式や答えをマウス・指・Apple Pencilで書いてそのまま採点できます
                </p>
              </div>
            )}

            {/* 自社AI自動採点パネル */}
            <div className="flex flex-col justify-between bg-stone-50 rounded-2xl p-5 border border-stone-200 space-y-4">
              <div className="space-y-3">
                <h4 className="font-bold text-stone-800 text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#E63946]" />
                  自社AI 赤ペン採点コントロール
                </h4>
                <p className="text-xs text-emerald-700 font-semibold leading-relaxed">
                  ✨ 自社AI（文字・数式認識＋赤ペン採点エンジン）のみを使用します。外部APIキーは不要です。
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-bold text-stone-700">
                      自社AI 文字認識結果（写真から自動読み取り・手修正も可能）
                    </label>
                    {imageDataUrl && (
                      <button
                        type="button"
                        disabled={ocrBusy}
                        onClick={() => runOcrOnImage(imageDataUrl)}
                        className="text-[11px] font-bold text-[#E63946] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {ocrBusy ? `文字認識中 ${ocrProgress}%...` : '画像から再読み取り'}
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={ocrText}
                    onChange={(e) => setOcrText(e.target.value)}
                    placeholder={
                      ocrBusy
                        ? `画像から文字を読み取っています（${ocrProgress}%）...`
                        : '写真を選ぶと自動で読み取ります（手書きで読みにくい場合はここで補えます）'
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                    <input
                      type="radio"
                      checked={simulatedQuality === 'auto'}
                      onChange={() => setSimulatedQuality('auto')}
                    />
                    標準採点（途中式・△ミス分析つき）
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-amber-800 cursor-pointer">
                    <input
                      type="radio"
                      checked={simulatedQuality === 'messy'}
                      onChange={() => setSimulatedQuality('messy')}
                    />
                    クセ字・丁寧さチェックモード（読みにくい文字を△指摘）
                  </label>
                </div>
              </div>

              {gradeError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-[#E63946]">
                  {gradeError}
                </div>
              )}

              <button
                onClick={handleRunGrade}
                disabled={loading || ocrBusy}
                className="w-full py-3 rounded-xl bg-[#E63946] text-white font-bold text-sm hover:bg-rose-700 disabled:opacity-50 transition shadow-sm cursor-pointer"
              >
                {ocrBusy
                  ? `文字認識中（${ocrProgress}%）...`
                  : loading
                  ? '自社AIで丸つけ中...'
                  : '自社AIで赤ペン採点する'}
              </button>
            </div>
          </div>

          {/* 採点結果＋花まる＋余白手書きコメント */}
          {print.gradingResults && print.gradingResults.length > 0 && (
            <div ref={resultsRef} className="space-y-4 pt-4 border-t border-stone-200">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-rose-50/70 border border-rose-200 rounded-2xl p-4">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="text-xs font-bold text-[#E63946]">プリント余白・先生の一言</div>
                  <p className="font-handwriting text-lg text-[#E63946] leading-snug">
                    「{print.marginComment || print.overallComment}」
                  </p>
                  {print.handwritingQuality && (
                    <span className="inline-block text-[11px] px-2.5 py-0.5 rounded-full bg-white border border-rose-200 text-stone-700 font-semibold">
                      文字のていねいさ：{print.handwritingQuality}
                    </span>
                  )}
                  {print.layoutDiagnosis && (
                    <div className="mt-2 rounded-xl bg-white/90 border border-amber-200 px-3 py-2 text-xs text-stone-800 flex items-start gap-2">
                      <Ruler className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-amber-900">ノートの余白・筆跡レイアウト診断：</span>
                        <span>{print.layoutDiagnosis}</span>
                      </div>
                    </div>
                  )}
                </div>
                {print.hanamaruEarned && <HanamaruStamp size={92} />}
              </div>

              {/* 1問ごとの赤ペン結果 */}
              <div className="space-y-3">
                {print.gradingResults.map((res, idx) => {
                  const prob = print.problems.find((p) => p.id === res.problemId);
                  const resolvedSubj = prob?.subject || res.detectedSubject || '国語';
                  const displayProb: ProblemItem = prob || {
                    id: res.problemId,
                    subject: resolvedSubj,
                    grade: print.grade,
                    difficulty: print.difficulty,
                    unit: '画像から読み取った問題',
                    akitaTag: '写真直接採点',
                    question: res.detectedQuestion || '画像内の問題',
                    hint: '',
                    answer: res.studentAnswerRead,
                    explanation: res.reason,
                    estimatedMinutes: 5,
                  };
                  return (
                    <div
                      key={res.problemId}
                      className="rounded-xl border border-stone-200 p-4 bg-white space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <RedPenMark mark={res.mark} size={42} />
                          <div>
                            <div className="font-bold text-sm text-stone-900">
                              {prob
                                ? `問${idx + 1} [${prob.subject}] ${prob.unit}`
                                : `問${idx + 1} [${resolvedSubj}] 画像から読み取った問題`}
                            </div>
                            <p className="text-xs text-stone-600 mt-0.5 line-clamp-2">
                              {res.detectedQuestion || displayProb.question}
                            </p>
                            {res.mistakeTag && res.mark !== '○' && (
                              <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                                <Tag className="w-3 h-3" />
                                {res.mistakeTag}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {(['○', '△', '×'] as MarkStatus[]).map((m) => (
                            <button
                              key={m}
                              onClick={() => onOverrideMark(print.id, res.problemId, m)}
                              className={`w-9 h-9 rounded-lg font-extrabold text-base border transition cursor-pointer ${
                                res.mark === m
                                  ? m === '○'
                                    ? 'bg-[#E63946] text-white border-[#E63946]'
                                    : m === '△'
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-stone-800 text-white border-stone-800'
                                  : 'bg-stone-50 text-stone-500 border-stone-200 hover:bg-stone-100'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="text-xs text-stone-700 bg-stone-50 rounded-xl p-3 space-y-1.5">
                        <div>
                          <span className="font-semibold">読み取った解答：</span>
                          {res.studentAnswerRead}
                        </div>
                        <div className="font-handwriting text-sm text-[#E63946]">
                          ✎ 赤ペン添削：{res.redPenTip || res.reason}
                        </div>
                        <div className="text-stone-600">{res.reason}</div>
                      </div>

                      {/* 赤ペンタップ即質問 & 別解再判定 & その場類題ジェネレーター */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {res.mark !== '○' && onRecheckItem && (
                          <button
                            type="button"
                            onClick={() => {
                              if (appealOpenId === res.problemId) {
                                setAppealOpenId(null);
                              } else {
                                setAppealOpenId(res.problemId);
                                setAppealAnswerText(
                                  res.studentAnswerRead.startsWith('（') ? '' : res.studentAnswerRead
                                );
                                setAppealReasonText('');
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold hover:bg-sky-100 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            これ合ってるかも？（別解・読み間違い再判定）
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onOpenChat({
                              problem: displayProb,
                              studentAnswerRead: res.studentAnswerRead,
                              redPenComment: res.redPenTip || res.reason,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-[#E63946] border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          先生に質問
                        </button>
                        {res.mark !== '○' && (
                          <button
                            type="button"
                            onClick={() => onOpenSimilar(displayProb)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold hover:bg-amber-100 cursor-pointer"
                          >
                            <BookOpenCheck className="w-3.5 h-3.5" />
                            類題を解く
                          </button>
                        )}
                      </div>

                      {appealOpenId === res.problemId && onRecheckItem && (
                        <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-2.5 text-xs">
                          <div className="font-bold text-sky-950">
                            読み取り文字の訂正・別解アピール（AIが公平に再チェックします）
                          </div>
                          <div className="grid sm:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                実際に書いた解答
                              </label>
                              <input
                                type="text"
                                value={appealAnswerText}
                                onChange={(e) => setAppealAnswerText(e.target.value)}
                                placeholder="例：2/5、春、x = 4 など"
                                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                別解・考え方の説明（任意）
                              </label>
                              <input
                                type="text"
                                value={appealReasonText}
                                onChange={(e) => setAppealReasonText(e.target.value)}
                                placeholder="例：別の言い回しですが同じ意味です"
                                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setAppealOpenId(null)}
                              className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-600 font-bold cursor-pointer"
                            >
                              閉じる
                            </button>
                            <button
                              type="button"
                              disabled={appealBusy}
                              onClick={async () => {
                                setAppealBusy(true);
                                try {
                                  await onRecheckItem(print.id, {
                                    problemId: res.problemId,
                                    correctedAnswerText: appealAnswerText,
                                    appealComment: appealReasonText,
                                  });
                                  setAppealOpenId(null);
                                } finally {
                                  setAppealBusy(false);
                                }
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold disabled:opacity-50 cursor-pointer"
                            >
                              {appealBusy ? '再判定中...' : 'AI先生に再チェックしてもらう'}
                            </button>
                          </div>
                        </div>
                      )}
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
