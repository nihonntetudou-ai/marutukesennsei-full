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
      '毎日プリント（1日最大5問まで）',
      'A4 / B5 / B4 学校プリント風印刷',
      '画像アップロード＆基本採点（○ / △ / ×）',
      'まちがい問題ストック閲覧',
    ],
  },
  app_pro: {
    id: 'app_pro',
    name: 'アプリ版プレミアム',
    badge: 'Apple Pay 契約',
    priceLabel: '月額 ¥780 ／ 年額 ¥7,800（2ヶ月分お得・7日間無料）',
    description: 'iPhone/iPadアプリ内で Apple Pay を使って契約すると、全機能が解放されます。',
    maxDailyProblems: 1000,
    features: [
      'Apple Liquid Glass UI（iOSアプリ専用デザイン）',
      '1日最大1,000問の大量問題作成',
      '手書きキャンバス入力＆赤ペンピンポイント添削',
      '赤ペン箇所タップでAI先生に即質問チャット',
      'その場類題ジェネレーター＆忘却曲線リベンジ通知',
      '月間成績表（レーダー・ミス円グラフ・予想点・画像保存）',
      '学校ノート写真連動＆3種類の先生キャラクター',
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
        ? 'iOSアプリ版（Apple Pay契約中・Liquid Glass）'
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

  // ブラウザ版は常に無料版のみ（Pro選択・Liquid Glass不可）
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
