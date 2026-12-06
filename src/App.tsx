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
  User,
  Crown,
  ClipboardCheck,
  Download,
  Headphones,
  Share2,
  BookOpen,
} from 'lucide-react';
import {
  createSchoolNote,
  deleteSchoolNote,
  fetchAppState,
  fetchStudyAdvice,
  generateWeeklyPrints,
  gradePrint,
  markPrintAsPrinted,
  recheckGradeItem,
  resolveWrongItem,
  updateGradeItemMark,
  updateSettings,
} from './api';
import { AppState, DailyPrint, MarkStatus, ProblemItem, StudySettings, Subject } from './types';
import { WeeklyPrintsTab } from './components/WeeklyPrintsTab';
import { BookshelfTab } from './components/BookshelfTab';
import { GradingModal } from './components/GradingModal';
import { WrongBookTab } from './components/WrongBookTab';
import { MonthlyReportTab } from './components/MonthlyReportTab';
import { AdviceTab } from './components/AdviceTab';
import { SchoolNotesTab } from './components/SchoolNotesTab';
import { SettingsTab } from './components/SettingsTab';
import { TeacherChatModal } from './components/TeacherChatModal';
import { SimilarProblemModal } from './components/SimilarProblemModal';
import { AccountPlanModal } from './components/AccountPlanModal';
import { UnderstandingTestTab } from './components/UnderstandingTestTab';
import { DownloadLandingSite } from './components/DownloadLandingSite';
import { detectAppEnvironment, FREE_DEMO_MODE, getEffectiveAccess } from './plans';
import { getInitialLocalState } from './localEngine';

type TabKey = 'prints' | 'bookshelf' | 'understanding' | 'wrong' | 'report' | 'advice' | 'notes' | 'settings';

export function App() {
  // ローカルキャッシュから0秒で即時描画し、バックグラウンドでサーバー同期
  const [state, setState] = useState<AppState>(() => getInitialLocalState());
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (typeof window === 'undefined') return 'prints';
    const tab = new URLSearchParams(window.location.search).get('tab') as TabKey | null;
    const valid: TabKey[] = ['prints', 'bookshelf', 'understanding', 'wrong', 'report', 'advice', 'notes', 'settings'];
    return tab && valid.includes(tab) ? tab : 'prints';
  });
  const [gradingTarget, setGradingTarget] = useState<DailyPrint | null>(() => {
    if (typeof window === 'undefined') return null;
    const action = new URLSearchParams(window.location.search).get('action');
    if (action === 'grade') {
      const initial = getInitialLocalState();
      return initial.weeklyPrints[0] || null;
    }
    return null;
  });
  const [chatTarget, setChatTarget] = useState<{
    problem: ProblemItem;
    studentAnswerRead?: string;
    redPenComment?: string;
  } | null>(null);
  const [similarTarget, setSimilarTarget] = useState<ProblemItem | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [freeBannerDismissed, setFreeBannerDismissed] = useState(false);
  const [showLandingSite, setShowLandingSite] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const env = detectAppEnvironment();
    if (env.isApp) return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'app' || params.get('checkout')) return false;
    if (window.location.pathname === '/download' || window.location.pathname === '/site') {
      return true;
    }
    return sessionStorage.getItem('marutsuke_web_entered') !== '1';
  });
  const [generating, setGenerating] = useState(false);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [reminderBanner, setReminderBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const lastRemindedDateRef = useRef<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const reloadState = async () => {
    const data = await fetchAppState();
    setState(data);
  };

  useEffect(() => {
    reloadState().catch((err) => console.error(err));
    const params = new URLSearchParams(window.location.search);
    const chk = params.get('checkout');
    if (chk === 'success') {
      showToast('決済が完了しました！プランが反映されます。');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (chk === 'cancel') {
      showToast('決済をキャンセルしました');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const appEnv = detectAppEnvironment();
  // iOSアプリ環境判定（ブラウザ版は無料版固定）
  const isLiquidGlassActive = appEnv.isApp;

  useEffect(() => {
    document.body.classList.toggle('app-liquid-glass', isLiquidGlassActive);
  }, [isLiquidGlassActive]);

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
  const access = getEffectiveAccess(
    state.user?.plan || 'free',
    Boolean(state.user?.promoUnlocked),
    state.user?.billingCycle
  );

  const requireProFeature = (featureName: string, action: () => void) => {
    if (access.tier === 'pro') {
      action();
    } else {
      showToast(`「${featureName}」はアドバンス／プレミアムで利用できます`);
      setAccountModalOpen(true);
    }
  };

  const handleGenerateWeek = async (overrideSettings?: StudySettings) => {
    setGenerating(true);
    try {
      const targetSettings = overrideSettings || state.settings;
      const res = await generateWeeklyPrints(targetSettings);
      setState((prev) =>
        prev
          ? {
              ...prev,
              settings: targetSettings,
              weeklyPrints: res.weeklyPrints,
              aiGauge: res.aiGauge ?? prev.aiGauge,
            }
          : prev
      );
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
            weeklyPrints: prev.weeklyPrints.map((p) =>
              p.id === printId || p.dayIndex === updated.dayIndex ? updated : p
            ),
          }
        : prev
    );
  };

  const handleSubmitGrade = async (
    printId: string,
    payload: { imageDataUrl?: string; ocrText?: string; simulatedQuality?: 'auto' | 'messy' }
  ) => {
    try {
      const res = await gradePrint(printId, payload);
      setState((prev) =>
        prev
          ? {
              ...prev,
              weeklyPrints: prev.weeklyPrints.map((p) =>
                p.id === printId || p.dayIndex === res.print.dayIndex ? res.print : p
              ),
              wrongBank: res.wrongBank,
              schoolNotes: res.schoolNotes ?? prev.schoolNotes,
              lastAdvice: res.lastAdvice !== undefined ? res.lastAdvice : prev.lastAdvice,
              aiGauge: res.aiGauge ?? prev.aiGauge,
            }
          : prev
      );
      setGradingTarget(res.print);
      showToast('採点完了！まちがい集と勉強法・ノートにも保存しました。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '採点エラーが発生しました');
      throw err;
    }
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
            weeklyPrints: prev.weeklyPrints.map((p) =>
              p.id === printId || p.dayIndex === res.print.dayIndex ? res.print : p
            ),
            wrongBank: res.wrongBank,
          }
        : prev
    );
    setGradingTarget(res.print);
  };

  const handleRecheckItem = async (
    printId: string,
    payload: { problemId: string; correctedAnswerText: string; appealComment: string }
  ) => {
    try {
      const res = await recheckGradeItem(printId, payload);
      setState((prev) =>
        prev
          ? {
              ...prev,
              weeklyPrints: prev.weeklyPrints.map((p) =>
                p.id === printId || p.dayIndex === res.print.dayIndex ? res.print : p
              ),
              wrongBank: res.wrongBank,
            }
          : prev
      );
      setGradingTarget(res.print);
      showToast(res.verdictMessage || '再判定しました！');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '再判定エラーが発生しました');
    }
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
    { key: 'bookshelf', label: 'ドリル本棚', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'understanding', label: '理解度テスト', icon: <ClipboardCheck className="w-4 h-4" /> },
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

  const [studySeconds, setStudySeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  const toggleAmbientSound = () => {
    if (ambientOn) {
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      setAmbientOn(false);
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 1.8;
      }
      const brownNoise = ctx.createBufferSource();
      brownNoise.buffer = noiseBuffer;
      brownNoise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0.08;
      brownNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      brownNoise.start(0);
      audioCtxRef.current = ctx;
      setAmbientOn(true);
      if (!timerRunning) setTimerRunning(true);
      showToast('集中雨音BGMをONにしました（YouTubeを開かず集中できます）');
    } catch {
      showToast('このブラウザでは環境音を再生できませんでした');
    }
  };

  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const handleShareProudProgress = async () => {
    const mins = Math.max(1, Math.floor(studySeconds / 60));
    const cleared = state?.wrongBank.filter((w) => w.resolved).length || 0;
    const text = `【丸つけ先生 がんばり報告✨】\n${state?.settings.studentName || '生徒'}さんが今日 ${
      studySeconds >= 60 ? `${mins}分間集中して` : ''
    }勉強に取り組みました！（今週の達成 ${gradedDaysCount}/7日・苦手撃破 ${cleared}問）ぜひ褒めてあげてください！`;
    if (navigator.share) {
      try {
        await navigator.share({ title: '丸つけ先生 がんばり報告', text });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('がんばり報告文をコピーしました！LINE等で親に送れます✨');
    } catch {
      showToast(text);
    }
  };

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setStudySeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const gradedDaysCount = state ? state.weeklyPrints.filter((p) => p.status === '採点済み').length : 0;
  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  if (showLandingSite) {
    return (
      <DownloadLandingSite
        onOpenWebApp={() => {
          sessionStorage.setItem('marutsuke_web_entered', '1');
          if (window.location.pathname !== '/') {
            window.history.replaceState({}, '', '/');
          }
          setShowLandingSite(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen text-stone-800 flex flex-col">
      {/* トースト通知（モーダルより前面に表示） */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-[120] bg-stone-900 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2">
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
      <header className="no-print liquid-header bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#E63946] text-white flex items-center justify-center font-maru font-bold text-xl shadow-xs">
                丸
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-stone-900 font-maru leading-tight flex items-center gap-2">
                  丸つけ先生
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                      access.tier === 'pro'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-stone-100 text-stone-600 border border-stone-200'
                    }`}
                  >
                    {!appEnv.isNativeIOS
                      ? 'Web版・全機能無料'
                      : FREE_DEMO_MODE
                      ? '全機能無料'
                      : access.tier === 'pro'
                      ? access.isAdvance
                        ? 'アドバンス'
                        : 'プレミアム'
                      : '無料版'}
                  </span>
                </h1>
                <p className="text-xs text-stone-500">
                  {state.settings.targetPrefecture || '秋田県'}高校入試・模試連動 ／ {state.settings.grade}（{state.settings.difficulty}）
                </p>
              </div>
            </div>

            <div className="md:hidden flex items-center gap-1.5">
              {!appEnv.isApp && (
                <button
                  type="button"
                  onClick={() => setShowLandingSite(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#E63946] text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  アプリDL
                </button>
              )}
              <button
                onClick={() => setAccountModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-[#E63946]" />
                {(state.user?.isGuest || state.user?.id === 'guest') ? (appEnv.isNativeIOS ? 'ログイン/プラン' : 'ログイン') : state.user?.displayName}
              </button>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2">
            <nav className="flex flex-wrap gap-1.5">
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
                        ? 'bg-[#E63946] text-white shadow-xs'
                        : 'text-stone-600 hover:bg-stone-100/80'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                    {typeof t.badge === 'number' && t.badge > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          active ? 'bg-white text-[#E63946]' : 'bg-rose-100 text-[#E63946]'
                        }`}
                      >
                        {t.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {!appEnv.isApp && (
              <button
                type="button"
                onClick={() => setShowLandingSite(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-[#E63946] cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>スマホアプリ</span>
              </button>
            )}

            <button
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-bold text-stone-800 cursor-pointer shrink-0"
            >
              {access.tier === 'pro' ? (
                <Crown className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <User className="w-3.5 h-3.5 text-[#E63946]" />
              )}
              <span>
                {(state.user?.isGuest || state.user?.id === 'guest') ? 'アカウント・プラン' : state.user?.displayName}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ブラウザ無料版バナー（アプリ版をおすすめ） */}
      <div className="no-print bg-white/85 backdrop-blur-xs border-b border-stone-200/80 px-4 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-[#E63946] font-bold border border-rose-200">
              今週の達成 {gradedDaysCount}/7日
            </span>
            {(() => {
              const g = state.aiGauge ?? {
                remainingPercent: 100,
                usedPoints: 0,
                maxPoints: access.tier === 'pro' ? (access.isAdvance ? 300 : 600) : 100,
                tierMultiplier: access.tier === 'pro' ? (access.isAdvance ? 3 : 6) : 1,
                tierLabel: access.tier === 'pro' ? (access.isAdvance ? 'アドバンス（3倍）' : 'Pro（6倍）') : '無料（1倍）',
                resetAt: '',
                daysUntilReset: 7,
              };
              const isEmpty = g.remainingPercent <= 0;
              const isLow = !isEmpty && g.remainingPercent < 30;
              return (
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(true)}
                  title={`7日ごとに100%回復（あと${g.daysUntilReset}日）`}
                  className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full font-bold border cursor-pointer transition ${
                    isEmpty
                      ? 'bg-stone-100 text-stone-700 border-stone-300'
                      : isLow
                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                      : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  <span>⚡ AI {g.remainingPercent}%</span>
                  <span className="w-14 h-2 rounded-full bg-white/90 border border-black/10 overflow-hidden inline-block">
                    <span
                      className={`block h-full transition-all duration-300 ${
                        isEmpty ? 'bg-stone-400' : isLow ? 'bg-amber-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${g.remainingPercent}%` }}
                    />
                  </span>
                  <span className="text-[10px] opacity-80">
                    {isEmpty ? '0%消費モード' : `${g.tierLabel}・あと${g.daysUntilReset}日回復`}
                  </span>
                </button>
              );
            })()}
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold border cursor-pointer transition ${
                timerRunning
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <span>{timerRunning ? '⏸ 集中タイマー' : '▶ 集中タイマー'}</span>
              <span className="font-mono">{formatTimer(studySeconds)}</span>
            </button>
            {studySeconds > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setStudySeconds(0);
                }}
                className="text-[11px] text-stone-500 hover:text-stone-800 underline cursor-pointer"
              >
                リセット
              </button>
            )}
            <button
              type="button"
              onClick={toggleAmbientSound}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border cursor-pointer transition ${
                ambientOn
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>{ambientOn ? '雨音BGM ON' : '集中BGM'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareProudProgress}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>親に自慢報告</span>
            </button>
          </div>

          {access.tier === 'free' && !freeBannerDismissed && (
            <div className="flex items-center gap-2">
              <span className="text-stone-600 hidden sm:inline">
                スタンダード（無料・1日5問）
              </span>
              <button
                onClick={() => setAccountModalOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-[#E63946] text-white font-bold hover:bg-rose-700 cursor-pointer"
              >
                プラン変更・コード入力
              </button>
              <button
                onClick={() => setFreeBannerDismissed(true)}
                className="p-0.5 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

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

        {activeTab === 'bookshelf' && (
          <BookshelfTab grade={state.settings.grade} onNotify={showToast} />
        )}

        {activeTab === 'understanding' && (
          <UnderstandingTestTab
            grade={state.settings.grade}
            difficulty={state.settings.difficulty}
            maxQuestions={access.tier === 'pro' ? (access.isAdvance ? 10 : 20) : 5}
            onSyncedResult={({ wrongBank, schoolNotes, lastAdvice }) =>
              setState((prev) =>
                prev
                  ? {
                      ...prev,
                      wrongBank,
                      schoolNotes,
                      lastAdvice: lastAdvice !== undefined ? lastAdvice : prev.lastAdvice,
                    }
                  : prev
              )
            }
            onNotify={showToast}
          />
        )}

        {activeTab === 'wrong' && (
          <WrongBookTab
            wrongBank={state.wrongBank}
            settings={state.settings}
            onResolve={handleResolveWrong}
            onOpenSimilar={(p) =>
              requireProFeature('その場類題ジェネレーター', () => setSimilarTarget(p))
            }
            onOpenChat={(ctx) =>
              requireProFeature('赤ペン先生に即質問', () => setChatTarget(ctx))
            }
          />
        )}

        {activeTab === 'report' && (
          <MonthlyReportTab
            settings={state.settings}
            onGoToReviewPrint={() => setActiveTab('wrong')}
            onNotify={showToast}
            refreshKey={`${state.weeklyPrints
              .map((p) => `${p.id}:${p.status}:${p.gradedAt || ''}:${(p.gradingResults || []).map((r) => r.mark).join('')}`)
              .join('|')}::${state.wrongBank.length}::${state.schoolNotes.length}`}
          />
        )}

        {activeTab === 'advice' && (
          <AdviceTab
            advice={state.lastAdvice}
            settings={state.settings}
            loading={adviceLoading}
            onRefreshAdvice={handleRefreshAdvice}
            onSelectPrefecture={(prefName) => {
              handleSaveSettings({ ...state.settings, targetPrefecture: prefName });
              showToast(`対策地域を「${prefName}」に変更しました！`);
            }}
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
            maxDailyProblems={access.maxDailyProblems}
            onOpenPlanModal={() => setAccountModalOpen(true)}
            onSaveSettings={handleSaveSettings}
            onTestReminder={() => triggerReminder(state.settings)}
          />
        )}
      </main>

      {gradingTarget && (
        <GradingModal
          print={gradingTarget}
          hasApiKey={Boolean(state.settings.hasGeminiApiKey || state.settings.geminiApiKey)}
          persona={state.settings.teacherPersona || 'gentle'}
          onClose={() => setGradingTarget(null)}
          onSubmitGrade={handleSubmitGrade}
          onOverrideMark={handleOverrideMark}
          onRecheckItem={handleRecheckItem}
          onOpenChat={(ctx) =>
            requireProFeature('赤ペン先生に即質問', () => setChatTarget(ctx))
          }
          onOpenSimilar={(p) =>
            requireProFeature('その場類題ジェネレーター', () => setSimilarTarget(p))
          }
        />
      )}

      {accountModalOpen && (
        <AccountPlanModal
          user={state.user}
          access={access}
          onClose={() => setAccountModalOpen(false)}
          onReloadState={reloadState}
          onNotify={showToast}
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

      {/* 公開用フッター（利用規約・プライバシーポリシー） */}
      <footer className="no-print mt-auto border-t border-stone-200/80 bg-white/70 backdrop-blur-xs py-4 px-4 pb-20 md:pb-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <span>© 2026 丸つけ先生（秋田県高校入試・模試対策 AI学習プリント）</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-stone-800 underline cursor-pointer">
              利用規約
            </button>
            <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-stone-800 underline cursor-pointer">
              プライバシーポリシー
            </button>
          </div>
        </div>
      </footer>

      {legalModal && (
        <div className="no-print fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900">
                {legalModal === 'terms' ? '利用規約' : 'プライバシーポリシー'}
              </h3>
              <button onClick={() => setLegalModal(null)} className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-stone-600 leading-relaxed space-y-2 max-h-72 overflow-y-auto">
              {legalModal === 'terms' ? (
                <>
                  <p>1. 本サービス「丸つけ先生」は、小中学生の家庭学習・入試対策を支援する学習ツールです。</p>
                  <p>2. AIによる採点・解説は学習支援を目的としており、最終的な確認は学校の教材や解答書とあわせてご活用ください。</p>
                  <p>3. Web版はすべての機能を無料でご利用いただけます。iOSアプリ版では、7日短期パス（¥250・非更新型）・アドバンス（月額¥480）・プレミアム（月額¥780／年額¥7,800）をAppleのApp内課金（StoreKit）で提供しています。</p>
                </>
              ) : (
                <>
                  <p>1. 登録された学習履歴・ノート・APIキーは暗号化または端末内安全領域（Keychain等）で保護され、第三者に販売・共有されることはありません。</p>
                  <p>2. 採点のためにアップロードされた画像は、AI採点処理にのみ使用されます。</p>
                  <p>3. ユーザーは設定画面からいつでもAPIキーの削除やアカウントの切り替えを行えます。</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* モバイル用ボトムナビゲーション */}
      <nav className="no-print liquid-bottom-dock md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-7">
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
