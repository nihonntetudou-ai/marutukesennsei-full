import React, { useState } from 'react';
import { X, CheckCircle2, ShieldCheck, CreditCard, ScanFace } from 'lucide-react';
import { BillingCycle } from '../types';

interface ApplePaySheetProps {
  planName: string;
  initialCycle?: BillingCycle;
  onConfirm: (cycle: BillingCycle) => Promise<void>;
  onClose: () => void;
}

const CYCLE_OPTIONS: Record<
  BillingCycle,
  {
    title: string;
    badge?: string;
    priceText: string;
    todayText: string;
    renewalNote: string;
  }
> = {
  pass_7d: {
    title: '7日短期パス',
    badge: 'テスト前',
    priceText: '¥250（買い切り）',
    todayText: '¥250（7日間有効）',
    renewalNote: '買い切り（自動更新なし）。7日間プレミアム全機能を利用できます。',
  },
  advance: {
    title: 'アドバンス',
    badge: 'お手頃',
    priceText: '¥480 / 月',
    todayText: '¥0（7日間無料）',
    renewalNote: '1日30問・丸つけ15回/日・AI API解読・途中式診断が使えるお得なプランです。',
  },
  monthly: {
    title: 'プレミアム月額',
    priceText: '¥780 / 月',
    todayText: '¥0（7日間無料）',
    renewalNote: '1日1,000問・丸つけ無制限・全機能フル解放の月額プランです。',
  },
  yearly: {
    title: 'プレミアム年額',
    badge: '2ヶ月お得',
    priceText: '¥7,800 / 年',
    todayText: '¥0（7日間無料）',
    renewalNote: '1日1,000問・丸つけ無制限・全機能フル解放の年額プランです。',
  },
};

export const ApplePaySheet: React.FC<ApplePaySheetProps> = ({
  planName,
  initialCycle = 'pass_7d',
  onConfirm,
  onClose,
}) => {
  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);
  const [step, setStep] = useState<'ready' | 'processing' | 'done'>('ready');
  const [error, setError] = useState('');

  const activeOption = CYCLE_OPTIONS[cycle];

  const handlePay = async () => {
    setError('');
    setStep('processing');
    try {
      await new Promise((r) => setTimeout(r, 700));
      await onConfirm(cycle);
      setStep('done');
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (e) {
      setStep('ready');
      setError(e instanceof Error ? e.message : 'Apple Pay 決済に失敗しました');
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-stone-100 w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden border border-white/60">
        {/* Apple Pay ヘッダー */}
        <div className="bg-white px-5 py-4 flex items-center justify-between border-b border-stone-200">
          <div className="flex items-center gap-1.5 text-lg font-extrabold text-black tracking-tight">
            <span></span>
            <span>Pay</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          {/* 支払いサイクル選択 */}
          <div className="grid grid-cols-2 gap-2">
            {(['pass_7d', 'advance', 'monthly', 'yearly'] as BillingCycle[]).map((c) => {
              const opt = CYCLE_OPTIONS[c];
              const selected = cycle === c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={step !== 'ready'}
                  onClick={() => setCycle(c)}
                  className={`rounded-2xl p-2.5 text-left border transition cursor-pointer ${
                    selected
                      ? 'bg-white border-black ring-2 ring-black/15 shadow-xs'
                      : 'bg-white/60 border-stone-200 text-stone-600 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-stone-900">{opt.title}</span>
                    {opt.badge && (
                      <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                        {opt.badge}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-extrabold text-[#E63946] mt-1">
                    {c === 'pass_7d'
                      ? '¥250'
                      : c === 'advance'
                      ? '¥480/月'
                      : c === 'monthly'
                      ? '¥780/月'
                      : '¥7,800/年'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 支払いカード */}
          <div className="bg-white rounded-2xl p-3.5 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-11 h-7 rounded-md bg-gradient-to-br from-slate-800 to-slate-900 text-white flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-stone-900">Apple Card / Visa</div>
                <div className="text-[11px] text-stone-500">•••• 4242</div>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-sky-600">メインカード</span>
          </div>

          {/* 契約詳細 */}
          <div className="bg-white rounded-2xl p-4 space-y-2 shadow-xs">
            <div className="flex justify-between items-start gap-2 text-xs">
              <span className="text-stone-500">プラン</span>
              <span className="font-bold text-stone-900 text-right">
                {planName}（{activeOption.title}）
              </span>
            </div>
            <div className="flex justify-between items-start gap-2 text-xs">
              <span className="text-stone-500">料金</span>
              <span className="font-bold text-stone-900 text-right">{activeOption.priceText}</span>
            </div>
            <div className="border-t border-stone-100 pt-2 flex justify-between items-center">
              <span className="text-xs font-bold text-stone-700">お支払い合計（本日）</span>
              <span className="text-base font-extrabold text-stone-900">{activeOption.todayText}</span>
            </div>
            <p className="text-[10px] text-stone-400 leading-relaxed">{activeOption.renewalNote}</p>
          </div>

          {error && (
            <div className="text-xs text-[#E63946] bg-rose-50 border border-rose-200 rounded-xl p-2.5">
              {error}
            </div>
          )}

          {/* Face ID / 確定アクション */}
          <div className="pt-2 pb-1 flex flex-col items-center gap-3">
            {step === 'ready' && (
              <button
                type="button"
                onClick={handlePay}
                className="w-full py-3.5 rounded-2xl bg-black text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-stone-900 transition shadow-md cursor-pointer"
              >
                <ScanFace className="w-5 h-5" />
                <span> Pay で{cycle === 'pass_7d' ? '購入' : '契約'}する</span>
              </button>
            )}

            {step === 'processing' && (
              <div className="py-3 flex flex-col items-center gap-2 text-sky-600">
                <ScanFace className="w-10 h-10 animate-pulse" />
                <span className="text-xs font-bold">Face ID で認証中...</span>
              </div>
            )}

            {step === 'done' && (
              <div className="py-3 flex flex-col items-center gap-2 text-emerald-600">
                <CheckCircle2 className="w-10 h-10" />
                <span className="text-sm font-extrabold">手続きが完了しました！</span>
              </div>
            )}

            <div className="flex items-center gap-1 text-[10px] text-stone-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Apple Pay による安全な決済</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
