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
  requiresAppForBrowserFree?: boolean;
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'ブラウザ無料版',
    badge: 'FREE',
    priceLabel: '¥0（ブラウザでいつでも利用可）',
    description: 'まずはお試し！ブラウザから基本プリントと採点が使えます。',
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
    name: 'iOSアプリ版プレミアム',
    badge: 'APP特典',
    priceLabel: 'アプリ導入で自動解放（無料特典）',
    description: 'Xcodeビルド版iOSアプリ / ホーム画面アプリを入れると全機能が解放されます！',
    maxDailyProblems: 1000,
    requiresAppForBrowserFree: true,
    features: [
      '1日最大1,000問の大量問題作成',
      '手書きキャンバス入力＆赤ペンピンポイント添削',
      '赤ペン箇所タップでAI先生に即質問チャット',
      'その場類題ジェネレーター＆忘却曲線リベンジ通知',
      '月間成績表（レーダー・ミス円グラフ・予想点・画像保存）',
      '学校ノート写真連動＆3種類の先生キャラクター',
    ],
  },
  family_pro: {
    id: 'family_pro',
    name: 'プレミアム＋（PC＆スマホ共通）',
    badge: 'PRO',
    priceLabel: '月額 ¥980（ファミリー共有）',
    description: 'パソコンのブラウザでも、iPhoneアプリでも制限なしで全機能が使えます。',
    maxDailyProblems: 1000,
    features: [
      'ブラウザ・iPhoneアプリの両方で全機能解放',
      '1日最大1,000問作成＆高精度Gemini Vision採点',
      '保護者・講師アカウント共有＆成績表PDF/画像共有',
      '先生キャラクター切り替え＆無制限AI質問チャット',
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

  // iOSネイティブアプリ（Xcode）またはホーム画面PWAならアプリ版プレミアム解放
  if (env.isApp || planId === 'family_pro') {
    return {
      tier: 'pro',
      maxDailyProblems: 1000,
      canUseRedPenChat: true,
      canUseSimilarGenerator: true,
      canUseMonthlyAnalytics: true,
      canUseHandwritingCanvas: true,
      canUseSchoolNotes: true,
      reasonLabel: env.isNativeIOS
        ? 'iOSアプリ版（Xcode）でプレミアム解放中'
        : env.isStandalonePWA
        ? 'ホーム画面アプリ版でプレミアム解放中'
        : 'プレミアム＋プラン有効中',
    };
  }

  // 通常ブラウザは無料版
  return {
    tier: 'free',
    maxDailyProblems: 5,
    canUseRedPenChat: false,
    canUseSimilarGenerator: false,
    canUseMonthlyAnalytics: false,
    canUseHandwritingCanvas: false,
    canUseSchoolNotes: false,
    reasonLabel: 'ブラウザ無料版（アプリ版で全機能解放）',
  };
}
