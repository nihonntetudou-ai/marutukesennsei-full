import { Capacitor } from '@capacitor/core';
import { BillingCycle, PlanId } from './types';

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
    name: 'スタンダード（無料）',
    badge: 'FREE',
    priceLabel: '¥0',
    description: '毎日の基本学習に。',
    maxDailyProblems: 5,
    features: [
      'プリント作成：1日最大5問',
      '丸つけ：1日2回まで（基本判定）',
      '理解度テスト：1回3問まで',
      'まちがい集・ノート保存',
    ],
  },
  app_pro: {
    id: 'app_pro',
    name: 'プレミアム',
    badge: 'PRO',
    priceLabel: '7日 ¥250 ／ 月額 ¥780 ／ 年額 ¥7,800',
    description: '受験対策を無制限にフル活用。',
    maxDailyProblems: 1000,
    features: [
      'プリント作成：1日最大1,000問',
      '丸つけ：無制限＋自社AI（文字認識＋赤ペン採点）',
      '理解度テスト：最大20問＋途中式診断',
      '先生チャット・類題生成・月間グラフ共有',
    ],
  },
};

export const ADVANCE_PLAN = {
  name: 'アドバンス',
  badge: 'おトク',
  priceLabel: '月額 ¥480',
  description: 'スタンダードを少し強化した人気プラン。',
  maxDailyProblems: 30,
  features: [
    'プリント作成：1日最大30問',
    '丸つけ：1日15回＋自社AI（文字認識＋赤ペン採点）',
    '理解度テスト：最大10問＋途中式診断',
    '先生チャット・類題生成・月間グラフ共有',
  ],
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
  isAdvance: boolean;
  isApp: boolean;
  maxDailyProblems: number;
  canUseRedPenChat: boolean;
  canUseSimilarGenerator: boolean;
  canUseMonthlyAnalytics: boolean;
  canUseHandwritingCanvas: boolean;
  canUseSchoolNotes: boolean;
  reasonLabel: string;
}

export const FREE_DEMO_MODE = false;

export function getEffectiveAccess(
  planId: PlanId = 'free',
  promoUnlocked = false,
  billingCycle?: BillingCycle
): EffectiveAccess {
  const env = detectAppEnvironment();
  if (FREE_DEMO_MODE || !env.isNativeIOS) {
    return {
      tier: 'pro',
      isAdvance: false,
      isApp: env.isApp,
      maxDailyProblems: 1000,
      canUseRedPenChat: true,
      canUseSimilarGenerator: true,
      canUseMonthlyAnalytics: true,
      canUseHandwritingCanvas: true,
      canUseSchoolNotes: true,
      reasonLabel: 'Web版・全機能無料',
    };
  }
  const isAdvance = billingCycle === 'advance';

  if (planId === 'app_pro' && (promoUnlocked || env.isApp)) {
    return {
      tier: 'pro',
      isAdvance,
      isApp: env.isApp,
      maxDailyProblems: isAdvance ? 30 : 1000,
      canUseRedPenChat: true,
      canUseSimilarGenerator: true,
      canUseMonthlyAnalytics: true,
      canUseHandwritingCanvas: true,
      canUseSchoolNotes: true,
      reasonLabel: isAdvance
        ? 'アドバンスプラン'
        : promoUnlocked
        ? 'プレミアム（月額無料）'
        : 'プレミアムプラン',
    };
  }

  return {
    tier: 'free',
    isAdvance: false,
    isApp: env.isApp,
    maxDailyProblems: 5,
    canUseRedPenChat: false,
    canUseSimilarGenerator: false,
    canUseMonthlyAnalytics: false,
    canUseHandwritingCanvas: false,
    canUseSchoolNotes: false,
    reasonLabel: 'スタンダード（無料）',
  };
}
