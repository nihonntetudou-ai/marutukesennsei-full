import { Capacitor } from '@capacitor/core';
import { PlanId } from './types';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  badge: string;
  priceLabel: string;
  description: string;
  maxDailyProblems: number;
  features: string[];
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'ブラウザ無料版',
    badge: 'FREE',
    priceLabel: '¥0',
    description: 'ブラウザからは無料版（1日5問まで・基本機能）として利用できます。',
    maxDailyProblems: 5,
    features: [
      '毎日プリント（1日最大5問まで）＆A4/B5/B4印刷',
      '1日2回までの基本丸つけ（○ / △ / ×・ローカル判定）',
      '理解度テスト 1回3問まで（正誤判定のみ）',
      'まちがい問題ストック・振り返りノート保存',
      '※ Gemini AI API・丸つけ無制限・先生チャット・類題は課金後解放',
    ],
  },
  app_pro: {
    id: 'app_pro',
    name: 'アプリ版プレミアム',
    badge: 'Apple Pay 契約',
    priceLabel: '7日短期パス ¥250 ／ 月額 ¥780 ／ 年額 ¥7,800',
    description: 'iPhone/iPadアプリ内で Apple Pay から短期パスまたはサブスク契約できます。',
    maxDailyProblems: 1000,
    features: [
      '1日最大1,000問の大量問題作成（無料は5問まで）',
      '丸つけ回数無制限＋Gemini AI API解読（汚い文字も爆速採点）',
      '理解度テスト最大20問＆途中式の1行ごとの誤りピンポイント診断',
      '赤ペン箇所タップでAI先生に即質問チャット＆類題スピード練習',
      '月間成績表（5教科グラフ・失点原因分析・予想点・画像共有）',
      '保護者とのリアルタイム連携コード＆応援メッセージ機能',
    ],
  },
};

export function detectAppEnvironment(): {
  isNativeIOS: boolean;
  isStandalonePWA: boolean;
  isApp: boolean;
} {
  if (typeof window === 'undefined') {
    return { isNativeIOS: false, isStandalonePWA: false, isApp: false };
  }
  let isNativeIOS = false;
  try {
    isNativeIOS = Capacitor.isNativePlatform();
  } catch {
    isNativeIOS = false;
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isStandalonePWA =
    window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;

  return {
    isNativeIOS,
    isStandalonePWA,
    isApp: isNativeIOS || isStandalonePWA,
  };
}

export interface EffectiveAccess {
  tier: 'free' | 'pro';
  isApp: boolean;
  maxDailyProblems: number;
  canUseRedPenChat: boolean;
  canUseSimilarGenerator: boolean;
  canUseMonthlyAnalytics: boolean;
  canUseHandwritingCanvas: boolean;
  canUseSchoolNotes: boolean;
  reasonLabel: string;
}

export function getEffectiveAccess(planId: PlanId = 'free'): EffectiveAccess {
  const env = detectAppEnvironment();

  // iOSアプリ環境かつ Apple Pay 契約済み（app_pro）の場合のみ Pro 解放
  if (env.isApp && planId === 'app_pro') {
    return {
      tier: 'pro',
      isApp: true,
      maxDailyProblems: 1000,
      canUseRedPenChat: true,
      canUseSimilarGenerator: true,
      canUseMonthlyAnalytics: true,
      canUseHandwritingCanvas: true,
      canUseSchoolNotes: true,
      reasonLabel: env.isNativeIOS
        ? 'iOSアプリ版（Apple Pay契約中）'
        : 'ホーム画面アプリ版（Apple Pay契約中）',
    };
  }

  // アプリ内でまだ無料プランの場合
  if (env.isApp) {
    return {
      tier: 'free',
      isApp: true,
      maxDailyProblems: 5,
      canUseRedPenChat: false,
      canUseSimilarGenerator: false,
      canUseMonthlyAnalytics: false,
      canUseHandwritingCanvas: false,
      canUseSchoolNotes: false,
      reasonLabel: 'iOSアプリ無料版（Apple Payでプレミアム契約可）',
    };
  }

  // ブラウザ版は常に無料版のみ（Pro選択不可）
  return {
    tier: 'free',
    isApp: false,
    maxDailyProblems: 5,
    canUseRedPenChat: false,
    canUseSimilarGenerator: false,
    canUseMonthlyAnalytics: false,
    canUseHandwritingCanvas: false,
    canUseSchoolNotes: false,
    reasonLabel: 'ブラウザ無料版（アプリ版で契約可能）',
  };
}
