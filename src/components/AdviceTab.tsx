import React from 'react';
import { Sparkles, Clock, Target, Lightbulb, GraduationCap, RefreshCw } from 'lucide-react';
import { StudyAdvice, StudySettings } from '../types';

interface AdviceTabProps {
  advice?: StudyAdvice | null;
  settings: StudySettings;
  loading: boolean;
  onRefreshAdvice: () => void;
}

export const AdviceTab: React.FC<AdviceTabProps> = ({
  advice,
  settings,
  loading,
  onRefreshAdvice,
}) => {
  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-stone-900 font-maru flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-rose-600" />
            AIによる勉強法＆学習時間アドバイス
          </h2>
          <p className="text-sm text-stone-500 mt-0.5">
            {settings.studentName}さんの成績・まちがい傾向・秋田県高校入試の出題傾向をもとに、最適な勉強法を提案します。
          </p>
        </div>

        <button
          onClick={onRefreshAdvice}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-sm hover:bg-rose-700 disabled:opacity-50 transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'AIが分析中...' : '最新の学習データで再分析する'}
        </button>
      </div>

      {/* 「1日1時間」についての回答・時間評価 */}
      <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-bold text-amber-950 flex items-center gap-2 text-lg font-maru">
            <Clock className="w-5 h-5 text-amber-700" />
            「1日1時間」の勉強時間について（丸つけ先生の診断）
          </h3>
          <span className="px-3 py-1 rounded-full bg-white border border-amber-300 text-xs font-bold text-amber-900">
            現在の設定：{settings.dailyTargetMinutes}分 / 日
            {advice ? `（おすすめ目安：${advice.recommendedMinutes}分 / 日）` : ''}
          </span>
        </div>

        <p className="text-sm text-amber-950 leading-relaxed bg-white/75 rounded-xl p-4 border border-amber-100">
          {advice?.studyTimeEvaluation ||
            '「最新の学習データで再分析する」を押すと、現在の学年と正答率に合わせた最適な時間配分を表示します。'}
        </p>

        {/* 学年別の時間ガイド */}
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-white rounded-xl p-3.5 border border-amber-200">
            <div className="font-bold text-stone-900 mb-1">小4〜小6（基礎固め期）</div>
            <p className="text-stone-600 leading-relaxed">
              <strong>1日45〜60分で十分効果的！</strong> 集中が切れないよう「プリント25分＋丸つけ直し15分＋基礎英語/読書20分」の分割がおすすめです。
            </p>
          </div>
          <div className="bg-white rounded-xl p-3.5 border border-amber-200">
            <div className="font-bold text-stone-900 mb-1">中1〜中2（定着・応用期）</div>
            <p className="text-stone-600 leading-relaxed">
              部活と両立しつつ<strong>平日60〜75分・休日90分</strong>へ少しずつ伸ばすと、秋田県模試の関数・記述問題に余裕が生まれます。
            </p>
          </div>
          <div className="bg-white rounded-xl p-3.5 border border-amber-200">
            <div className="font-bold text-stone-900 mb-1">中3（秋田県入試本番期）</div>
            <p className="text-stone-600 leading-relaxed">
              5教科100点×5の総合戦になるため、<strong>平日90〜120分・休日150分以上</strong>に伸ばし、過去問・記述演習の時間を確保しましょう。
            </p>
          </div>
        </div>
      </div>

      {advice && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* あなたに合った勉強法 */}
          <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-4">
            <h3 className="font-bold text-stone-900 flex items-center gap-2 text-base">
              <Lightbulb className="w-5 h-5 text-emerald-600" />
              あなたに合った勉強法（AI提案）
            </h3>
            <ul className="space-y-3">
              {advice.personalizedTips.map((tip, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm text-stone-700 bg-stone-50 rounded-xl p-3.5 border border-stone-100"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>

            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4">
              <div className="text-xs font-bold text-rose-800 flex items-center gap-1.5 mb-1">
                <Target className="w-4 h-4" />
                今いちばん集中すべきポイント
              </div>
              <p className="text-sm text-rose-950 leading-relaxed">{advice.weakPointFocus}</p>
            </div>
          </div>

          {/* 秋田県高校入試 攻略戦略 */}
          <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-4">
            <h3 className="font-bold text-stone-900 flex items-center gap-2 text-base">
              <GraduationCap className="w-5 h-5 text-rose-600" />
              秋田県公立高校入試・模試の攻略ポイント
            </h3>
            <ul className="space-y-3">
              {advice.akitaExamStrategy.map((st, i) => (
                <li
                  key={i}
                  className="text-sm text-stone-700 bg-stone-50 rounded-xl p-3.5 border border-stone-100 leading-relaxed"
                >
                  {st}
                </li>
              ))}
            </ul>
            <p className="text-xs text-stone-400 text-right">
              最終分析：{new Date(advice.generatedAt).toLocaleString('ja-JP')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
