import React, { useState } from 'react';
import {
  X,
  User,
  LogIn,
  UserPlus,
  LogOut,
  Crown,
  Check,
  ShieldCheck,
  Ticket,
  Users,
  Heart,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { AccountRole, BillingCycle, UserAccount } from '../types';
import { ADVANCE_PLAN, detectAppEnvironment, EffectiveAccess, PLANS } from '../plans';
import {
  FamilySummaryData,
  fetchFamilySummary,
  generateFamilyCode,
  linkWithFamilyCode,
  loginAccount,
  loginWithOAuth,
  logoutAccount,
  redeemDeveloperCode,
  registerAccount,
  sendGuardianCheer,
  subscribePlan,
  unlinkFamily,
  updateAccountPlan,
  updateAccountProfile,
} from '../api';
import { ApplePaySheet } from './ApplePaySheet';

interface AccountPlanModalProps {
  user?: UserAccount;
  access: EffectiveAccess;
  onClose: () => void;
  onReloadState: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const ROLE_LABELS: Record<AccountRole, string> = {
  student: '生徒（自分で勉強）',
  parent: '保護者（見守り）',
  teacher: '講師',
};

const CYCLE_SUMMARY: Record<BillingCycle, { name: string; price: string; desc: string }> = {
  pass_7d: {
    name: 'プレミアム 7日短期パス',
    price: '¥250（買い切り）',
    desc: '7日間、1日最大1,000問・丸つけ無制限・AI採点など全機能を利用できます。',
  },
  advance: {
    name: 'アドバンスプラン',
    price: '月額 ¥480',
    desc: '1日30問・丸つけ1日15回・AI画像採点・途中式診断・先生チャット・グラフ共有が使えます。',
  },
  monthly: {
    name: 'プレミアム月額プラン',
    price: '月額 ¥780',
    desc: '1日最大1,000問・丸つけ無制限・理解度テスト20問など全機能を無制限に利用できます。',
  },
  yearly: {
    name: 'プレミアム年額プラン',
    price: '年額 ¥7,800（2ヶ月分おトク）',
    desc: '1年間ずっと全機能を無制限に利用できる一番おトクなプランです。',
  },
};

const GoogleLogoSvg: React.FC = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v2.98h3.86c2.26-2.09 3.56-5.17 3.56-8.8z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.98c-1.08.72-2.45 1.16-4.07 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.31c-.24-.72-.38-1.49-.38-2.31s.14-1.59.38-2.31V6.6H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.4l3.99-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.6l3.99 3.09c.95-2.85 3.6-4.94 6.72-4.94z"
    />
  </svg>
);

const AppleLogoSvg: React.FC = () => (
  <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
  </svg>
);

export const AccountPlanModal: React.FC<AccountPlanModalProps> = ({
  user,
  access,
  onClose,
  onReloadState,
  onNotify,
}) => {
  const [section, setSection] = useState<'plan' | 'account'>('plan');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [role, setRole] = useState<AccountRole>(user?.role || 'student');
  const [error, setError] = useState('');
  const [planError, setPlanError] = useState('');
  const [loginRequiredPrompt, setLoginRequiredPrompt] = useState<string>('');
  const [pendingCycle, setPendingCycle] = useState<BillingCycle | null>(null);
  const [confirmCycle, setConfirmCycle] = useState<BillingCycle | null>(null);
  const [oauthDialog, setOauthDialog] = useState<'apple' | 'google' | null>(null);
  const [oauthEmail, setOauthEmail] = useState('');
  const [oauthName, setOauthName] = useState('');
  const [busy, setBusy] = useState(false);
  const [showApplePay, setShowApplePay] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [selectedPremiumCycle, setSelectedPremiumCycle] = useState<'pass_7d' | 'monthly' | 'yearly'>('monthly');
  const [familyCode, setFamilyCode] = useState('');
  const [inputFamilyCode, setInputFamilyCode] = useState('');
  const [familySummary, setFamilySummary] = useState<FamilySummaryData | null>(null);
  const [cheerInput, setCheerInput] = useState('');

  React.useEffect(() => {
    fetchFamilySummary().then((res) => {
      setFamilySummary(res);
      if (res.cheerMessage) setCheerInput(res.cheerMessage);
    });
  }, [user?.id]);

  const env = detectAppEnvironment();
  const isGuest = !user || user.id === 'guest';

  // ログイン成功後の共通処理（契約途中だった場合は自動でプラン確認画面を開く）
  const afterLoginSuccess = async (msg: string) => {
    await onReloadState();
    setLoginRequiredPrompt('');
    setError('');
    if (pendingCycle) {
      const next = pendingCycle;
      setPendingCycle(null);
      setSection('plan');
      if (env.isApp) {
        setShowApplePay(true);
      } else {
        setConfirmCycle(next);
      }
      onNotify(`${msg} 続けてプラン契約へ進めます！`);
    } else {
      onNotify(msg);
    }
  };

  const requireLoginThen = (cycleOrNull: BillingCycle | null, actionLabel: string) => {
    if (isGuest) {
      setPendingCycle(cycleOrNull);
      setLoginRequiredPrompt(
        `${actionLabel}にはログインが必要です。Apple・Google またはユーザーIDでログインしてください。`
      );
      setSection('account');
      onNotify('契約するにはログインしてください');
      return false;
    }
    return true;
  };

  const handleSelectPlanToSubscribe = (cycle: BillingCycle) => {
    setPlanError('');
    if (!requireLoginThen(cycle, `「${CYCLE_SUMMARY[cycle].name}」の契約`)) {
      return;
    }
    if (env.isApp) {
      setShowApplePay(true);
    } else {
      setConfirmCycle(cycle);
    }
  };

  const handleConfirmSubscription = async () => {
    if (!confirmCycle) return;
    setPlanError('');
    setBusy(true);
    try {
      const res = await subscribePlan(confirmCycle);
      if (res.mode === 'stripe' && res.url) {
        window.location.href = res.url;
        return;
      }
      await onReloadState();
      setConfirmCycle(null);
      onNotify(res.message || 'プランの契約が完了しました！');
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : '契約手続きに失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const openOAuthSheet = (provider: 'apple' | 'google') => {
    setError('');
    const savedEmail = localStorage.getItem(`marutsuke_oauth_email_${provider}`) || '';
    const savedName = localStorage.getItem(`marutsuke_oauth_name_${provider}`) || '';
    setOauthEmail(savedEmail);
    setOauthName(savedName);
    setOauthDialog(provider);
  };

  const handleOAuthConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthDialog) return;
    const cleanMail = oauthEmail.trim().toLowerCase();
    if (!cleanMail || !cleanMail.includes('@')) {
      setError('メールアドレス（Apple ID / Gmailなど）を正しく入力してください');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const provider = oauthDialog;
      localStorage.setItem(`marutsuke_oauth_email_${provider}`, cleanMail);
      if (oauthName.trim()) {
        localStorage.setItem(`marutsuke_oauth_name_${provider}`, oauthName.trim());
      }
      await loginWithOAuth({
        provider,
        email: cleanMail,
        displayName: oauthName.trim() || cleanMail.split('@')[0],
        role,
      });
      setOauthDialog(null);
      await afterLoginSuccess(
        provider === 'apple' ? 'Appleアカウントでログインしました！' : 'Googleアカウントでログインしました！'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ログインに失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (authMode === 'register') {
        await registerAccount({ username, password, displayName: displayName || username, role });
        setUsername('');
        setPassword('');
        await afterLoginSuccess('アカウントを作成してログインしました！');
      } else {
        await loginAccount({ username, password });
        setUsername('');
        setPassword('');
        await afterLoginSuccess('ログインしました！');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    await onReloadState();
    onNotify('ログアウトしました');
  };

  const handleSaveProfile = async () => {
    setBusy(true);
    try {
      await updateAccountProfile({ displayName, role });
      await onReloadState();
      onNotify('プロフィールを保存しました');
    } finally {
      setBusy(false);
    }
  };

  const handleApplePayContract = async (cycle: BillingCycle) => {
    await updateAccountPlan('app_pro', cycle);
    await onReloadState();
    onNotify(`${CYCLE_SUMMARY[cycle].name} を契約しました！`);
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    if (!requireLoginThen(null, '開発者コードの適用')) {
      return;
    }
    setPlanError('');
    setPromoBusy(true);
    try {
      const res = await redeemDeveloperCode(promoCode.trim());
      await onReloadState();
      setPromoCode('');
      onNotify(res.message);
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'コードが正しくありません');
    } finally {
      setPromoBusy(false);
    }
  };

  const handleDowngradeFree = async () => {
    setBusy(true);
    try {
      await updateAccountPlan('free');
      await onReloadState();
      onNotify('スタンダード（無料）に変更しました');
    } finally {
      setBusy(false);
    }
  };

  const isFreeActive = access.tier === 'free';
  const isAdvanceActive = access.tier === 'pro' && access.isAdvance;
  const isPremiumActive = access.tier === 'pro' && !access.isAdvance;

  return (
    <div className="no-print fixed inset-0 z-[70] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200">
        {/* ヘッダー */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-stone-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <div className="text-xs font-bold text-[#E63946] flex items-center gap-1">
              <Crown className="w-3.5 h-3.5" />
              {isGuest ? '未ログイン（ゲスト）' : `${user?.displayName} さんでログイン中`} ／ {access.reasonLabel}
            </div>
            <h3 className="text-lg font-bold text-stone-900 font-maru">アカウント・プラン契約</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* タブ切替 */}
        <div className="px-6 pt-4 flex flex-wrap gap-2 border-b border-stone-100 pb-3">
          <button
            onClick={() => setSection('plan')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              section === 'plan'
                ? 'bg-[#E63946] text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            <Crown className="w-4 h-4" />
            プラン契約
          </button>
          <button
            onClick={() => setSection('account')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              section === 'account'
                ? 'bg-[#E63946] text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            <User className="w-4 h-4" />
            {isGuest ? 'ログイン / 新規作成（Apple・Google対応）' : `アカウント設定（${user?.displayName}）`}
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* ========== プラン画面 ========== */}
          {section === 'plan' && (
            <div className="space-y-5">
              {isGuest && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      プランを契約するにはログインが必要です（ボタンを押すとApple・Google等のログイン画面が開きます）。
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('account')}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 cursor-pointer shrink-0"
                  >
                    先にログインする
                  </button>
                </div>
              )}

              {planError && (
                <div className="text-xs text-[#E63946] bg-rose-50 border border-rose-200 rounded-xl p-3 font-medium">
                  {planError}
                </div>
              )}

              <div className="grid md:grid-cols-3 gap-4">
                {/* スタンダード（無料） */}
                <div
                  className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                    isFreeActive
                      ? 'border-[#E63946] bg-rose-50/40 ring-2 ring-[#E63946]/15'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-700">
                        {PLANS.free.badge}
                      </span>
                      {isFreeActive && <span className="text-[11px] font-bold text-[#E63946]">利用中</span>}
                    </div>
                    <h4 className="font-bold text-base text-stone-900">{PLANS.free.name}</h4>
                    <div className="text-lg font-extrabold text-stone-900">{PLANS.free.priceLabel}</div>
                    <p className="text-xs text-stone-500">{PLANS.free.description}</p>
                    <ul className="space-y-1.5 pt-2">
                      {PLANS.free.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5 text-xs text-stone-700">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isFreeActive ? (
                    <div className="w-full py-2.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold text-center">
                      現在のプラン
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDowngradeFree}
                      className="w-full py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-100 cursor-pointer"
                    >
                      無料プランに戻す
                    </button>
                  )}
                </div>

                {/* アドバンス（月額 ¥480） */}
                <div
                  className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                    isAdvanceActive
                      ? 'border-sky-600 bg-sky-50/50 ring-2 ring-sky-500/20'
                      : 'border-sky-200 bg-sky-50/20'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-sky-600 text-white">
                        {ADVANCE_PLAN.badge}
                      </span>
                      {isAdvanceActive && <span className="text-[11px] font-bold text-sky-700">契約中</span>}
                    </div>
                    <h4 className="font-bold text-base text-stone-900">{ADVANCE_PLAN.name}</h4>
                    <div className="text-lg font-extrabold text-sky-700">{ADVANCE_PLAN.priceLabel}</div>
                    <p className="text-xs text-stone-500">{ADVANCE_PLAN.description}</p>
                    <ul className="space-y-1.5 pt-2">
                      {ADVANCE_PLAN.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5 text-xs text-stone-700">
                          <Check className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isAdvanceActive ? (
                    <div className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-xs font-bold text-center">
                      現在ご契約中
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSelectPlanToSubscribe('advance')}
                      className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                    >
                      {isGuest ? 'ログインして契約する' : 'アドバンスを契約する'}
                    </button>
                  )}
                </div>

                {/* プレミアム */}
                <div
                  className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                    isPremiumActive
                      ? 'border-[#E63946] bg-rose-50/40 ring-2 ring-[#E63946]/20'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-stone-900 text-white">
                        {PLANS.app_pro.badge}
                      </span>
                      {isPremiumActive && <span className="text-[11px] font-bold text-[#E63946]">契約中</span>}
                    </div>
                    <h4 className="font-bold text-base text-stone-900">{PLANS.app_pro.name}</h4>
                    <div className="text-xs font-extrabold text-amber-700">{PLANS.app_pro.priceLabel}</div>
                    <p className="text-xs text-stone-500">{PLANS.app_pro.description}</p>
                    <ul className="space-y-1.5 pt-2">
                      {PLANS.app_pro.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5 text-xs text-stone-700">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isPremiumActive ? (
                    <div className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold text-center">
                      現在ご契約中
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { id: 'pass_7d' as const, label: '7日 ¥250' },
                          { id: 'monthly' as const, label: '月額 ¥780' },
                          { id: 'yearly' as const, label: '年額 ¥7,800' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedPremiumCycle(opt.id)}
                            className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              selectedPremiumCycle === opt.id
                                ? 'bg-stone-900 text-white border-stone-900'
                                : 'bg-stone-50 text-stone-700 border-stone-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectPlanToSubscribe(selectedPremiumCycle)}
                        className="w-full py-2.5 rounded-xl bg-[#E63946] text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                      >
                        {isGuest ? 'ログインして契約する' : 'プレミアムを契約する'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* 開発者コード入力 */}
              <form
                onSubmit={handleRedeemCode}
                className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex items-center gap-2 shrink-0">
                  <Ticket className="w-4 h-4 text-amber-700" />
                  <span className="text-xs font-bold text-stone-900">開発者コード（月額プラン無料）</span>
                </div>
                <div className="flex-1 flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder={isGuest ? '先にログインしてからコードを入力' : 'コードを入力'}
                    className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={promoBusy || !promoCode.trim()}
                    className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {promoBusy ? '確認中...' : isGuest ? 'ログインして適用' : '適用する'}
                  </button>
                </div>
              </form>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>契約情報はログインアカウントに暗号化紐づけされ、スマホ・PCどちらからでも引き継げます</span>
              </div>
            </div>
          )}

          {/* ========== アカウント・ログイン・保護者連携 ========== */}
          {section === 'account' && (
            <div className="space-y-5">
              {loginRequiredPrompt && isGuest && (
                <div className="rounded-2xl bg-rose-50 border-2 border-[#E63946] p-4 flex items-center gap-3">
                  <Lock className="w-5 h-5 text-[#E63946] shrink-0" />
                  <div className="text-xs font-bold text-stone-900 leading-relaxed">
                    <span className="text-[#E63946] block text-sm">ログインしてください</span>
                    {loginRequiredPrompt}
                  </div>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-6">
                {/* Apple / Google & ID ログインカード */}
                <form
                  onSubmit={handleAuthSubmit}
                  className="rounded-2xl border border-stone-200 p-5 space-y-4 bg-white shadow-2xs"
                >
                  <div className="space-y-2.5 pb-3 border-b border-stone-200">
                    <div className="text-xs font-extrabold text-stone-800">
                      Apple / Google でかんたんログイン
                    </div>
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openOAuthSheet('apple')}
                        className="w-full py-3 px-4 rounded-xl bg-black text-white text-xs font-bold hover:bg-stone-900 cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                      >
                        <AppleLogoSvg />
                        <span>Appleでサインイン</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openOAuthSheet('google')}
                        className="w-full py-3 px-4 rounded-xl bg-white border border-stone-300 text-stone-800 text-xs font-bold hover:bg-stone-50 cursor-pointer flex items-center justify-center gap-2 shadow-2xs"
                      >
                        <GoogleLogoSvg />
                        <span>Googleでログイン</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="text-[11px] font-bold text-stone-500 text-center">
                      または ユーザーID・パスワードでログイン
                    </div>
                    <div className="flex gap-2 bg-stone-100 p-1 rounded-xl text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setAuthMode('login')}
                        className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                          authMode === 'login' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
                        }`}
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        ログイン
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthMode('register')}
                        className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                          authMode === 'register' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        新規アカウント作成
                      </button>
                    </div>

                    {error && (
                      <div className="text-xs text-[#E63946] bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                        {error}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">ユーザーID</label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="taro2026"
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>

                    {authMode === 'register' && (
                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">お名前</label>
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="たろう"
                          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">
                        パスワード（4文字以上）
                      </label>
                      <input
                        type="password"
                        required
                        minLength={4}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2.5 rounded-xl bg-[#E63946] text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
                    >
                      {authMode === 'register' ? 'アカウントを作成してログイン' : 'ログインする'}
                    </button>
                  </div>
                </form>

                {/* 現在のアカウント情報 */}
                <div className="rounded-2xl border border-stone-200 p-5 space-y-4 bg-stone-50/60">
                  <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                    <User className="w-4 h-4 text-[#E63946]" />
                    現在のログイン状態
                  </h4>
                  <div className="text-xs text-stone-600 space-y-1 bg-white rounded-xl p-3 border border-stone-200">
                    <div>
                      状態：<strong>{isGuest ? '未ログイン（ゲスト）' : 'ログイン済み'}</strong>
                    </div>
                    <div>
                      ID：<strong>{user?.username || 'guest'}</strong>
                    </div>
                    <div>
                      契約プラン：<strong>{access.reasonLabel}</strong>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">表示名</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">利用区分</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as AccountRole)}
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                    >
                      {Object.entries(ROLE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSaveProfile}
                      className="flex-1 py-2.5 rounded-xl bg-stone-800 text-white text-xs font-bold hover:bg-stone-900 cursor-pointer"
                    >
                      プロフィール保存
                    </button>
                    {!isGuest && (
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-stone-300 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        ログアウト
                      </button>
                    )}
                  </div>
                </div>

                {/* 保護者連携 */}
                <div className="md:col-span-2 rounded-2xl border border-stone-200 p-5 space-y-4 bg-white">
                  <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#E63946]" />
                    保護者連携
                  </h4>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2.5">
                      <div className="text-xs font-bold text-stone-800">生徒側：連携コードを発行</div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await generateFamilyCode();
                            setFamilyCode(res.code);
                            onNotify('連携コードを発行しました');
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : '発行エラー');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 cursor-pointer"
                      >
                        8桁コードを発行
                      </button>
                      {familyCode && (
                        <div className="p-2.5 rounded-lg bg-white border border-rose-200 text-center font-mono text-base font-extrabold text-[#E63946] tracking-wider">
                          {familyCode}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl bg-rose-50/40 border border-rose-200/70 p-4 space-y-2.5">
                      <div className="text-xs font-bold text-stone-800">保護者側：コードで連携</div>
                      {!familySummary?.linked ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={inputFamilyCode}
                            onChange={(e) => setInputFamilyCode(e.target.value)}
                            placeholder="MR-1234-ABCD"
                            className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-mono"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await linkWithFamilyCode(inputFamilyCode);
                                const sum = await fetchFamilySummary();
                                setFamilySummary(sum);
                                onNotify('連携しました');
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : '連携エラー');
                              }
                            }}
                            className="px-3 py-2 rounded-xl bg-[#E63946] text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
                          >
                            連携
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-stone-900">
                              {familySummary.studentName}（{familySummary.grade}）
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                await unlinkFamily();
                                setFamilySummary({ linked: false });
                                onNotify('連携を解除しました');
                              }}
                              className="text-[11px] text-stone-500 underline cursor-pointer"
                            >
                              解除
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="bg-white rounded-lg p-2 border border-rose-100">
                              <div className="text-[10px] text-stone-500">採点日数</div>
                              <div className="font-extrabold text-stone-900">{familySummary.gradedDays}日</div>
                            </div>
                            <div className="bg-white rounded-lg p-2 border border-rose-100">
                              <div className="text-[10px] text-stone-500">正答率</div>
                              <div className="font-extrabold text-[#E63946]">{familySummary.accuracy}%</div>
                            </div>
                            <div className="bg-white rounded-lg p-2 border border-rose-100">
                              <div className="text-[10px] text-stone-500">未復習</div>
                              <div className="font-extrabold text-stone-900">{familySummary.unresolvedCount}問</div>
                            </div>
                          </div>
                          <div className="flex gap-1.5 pt-1">
                            <input
                              type="text"
                              value={cheerInput}
                              onChange={(e) => setCheerInput(e.target.value)}
                              placeholder="応援メッセージ..."
                              className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await sendGuardianCheer(cheerInput);
                                onNotify('応援メッセージを送りました');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E63946] text-white text-xs font-bold cursor-pointer"
                            >
                              <Heart className="w-3 h-3" />
                              送信
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========== Apple / Google アカウント確認ダイアログ ========== */}
      {oauthDialog && (
        <div className="fixed inset-0 z-[80] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleOAuthConfirm}
            className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-base text-stone-900">
                {oauthDialog === 'apple' ? (
                  <span className="w-7 h-7 rounded-lg bg-black text-white flex items-center justify-center">
                    <AppleLogoSvg />
                  </span>
                ) : (
                  <span className="w-7 h-7 rounded-lg bg-stone-100 flex items-center justify-center">
                    <GoogleLogoSvg />
                  </span>
                )}
                <span>{oauthDialog === 'apple' ? 'Appleでサインイン' : 'Googleでログイン'}</span>
              </div>
              <button
                type="button"
                onClick={() => setOauthDialog(null)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              {oauthDialog === 'apple'
                ? 'Apple IDのメールアドレスを入力すると、専用アカウントでサインインして契約情報を安全に保存します。'
                : 'Googleアカウント（Gmail等）を入力すると、専用アカウントでログインして契約情報を安全に保存します。'}
            </p>

            {error && (
              <div className="text-xs text-[#E63946] bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                {oauthDialog === 'apple' ? 'Apple ID（メールアドレス）' : 'Google メールアドレス'}
              </label>
              <input
                type="email"
                required
                value={oauthEmail}
                onChange={(e) => setOauthEmail(e.target.value)}
                placeholder={oauthDialog === 'apple' ? 'example@icloud.com' : 'example@gmail.com'}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                表示名（任意・プリント印字名）
              </label>
              <input
                type="text"
                value={oauthName}
                onChange={(e) => setOauthName(e.target.value)}
                placeholder="例：たろう"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className={`w-full py-3 rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-2 ${
                oauthDialog === 'apple'
                  ? 'bg-black text-white hover:bg-stone-900'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {oauthDialog === 'apple' ? <AppleLogoSvg /> : <GoogleLogoSvg />}
              <span>{busy ? '認証中...' : 'このアカウントで続行'}</span>
            </button>
          </form>
        </div>
      )}

      {/* ========== ログイン後の契約確認ダイアログ ========== */}
      {confirmCycle && !isGuest && (
        <div className="fixed inset-0 z-[80] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-base text-stone-900 font-maru">
                プラン契約の確認
              </h4>
              <button
                type="button"
                onClick={() => setConfirmCycle(null)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-2">
              <div className="text-xs text-stone-500">
                契約アカウント：<strong className="text-stone-900">{user?.displayName}（{user?.username}）</strong>
              </div>
              <div className="text-base font-extrabold text-stone-900">
                {CYCLE_SUMMARY[confirmCycle].name}
              </div>
              <div className="text-lg font-extrabold text-[#E63946]">
                {CYCLE_SUMMARY[confirmCycle].price}
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                {CYCLE_SUMMARY[confirmCycle].desc}
              </p>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmCycle(null)}
                className="flex-1 py-3 rounded-xl border border-stone-300 text-xs font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmSubscription}
                className="flex-1 py-3 rounded-xl bg-[#E63946] text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{busy ? '手続き中...' : '契約を確定する'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showApplePay && !isGuest && (
        <ApplePaySheet
          planName={PLANS.app_pro.name}
          onConfirm={handleApplePayContract}
          onClose={() => setShowApplePay(false)}
        />
      )}
    </div>
  );
};
