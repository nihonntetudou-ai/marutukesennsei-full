import React, { useState } from 'react';
import {
  Sparkles,
  Clock,
  Target,
  Lightbulb,
  GraduationCap,
  RefreshCw,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import { StudyAdvice, StudySettings, Subject } from '../types';
import { getPrefectureExam, PREFECTURE_EXAMS, REGION_NAMES } from '../prefectureExams';

interface AdviceTabProps {
  advice?: StudyAdvice | null;
  settings: StudySettings;
  loading: boolean;
  onRefreshAdvice: () => void;
  onSelectPrefecture?: (prefName: string) => void;
}

export const AdviceTab: React.FC<AdviceTabProps> = ({
  advice,
  settings,
  loading,
  onRefreshAdvice,
  onSelectPrefecture,
}) => {
  const currentTargetPref = settings.targetPrefecture || '秋田県';
  const [viewingPrefName, setViewingPrefName] = useState<string>(currentTargetPref);
  const [selectedRegion, setSelectedRegion] = useState<string>(
    () => getPrefectureExam(currentTargetPref).region
  );

  const examInfo = getPrefectureExam(viewingPrefName);
  const regionPrefs = PREFECTURE_EXAMS.filter((p) => p.region === selectedRegion);

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-stone-900 font-maru flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-rose-600" />
            全国高校入試の傾向＆AI勉強法アドバイス
          </h2>
          <p className="text-sm text-stone-500 mt-0.5">
            現在の対策地域：<strong>{currentTargetPref}</strong> ／ 全国47都道府県の公立高校入試・模試傾向を自由に見比べられます。
          </p>
        </div>

        <button
          onClick={onRefreshAdvice}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-sm hover:bg-rose-700 disabled:opacity-50 transition cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'AIが分析中...' : '最新の学習データで再分析'}
        </button>
      </div>

      {/* ==================== 全国47都道府県 入試傾向ビューア ==================== */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#E63946]" />
            <h3 className="font-extrabold text-lg text-stone-900 font-maru">
              全国47都道府県 公立高校入試・模試 出題傾向ガイド
            </h3>
          </div>
          {viewingPrefName === currentTargetPref ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              現在の対策都道府県に設定中
            </span>
          ) : (
            onSelectPrefecture && (
              <button
                type="button"
                onClick={() => onSelectPrefecture(viewingPrefName)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E63946] hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <span>{viewingPrefName}を自分の対策県に設定する</span>
              </button>
            )
          )}
        </div>

        {/* 地方ブロック選択 */}
        <div className="flex flex-wrap gap-1.5">
          {REGION_NAMES.map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => {
                setSelectedRegion(reg);
                const firstInReg = PREFECTURE_EXAMS.find((p) => p.region === reg);
                if (firstInReg) setViewingPrefName(firstInReg.name);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedRegion === reg
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {reg}
            </button>
          ))}
        </div>

        {/* 都道府県ボタン一覧 */}
        <div className="flex flex-wrap gap-2">
          {regionPrefs.map((p) => {
            const active = viewingPrefName === p.name;
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => setViewingPrefName(p.name)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-[#E63946] text-white border-[#E63946] shadow-xs'
                    : 'bg-white text-stone-700 border-stone-200 hover:bg-rose-50/40'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>

        {/* 選択した都道府県の詳細カード */}
        <div className="rounded-2xl bg-rose-50/40 border border-rose-200/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-[#E63946]">{examInfo.region}ブロック</span>
              <h4 className="text-xl font-extrabold text-stone-900 font-maru">
                {examInfo.name} 公立高校入試の特徴
              </h4>
            </div>
            <span className="px-3 py-1 rounded-full bg-white border border-rose-200 text-xs font-extrabold text-stone-800">
              配点：{examInfo.scoreSystem}
            </span>
          </div>

          <p className="text-sm text-stone-800 leading-relaxed bg-white rounded-xl p-4 border border-rose-100">
            {examInfo.keyFeature}
          </p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(['国語', '算数・数学', '英語', '理科', '社会'] as Subject[]).map((subj) => (
              <div
                key={subj}
                className="bg-white rounded-xl p-3.5 border border-stone-200 space-y-1.5"
              >
                <div className="text-xs font-extrabold text-[#E63946]">
                  {subj === '算数・数学' ? '数学（算数）' : subj}
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">{examInfo.subjects[subj]}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 「1日1時間」についての回答・時間評価 */}
      <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-bold text-amber-950 flex items-center gap-2 text-lg font-maru">
            <Clock className="w-5 h-5 text-amber-700" />
            勉強時間の診断＆学年別ガイド
          </h3>
          <span className="px-3 py-1 rounded-full bg-white border border-amber-300 text-xs font-bold text-amber-900">
            現在の設定：{settings.dailyTargetMinutes}分 / 日
            {advice ? `（おすすめ目安：${advice.recommendedMinutes}分 / 日）` : ''}
          </span>
        </div>

        <p className="text-sm text-amber-950 leading-relaxed bg-white/75 rounded-xl p-4 border border-amber-100">
          {advice?.studyTimeEvaluation ||
            '「最新の学習データで再分析」を押すと、現在の学年と正答率に合わせた最適な時間配分を表示します。'}
        </p>

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-white rounded-xl p-3.5 border border-amber-200">
            <div className="font-bold text-stone-900 mb-1">小4〜小6（基礎固め期）</div>
            <p className="text-stone-600 leading-relaxed">
              <strong>1日45〜60分で十分効果的！</strong>「プリント25分＋丸つけ直し15分＋基礎英語/読書20分」の分割がおすすめです。
            </p>
          </div>
          <div className="bg-white rounded-xl p-3.5 border border-amber-200">
            <div className="font-bold text-stone-900 mb-1">中1〜中2（定着・応用期）</div>
            <p className="text-stone-600 leading-relaxed">
              部活と両立しつつ<strong>平日60〜75分・休日90分</strong>へ少しずつ伸ばすと、{currentTargetPref}模試の関数・記述問題に余裕が生まれます。
            </p>
          </div>
          <div className="bg-white rounded-xl p-3.5 border border-amber-200">
            <div className="font-bold text-stone-900 mb-1">中3（{currentTargetPref}入試本番期）</div>
            <p className="text-stone-600 leading-relaxed">
              5教科総合戦になるため、<strong>平日90〜120分・休日150分以上</strong>に伸ばし、過去問・記述演習の時間を確保しましょう。
            </p>
          </div>
        </div>
      </div>

      {advice && (
        <div className="grid md:grid-cols-2 gap-6">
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

          <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-4">
            <h3 className="font-bold text-stone-900 flex items-center gap-2 text-base">
              <GraduationCap className="w-5 h-5 text-rose-600" />
              {currentTargetPref} 公立高校入試・模試の攻略ポイント
            </h3>
            <ul className="space-y-3">
              {advice.akitaExamStrategy.map((st, i) => (
                <li
                  key={i}
                  className="text-sm text-stone-700 bg-stone-50 rounded-xl p-3.5 border border-stone-100 leading-relaxed"
                >
                  {st.replace(/秋田県/g, currentTargetPref)}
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
