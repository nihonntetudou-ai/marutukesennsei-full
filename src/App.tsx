import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  RotateCcw,
  Award,
  Sparkles,
  Camera,
  Settings,
  Bell,
  X,
  CheckCircle,
} from 'lucide-react';
import {
  createSchoolNote,
  deleteSchoolNote,
  fetchAppState,
  fetchStudyAdvice,
  generateWeeklyPrints,
  gradePrint,
  markPrintAsPrinted,
  resolveWrongItem,
  updateGradeItemMark,
  updateSettings,
} from './api';
import { AppState, DailyPrint, MarkStatus, ProblemItem, StudySettings, Subject } from './types';
import { WeeklyPrintsTab } from './components/WeeklyPrintsTab';
import { GradingModal } from './components/GradingModal';
import { WrongBookTab } from './components/WrongBookTab';
import { MonthlyReportTab } from './components/MonthlyReportTab';
import { AdviceTab } from './components/AdviceTab';
import { SchoolNotesTab } from './components/SchoolNotesTab';
import { SettingsTab } from './components/SettingsTab';
import { TeacherChatModal } from './components/TeacherChatModal';
import { SimilarProblemModal } from './components/SimilarProblemModal';

type TabKey = 'prints' | 'wrong' | 'report' | 'advice' | 'notes' | 'settings';

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('prints');
  const [gradingTarget, setGradingTarget] = useState<DailyPrint | null>(null);
  const [chatTarget, setChatTarget] = useState<{
    problem: ProblemItem;
    studentAnswerRead?: string;
    redPenComment?: string;
  } | null>(null);
  const [similarTarget, setSimilarTarget] = useState<ProblemItem | null>(null);
  const [generating, setGenerating] = useState(false);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [reminderBanner, setReminderBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const lastRemindedDateRef = useRef<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    fetchAppState()
      .then((data) => setState(data))
      .catch((err) => console.error(err));
  }, []);

  // リマインダー監視（毎分チェック）
  useEffect(() => {
    if (!state?.settings.reminderEnabled) return;
    const checkReminder = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const todayKey = now.toISOString().slice(0, 10);

      if (
        hhmm === state.settings.reminderTime &&
        lastRemindedDateRef.current !== todayKey
      ) {
        lastRemindedDateRef.current = todayKey;
        triggerReminder(state.settings);
      }
    };

    const timer = setInterval(checkReminder, 20000);
    return () => clearInterval(timer);
  }, [state?.settings]);

  const triggerReminder = (settings: StudySettings) => {
    const message = `${settings.studentName}さん、勉強の時間（${settings.reminderTime}）です！今日のプリント（目標 ${settings.dailyTargetMinutes}分）を始めましょう。`;
    setReminderBanner(message);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('丸つけ先生 - 勉強リマインダー', { body: message });
    }
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-600">
        丸つけ先生を読み込み中...
      </div>
    );
  }

  const unresolvedWrongCount = state.wrongBank.filter((w) => !w.resolved).length;

  const handleGenerateWeek = async () => {
    setGenerating(true);
    try {
      const res = await generateWeeklyPrints(state.settings);
      setState((prev) => (prev ? { ...prev, weeklyPrints: res.weeklyPrints } : prev));
      showToast('新しい1週間分のプリントを作成しました！');
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkPrinted = async (printId: string) => {
    const updated = await markPrintAsPrinted(printId);
    setState((prev) =>
      prev
        ? {
            ...prev,
            weeklyPrints: prev.weeklyPrints.map((p) => (p.id === printId ? updated : p)),
          }
        : prev
    );
  };

  const handleSubmitGrade = async (
    printId: string,
    payload: { imageDataUrl?: string; simulatedQuality?: 'auto' | 'messy' }
  ) => {
    const res = await gradePrint(printId, payload);
    setState((prev) =>
      prev
        ? {
            ...prev,
            weeklyPrints: prev.weeklyPrints.map((p) => (p.id === printId ? res.print : p)),
            wrongBank: res.wrongBank,
          }
        : prev
    );
    setGradingTarget(res.print);
    showToast('採点が完了しました！×と△は「まちがい集」に追加されました。');
  };

  const handleOverrideMark = async (
    printId: string,
    problemId: string,
    mark: MarkStatus
  ) => {
    const res = await updateGradeItemMark(printId, problemId, mark);
    setState((prev) =>
      prev
        ? {
            ...prev,
            weeklyPrints: prev.weeklyPrints.map((p) => (p.id === printId ? res.print : p)),
            wrongBank: res.wrongBank,
          }
        : prev
    );
    setGradingTarget(res.print);
  };

  const handleResolveWrong = async (wrongId: string, resolved: boolean) => {
    const res = await resolveWrongItem(wrongId, resolved);
    setState((prev) => (prev ? { ...prev, wrongBank: res.wrongBank } : prev));
  };

  const handleAddSchoolNote = async (payload: {
    subject: Subject;
    title: string;
    memo: string;
    imageDataUrl?: string;
  }) => {
    const res = await createSchoolNote(payload);
    setState((prev) => (prev ? { ...prev, schoolNotes: res.schoolNotes } : prev));
    showToast('学校のノートを登録しました！次回のプリント作成に反映されます。');
  };

  const handleDeleteNote = async (id: string) => {
    const res = await deleteSchoolNote(id);
    setState((prev) => (prev ? { ...prev, schoolNotes: res.schoolNotes } : prev));
  };

  const handleRefreshAdvice = async () => {
    setAdviceLoading(true);
    try {
      const res = await fetchStudyAdvice();
      setState((prev) => (prev ? { ...prev, lastAdvice: res.advice } : prev));
    } finally {
      setAdviceLoading(false);
    }
  };

  const handleSaveSettings = async (next: StudySettings) => {
    const saved = await updateSettings(next);
    setState((prev) => (prev ? { ...prev, settings: saved } : prev));
    showToast('設定を保存しました！');
  };

  const tabs: { key: TabKey; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'prints', label: '毎日プリント', icon: <FileText className="w-4 h-4" /> },
    {
      key: 'wrong',
      label: 'まちがい集',
      icon: <RotateCcw className="w-4 h-4" />,
      badge: unresolvedWrongCount,
    },
    { key: 'report', label: '月次成績表', icon: <Award className="w-4 h-4" /> },
    { key: 'advice', label: '勉強法AI', icon: <Sparkles className="w-4 h-4" /> },
    { key: 'notes', label: '学校ノート', icon: <Camera className="w-4 h-4" /> },
    { key: 'settings', label: '設定・通知', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 flex flex-col">
      {/* トースト通知 */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 bg-stone-900 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* リマインダーバナー */}
      {reminderBanner && (
        <div className="no-print bg-amber-500 text-white px-4 py-3 shadow-md">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Bell className="w-5 h-5 animate-bounce" />
              <span>{reminderBanner}</span>
            </div>
            <button
              onClick={() => setReminderBanner(null)}
              className="p-1 rounded-lg hover:bg-amber-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ヘッダー（印刷時は非表示） */}
      <header className="no-print bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center font-maru font-bold text-xl shadow-xs">
              丸
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-stone-900 font-maru leading-tight">
                丸つけ先生
              </h1>
              <p className="text-xs text-stone-500">
                秋田県高校入試・模試連動 ／ {state.settings.grade}（{state.settings.difficulty}）
              </p>
            </div>
          </div>

          <nav className="hidden md:flex flex-wrap gap-1.5">
            {tabs.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => {
                    setActiveTab(t.key);
                    if (t.key === 'advice' && !state.lastAdvice) {
                      handleRefreshAdvice();
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    active
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {typeof t.badge === 'number' && t.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        active ? 'bg-white text-rose-600' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 pb-24 md:pb-6">
        {activeTab === 'prints' && (
          <WeeklyPrintsTab
            prints={state.weeklyPrints}
            settings={state.settings}
            generating={generating}
            onGenerateWeek={handleGenerateWeek}
            onMarkPrinted={handleMarkPrinted}
            onOpenGrading={(p) => setGradingTarget(p)}
          />
        )}

        {activeTab === 'wrong' && (
          <WrongBookTab
            wrongBank={state.wrongBank}
            settings={state.settings}
            onResolve={handleResolveWrong}
            onOpenSimilar={(p) => setSimilarTarget(p)}
            onOpenChat={(ctx) => setChatTarget(ctx)}
          />
        )}

        {activeTab === 'report' && (
          <MonthlyReportTab
            settings={state.settings}
            onGoToReviewPrint={() => setActiveTab('wrong')}
            onNotify={showToast}
          />
        )}

        {activeTab === 'advice' && (
          <AdviceTab
            advice={state.lastAdvice}
            settings={state.settings}
            loading={adviceLoading}
            onRefreshAdvice={handleRefreshAdvice}
          />
        )}

        {activeTab === 'notes' && (
          <SchoolNotesTab
            notes={state.schoolNotes}
            onAddNote={handleAddSchoolNote}
            onDeleteNote={handleDeleteNote}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={state.settings}
            onSaveSettings={handleSaveSettings}
            onTestReminder={() => triggerReminder(state.settings)}
          />
        )}
      </main>

      {gradingTarget && (
        <GradingModal
          print={gradingTarget}
          hasApiKey={Boolean(state.settings.geminiApiKey)}
          persona={state.settings.teacherPersona || 'gentle'}
          onClose={() => setGradingTarget(null)}
          onSubmitGrade={handleSubmitGrade}
          onOverrideMark={handleOverrideMark}
          onOpenChat={(ctx) => setChatTarget(ctx)}
          onOpenSimilar={(p) => setSimilarTarget(p)}
        />
      )}

      {chatTarget && (
        <TeacherChatModal
          problem={chatTarget.problem}
          studentAnswerRead={chatTarget.studentAnswerRead}
          redPenComment={chatTarget.redPenComment}
          persona={state.settings.teacherPersona || 'gentle'}
          onClose={() => setChatTarget(null)}
        />
      )}

      {similarTarget && (
        <SimilarProblemModal
          baseProblem={similarTarget}
          onClose={() => setSimilarTarget(null)}
        />
      )}

      {/* iPhone / モバイル用ボトムナビゲーション */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-6">
          {tabs.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => {
                  setActiveTab(t.key);
                  if (t.key === 'advice' && !state.lastAdvice) {
                    handleRefreshAdvice();
                  }
                }}
                className={`relative flex flex-col items-center justify-center py-2 px-1 text-[10px] font-bold transition cursor-pointer ${
                  active ? 'text-rose-600' : 'text-stone-500'
                }`}
              >
                {t.icon}
                <span className="mt-1 truncate max-w-full">{t.label}</span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span className="absolute top-1 right-2 px-1 min-w-[16px] h-4 rounded-full bg-rose-600 text-white text-[9px] flex items-center justify-center">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
