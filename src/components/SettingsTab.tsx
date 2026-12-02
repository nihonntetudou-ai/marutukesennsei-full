import React, { useState } from 'react';
import { Save, Bell, Sparkles, KeyRound, GraduationCap, CheckCircle2, FileText, Smartphone, UserCheck } from 'lucide-react';
import { Difficulty, GradeLevel, PaperSize, StudySettings, Subject, TeacherPersona } from '../types';

const PERSONAS: { value: TeacherPersona; label: string; sample: string }[] = [
  { value: 'gentle', label: '褒めて伸ばす優しい先生', sample: '「よく頑張りました！次はここだけ直そうね」' },
  { value: 'cool', label: '簡潔で論理的なクール先生', sample: '「原因は移項の符号ミス。1行ずつ整理しよう」' },
  { value: 'passionate', label: '熱血応援タイプの先生', sample: '「いいぞ！その気合いだ！次は絶対満点だ！」' },
];

interface SettingsTabProps {
  settings: StudySettings;
  maxDailyProblems?: number;
  onOpenPlanModal?: () => void;
  onSaveSettings: (next: StudySettings) => Promise<void>;
  onTestReminder: () => void;
}

const GRADES: GradeLevel[] = ['小4', '小5', '小6', '中1', '中2', '中3'];
const DIFFICULTIES: Difficulty[] = ['基礎', '標準', '応用'];
const ALL_SUBJECTS: Subject[] = ['国語', '算数・数学', '英語', '理科', '社会'];
const PAPER_SIZES: { value: PaperSize; label: string; desc: string }[] = [
  { value: 'A4', label: 'A4', desc: '標準プリント（210×297mm）' },
  { value: 'B5', label: 'B5', desc: 'ノートサイズ（182×257mm）' },
  { value: 'B4', label: 'B4', desc: 'テスト用紙大（257×364mm）' },
];

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  maxDailyProblems = 1000,
  onOpenPlanModal,
  onSaveSettings,
  onTestReminder,
}) => {
  const [form, setForm] = useState<StudySettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const toggleSubject = (subj: Subject) => {
    setForm((prev) => {
      const exists = prev.subjects.includes(subj);
      if (exists && prev.subjects.length <= 1) return prev;
      return {
        ...prev,
        subjects: exists
          ? prev.subjects.filter((s) => s !== subj)
          : [...prev.subjects, subj],
      };
    });
  };

  const requestNotificationPermission = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (form.reminderEnabled) {
        await requestNotificationPermission();
      }
      await onSaveSettings(form);
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const isElementary = ['小4', '小5', '小6'].includes(form.grade);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-stone-900 font-maru">
              学習設定・学年・リマインダー
            </h2>
            <p className="text-sm text-stone-500 mt-0.5">
              学年（小4〜中3）・1日の勉強量・リマインド時刻・AI設定をカスタマイズできます。
            </p>
          </div>
          {savedMsg && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
              <CheckCircle2 className="w-4 h-4" />
              設定を保存しました！
            </span>
          )}
        </div>

        {/* 基本プロフィール＆学年 */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                生徒のお名前（プリント・成績表に印字されます）
              </label>
              <input
                type="text"
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-rose-600" />
                出題する学年レベル（小4〜小6 → 中1〜中3へ切替可能）
              </label>
              <div className="grid grid-cols-3 gap-2">
                {GRADES.map((g) => (
                  <button
                    type="button"
                    key={g}
                    onClick={() => setForm({ ...form, grade: g })}
                    className={`py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                      form.grade === g
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-stone-500 mt-1.5">
                ※ 小学生の問題ができるようになったら、ここから「中1・中2・中3」を指定して秋田県高校入試レベルへステップアップできます。
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">難易度</label>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((d) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => setForm({ ...form, difficulty: d })}
                    className={`py-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                      form.difficulty === d
                        ? 'bg-stone-800 text-white border-stone-800'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* 先生のキャラクター切り替え */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#E63946]" />
                丸つけ先生のキャラクター（採点・チャット・成績表の口調）
              </label>
              <div className="space-y-2">
                {PERSONAS.map((p) => {
                  const active = (form.teacherPersona || 'gentle') === p.value;
                  return (
                    <button
                      type="button"
                      key={p.value}
                      onClick={() => setForm({ ...form, teacherPersona: p.value })}
                      className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                        active
                          ? 'bg-rose-50 border-[#E63946] text-stone-900'
                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{p.label}</span>
                        {active && <span className="text-[10px] text-[#E63946]">選択中</span>}
                      </div>
                      <div className="text-[11px] text-stone-500 mt-0.5">{p.sample}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 勉強量・教科・小学基礎英語 */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  1日の目標勉強時間（分）
                </label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  step={5}
                  value={form.dailyTargetMinutes}
                  onChange={(e) =>
                    setForm({ ...form, dailyTargetMinutes: Number(e.target.value) || 60 })
                  }
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  1日のプリント問題数（現在の上限：{maxDailyProblems.toLocaleString()}問）
                </label>
                <input
                  type="number"
                  min={1}
                  max={maxDailyProblems}
                  value={Math.min(form.dailyProblemCount, maxDailyProblems)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      dailyProblemCount: Math.min(
                        maxDailyProblems,
                        Math.max(1, Number(e.target.value) || 5)
                      ),
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[5, 10, 30, 100, 1000].map((cnt) => {
                    const locked = cnt > maxDailyProblems;
                    return (
                      <button
                        type="button"
                        key={cnt}
                        onClick={() => {
                          if (locked) {
                            onOpenPlanModal?.();
                          } else {
                            setForm({ ...form, dailyProblemCount: cnt });
                          }
                        }}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer ${
                          locked
                            ? 'bg-stone-100 text-stone-400 border-stone-200'
                            : form.dailyProblemCount === cnt
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {cnt}問{locked ? ' 🔒' : ''}
                      </button>
                    );
                  })}
                </div>
                {maxDailyProblems <= 5 && onOpenPlanModal && (
                  <button
                    type="button"
                    onClick={onOpenPlanModal}
                    className="mt-1.5 text-[11px] font-bold text-[#E63946] underline cursor-pointer"
                  >
                    📱 アプリ版を入れると1,000問まで解放！
                  </button>
                )}
              </div>
            </div>

            {/* 用紙サイズ（A4 / B5 / B4） */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-stone-600" />
                プリント用紙サイズ
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAPER_SIZES.map((ps) => (
                  <button
                    type="button"
                    key={ps.value}
                    onClick={() => setForm({ ...form, paperSize: ps.value })}
                    className={`p-2 rounded-xl text-left border transition cursor-pointer ${
                      (form.paperSize || 'A4') === ps.value
                        ? 'bg-stone-800 text-white border-stone-800'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <div className="text-sm font-bold">{ps.label}</div>
                    <div className="text-[10px] opacity-80">{ps.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 学校名・組 */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  学校名（任意・プリント印字）
                </label>
                <input
                  type="text"
                  value={form.schoolName || ''}
                  onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  placeholder="例：〇〇小学校"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  組（任意）
                </label>
                <input
                  type="text"
                  value={form.className || ''}
                  onChange={(e) => setForm({ ...form, className: e.target.value })}
                  placeholder="例：1組"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                出題する教科
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_SUBJECTS.map((subj) => {
                  const active = form.subjects.includes(subj);
                  return (
                    <button
                      type="button"
                      key={subj}
                      onClick={() => toggleSubject(subj)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-stone-50 text-stone-500 border-stone-200'
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 教科バランス＆算数・数学の計算バランス設定 */}
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2">
                <div className="text-xs font-bold text-stone-800">5教科の出題バランス</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['even', '5教科均等'],
                      ['math_focus', '算数・数学少し多め'],
                      ['language_focus', '国語・英語少し多め'],
                      ['sci_soc_focus', '理科・社会少し多め'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm({ ...form, subjectBalance: val })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        (form.subjectBalance || 'even') === val
                          ? 'bg-[#E63946] text-white border-[#E63946]'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2">
                <div className="text-xs font-bold text-stone-800">算数・数学の計算/文章題バランス</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['balanced', 'バランス'],
                      ['calc_focus', '計算中心'],
                      ['word_focus', '文章題・応用'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm({ ...form, mathStyle: val })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        (form.mathStyle || 'balanced') === val
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {isElementary && (
              <label className="flex items-start gap-2.5 bg-sky-50 border border-sky-200 rounded-xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.includeElementaryEnglish}
                  onChange={(e) =>
                    setForm({ ...form, includeElementaryEnglish: e.target.checked })
                  }
                  className="mt-1"
                />
                <div className="text-xs text-sky-950">
                  <div className="font-bold">小学生でも「基礎的な英語」を出題する</div>
                  <div className="text-sky-800 mt-0.5">
                    アルファベット、あいさつ、身近な英単語・基本文を少しずつ取り入れます。
                  </div>
                </div>
              </label>
            )}
          </div>
        </div>

        {/* リマインダー設定 */}
        <div className="border-t border-stone-100 pt-5 space-y-3">
          <h3 className="font-bold text-stone-900 text-sm flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-600" />
            毎日の勉強リマインダー設定
          </h3>
          <div className="flex flex-wrap items-center gap-4 bg-amber-50/70 border border-amber-200 rounded-xl p-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.reminderEnabled}
                onChange={(e) => setForm({ ...form, reminderEnabled: e.target.checked })}
              />
              指定した時刻に通知する
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-stone-600">リマインド時刻：</span>
              <input
                type="time"
                value={form.reminderTime}
                onChange={(e) => setForm({ ...form, reminderTime: e.target.value })}
                className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm bg-white"
              />
            </div>

            <button
              type="button"
              onClick={onTestReminder}
              className="ml-auto px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              通知をテストする
            </button>
          </div>
        </div>

        {/* Gemini API キー（課金プラン限定） */}
        <div className="border-t border-stone-100 pt-5 space-y-2">
          <h3 className="font-bold text-stone-900 text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-stone-500" />
            Gemini AI API キー（プレミアム課金後に解放）
          </h3>
          {maxDailyProblems <= 5 ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2">
              <p className="text-xs font-bold text-amber-900">
                🔒 Gemini AI API（高精度画像解読・AI作問・AI途中式診断）はプレミアムプラン契約後に利用できます。
              </p>
              <p className="text-[11px] text-amber-800">
                無料プランでは1日2回までの基本丸つけ・5問までのプリント作成が使えます。
              </p>
              {onOpenPlanModal && (
                <button
                  type="button"
                  onClick={onOpenPlanModal}
                  className="px-3 py-1.5 rounded-lg bg-[#E63946] text-white text-xs font-bold cursor-pointer"
                >
                  7日パス ¥250〜 / プレミアムを見る
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="text-xs text-stone-500">
                設定されたキーはサーバー側で AES-256-GCM 暗号保護・マスクされ、画面には再表示されません。
              </p>
              {settings.hasGeminiApiKey && (
                <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                  <span>APIキー設定済み（暗号化保護中）</span>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, geminiApiKey: '', clearGeminiApiKey: true })}
                    className="underline text-[#E63946] cursor-pointer"
                  >
                    削除
                  </button>
                </div>
              )}
              <input
                type="password"
                value={form.geminiApiKey}
                onChange={(e) =>
                  setForm({ ...form, geminiApiKey: e.target.value, clearGeminiApiKey: false })
                }
                placeholder={
                  settings.hasGeminiApiKey ? '新しいキーで上書きする場合のみ入力' : 'AIza...（プレミアム限定）'
                }
                className="w-full max-w-md rounded-xl border border-stone-300 px-3 py-2 text-sm block"
              />
            </>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-rose-600 text-white font-bold text-sm hover:bg-rose-700 disabled:opacity-50 shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? '保存中...' : 'この設定を保存する'}
          </button>
        </div>
      </div>

      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-5 space-y-2">
        <h3 className="font-bold text-sky-950 text-sm flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-sky-600" />
          iPhone Webアプリ（ホーム画面に追加）の使い方
        </h3>
        <ol className="text-xs text-sky-900 space-y-1 list-decimal list-inside leading-relaxed">
          <li>iPhoneの <strong>Safari</strong> でこのアプリを開きます（同じWi-Fi内なら Mac のIPアドレス <code>:3001</code> で開けます）。</li>
          <li>画面下の <strong>共有ボタン（□に↑）</strong> をタップし、<strong>「ホーム画面に追加」</strong> を選びます。</li>
          <li>ホーム画面の「丸つけ先生」アイコンから、普通のiPhoneアプリのように全画面で起動し、カメラでプリントやノートをそのまま撮影できます！</li>
        </ol>
      </div>

      <div className="bg-stone-100 rounded-2xl p-4 text-xs text-stone-600 flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-rose-500 shrink-0" />
        設定を変更したあと、「今週のプリント」タブで「新しい1週間分を作成」を押すと新しい学年・問題数でプリントを作り直せます。
      </div>
    </form>
  );
};
