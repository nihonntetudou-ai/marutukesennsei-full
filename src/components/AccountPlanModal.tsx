import React, { useState } from 'react';
import {
  X,
  User,
  LogIn,
  UserPlus,
  LogOut,
  Crown,
  Smartphone,
  Check,
  Sparkles,
  Server,
  Lock,
  Users,
  Heart,
} from 'lucide-react';
import { AccountRole, BillingCycle, PlanId, UserAccount } from '../types';
import { detectAppEnvironment, EffectiveAccess, PLANS } from '../plans';
import {
  FamilySummaryData,
  fetchFamilySummary,
  generateFamilyCode,
  getApiServerUrl,
  linkWithFamilyCode,
  loginAccount,
  loginWithOAuth,
  logoutAccount,
  registerAccount,
  sendGuardianCheer,
  setApiServerUrl,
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
  teacher: '個人塾の講師',
};

export const AccountPlanModal: React.FC<AccountPlanModalProps> = ({
  user,
  access,
  onClose,
  onReloadState,
  onNotify,
}) => {
  const [section, setSection] = useState<'plan' | 'account' | 'xcode'>('plan');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [role, setRole] = useState<AccountRole>(user?.role || 'student');
  const [serverUrl, setServerUrl] = useState(getApiServerUrl());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showApplePay, setShowApplePay] = useState(false);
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

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (authMode === 'register') {
        await registerAccount({ username, password, displayName: displayName || username, role });
        onNotify('新しいアカウントを作成してログインしました！');
      } else {
        await loginAccount({ username, password });
        onNotify('ログインしました！');
      }
      await onReloadState();
      setUsername('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    await onReloadState();
    onNotify('ゲストアカウントに戻りました');
  };

  const handleSaveProfile = async () => {
    setBusy(true);
    try {
      await updateAccountProfile({ displayName, role });
      await onReloadState();
      onNotify('プロフィールを更新しました');
    } finally {
      setBusy(false);
    }
  };

  const handleApplePayContract = async (cycle: BillingCycle) => {
    await updateAccountPlan('app_pro', cycle);
    await onReloadState();
    const label =
      cycle === 'pass_7d'
        ? '7日短期パス ¥250'
        : cycle === 'yearly'
        ? '年額 ¥7,800'
        : '月額 ¥780';
    onNotify(`Apple Pay でのアプリ版プレミアム（${label}）手続きが完了しました！`);
  };

  const handleDowngradeFree = async () => {
    setBusy(true);
    try {
      await updateAccountPlan('free');
      await onReloadState();
      onNotify('無料プランに戻しました');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveServerUrl = async () => {
    setApiServerUrl(serverUrl);
    onNotify('サーバー接続先URLを保存しました');
    await onReloadState();
  };

  return (
    <div className="no-print fixed inset-0 z-[70] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200">
        {/* ヘッダー */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-stone-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <div className="text-xs font-bold text-[#E63946] flex items-center gap-1">
              <Crown className="w-3.5 h-3.5" />
              {access.reasonLabel}
            </div>
            <h3 className="text-lg font-bold text-stone-900 font-maru">
              アカウント・プラン・iOSアプリ（Xcode）設定
            </h3>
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
            プラン（ブラウザ無料 / アプリ版）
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
            アカウント設定（{isGuest ? 'ゲスト' : user?.displayName}）
          </button>
          <button
            onClick={() => setSection('xcode')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              section === 'xcode'
                ? 'bg-[#E63946] text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            Xcode / iOSアプリ接続
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* ========== プラン画面 ========== */}
          {section === 'plan' && (
            <div className="space-y-5">
              <div className="bg-gradient-to-r from-rose-50 via-amber-50 to-sky-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
                <div className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#E63946]" />
                  ブラウザは「無料版のみ」・iPhoneアプリ版でプレミアム契約に対応！
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">
                  通常のWebブラウザでは<strong>無料版（1日5問まで）</strong>のみ利用できます。
                  iPhoneアプリ版（Xcodeビルド）から開くと、アプリ内で<strong>Apple Pay</strong>から短期パス・プレミアム契約ができます。
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {(['free', 'app_pro'] as PlanId[]).map((pid) => {
                  const p = PLANS[pid];
                  const isEffectiveFree = access.tier === 'free' && pid === 'free';
                  const isEffectivePro = access.tier === 'pro' && pid === 'app_pro';
                  const isActiveCard = isEffectiveFree || isEffectivePro;

                  return (
                    <div
                      key={pid}
                      className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                        isActiveCard
                          ? 'border-[#E63946] bg-rose-50/40 ring-2 ring-[#E63946]/20'
                          : 'border-stone-200 bg-white'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-stone-900 text-white">
                            {p.badge}
                          </span>
                          {isActiveCard && (
                            <span className="text-[11px] font-bold text-[#E63946]">
                              現在利用中
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-base text-stone-900">{p.name}</h4>
                        <div className="text-xs font-bold text-amber-700">{p.priceLabel}</div>
                        <p className="text-xs text-stone-500 leading-relaxed">{p.description}</p>
                        <ul className="space-y-1.5 pt-2">
                          {p.features.map((f) => (
                            <li key={f} className="flex items-start gap-1.5 text-xs text-stone-700">
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {pid === 'free' ? (
                        isEffectivePro ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleDowngradeFree}
                            className="w-full py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-100 cursor-pointer"
                          >
                            無料プランに戻す
                          </button>
                        ) : (
                          <div className="w-full py-2.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold text-center">
                            現在ご利用中（無料版）
                          </div>
                        )
                      ) : env.isApp ? (
                        isEffectivePro ? (
                          <div className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold text-center">
                             Pay で契約済み（利用中）
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowApplePay(true)}
                            className="w-full py-3 rounded-xl bg-black text-white text-sm font-bold hover:bg-stone-900 transition shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <span> Pay</span>
                            <span>で契約する</span>
                          </button>
                        )
                      ) : (
                        <div className="w-full py-2.5 px-3 rounded-xl bg-stone-100 border border-stone-200 text-stone-500 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          ブラウザでは選択不可（iOSアプリ限定）
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========== アカウント設定画面 ========== */}
          {section === 'account' && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-stone-200 p-5 space-y-4 bg-stone-50/60">
                <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <User className="w-4 h-4 text-[#E63946]" />
                  現在のアカウント情報
                </h4>
                <div className="text-xs text-stone-600 space-y-1">
                  <div>
                    ID：<strong>{user?.username || 'guest'}</strong>
                  </div>
                  <div>
                    利用形態：<strong>{access.reasonLabel}</strong>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    表示名（プリント印字名）
                  </label>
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

              <form
                onSubmit={handleAuthSubmit}
                className="rounded-2xl border border-stone-200 p-5 space-y-3 bg-white"
              >
                <div className="space-y-2 pb-2 border-b border-stone-200">
                  <div className="text-[11px] font-bold text-stone-500">ワンタップでかんたんログイン</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setError('');
                        try {
                          await loginWithOAuth({ provider: 'apple', role });
                          await onReloadState();
                          onNotify('Apple IDでサインインしました！');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Appleログインエラー');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="py-2.5 px-3 rounded-xl bg-black text-white text-xs font-bold hover:bg-stone-900 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span></span>
                      <span>Appleでサインイン</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setError('');
                        try {
                          await loginWithOAuth({ provider: 'google', role });
                          await onReloadState();
                          onNotify('Googleアカウントでログインしました！');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Googleログインエラー');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="py-2.5 px-3 rounded-xl bg-white border border-stone-300 text-stone-800 text-xs font-bold hover:bg-stone-50 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span className="font-extrabold text-blue-600">G</span>
                      <span>Googleでログイン</span>
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 bg-stone-100 p-1 rounded-xl text-xs font-bold">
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
                </div>

                {error && (
                  <div className="text-xs text-[#E63946] bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    ユーザーID（半角英数字など）
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="例：taro2026"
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
                      placeholder="例：たろう"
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
                  {authMode === 'register' ? 'アカウントを作成して始める' : 'ログインする'}
                </button>
              </form>

              {/* ========== 保護者連携パネル（暗号化コード方式） ========== */}
              <div className="md:col-span-2 rounded-2xl border border-stone-200 p-5 space-y-4 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#E63946]" />
                    保護者との安全連携（学習状況・ノート・まちがい共有）
                  </h4>
                  <span className="text-[11px] text-stone-500">暗号化通信・いつでも解除可能</span>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {/* 生徒側：連携コード発行 */}
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2.5">
                    <div className="text-xs font-bold text-stone-800">生徒側：保護者用コードを発行</div>
                    <p className="text-[11px] text-stone-500">
                      保護者の端末で下のコードを入力すると、今週の達成率・まちがい集・ノートを共有できます。
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await generateFamilyCode();
                          setFamilyCode(res.code);
                          onNotify('保護者連携コードを発行しました！');
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : '発行エラー');
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 cursor-pointer"
                    >
                      8桁の連携コードを発行
                    </button>
                    {familyCode && (
                      <div className="p-2.5 rounded-lg bg-white border border-rose-200 text-center font-mono text-base font-extrabold text-[#E63946] tracking-wider">
                        {familyCode}
                      </div>
                    )}
                  </div>

                  {/* 保護者側：コード入力 & 連携中サマリー */}
                  <div className="rounded-xl bg-rose-50/40 border border-rose-200/70 p-4 space-y-2.5">
                    <div className="text-xs font-bold text-stone-800">保護者側：コードで連携・学習を確認</div>
                    {!familySummary?.linked ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inputFamilyCode}
                          onChange={(e) => setInputFamilyCode(e.target.value)}
                          placeholder="例: MR-1234-ABCD"
                          className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await linkWithFamilyCode(inputFamilyCode);
                              const sum = await fetchFamilySummary();
                              setFamilySummary(sum);
                              onNotify('生徒アカウントと連携しました！');
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : '連携エラー');
                            }
                          }}
                          className="px-3 py-2 rounded-xl bg-[#E63946] text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
                        >
                          連携する
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-stone-900">
                            連携中：{familySummary.studentName}（{familySummary.grade}）
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await unlinkFamily();
                              setFamilySummary({ linked: false });
                              onNotify('保護者連携を解除しました');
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
                            placeholder="応援メッセージを送る..."
                            className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await sendGuardianCheer(cheerInput);
                              onNotify('応援メッセージを送りました！');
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
          )}

          {/* ========== Xcode / iOSアプリ接続 ========== */}
          {section === 'xcode' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-stone-200 p-5 space-y-3 bg-stone-50">
                <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#E63946]" />
                  XcodeでiPhoneネイティブアプリとして起動・Apple Pay契約する手順
                </h4>
                <ol className="text-xs text-stone-700 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    <code>ios/App/App.xcodeproj</code> を Xcode で開きます。
                  </li>
                  <li>
                    XcodeでiPhoneシミュレータまたは実機を選び、▶（Run）ボタンでアプリを起動します。
                  </li>
                  <li>
                    iPhoneネイティブアプリからプラン画面を開き、<strong> Pay で契約する</strong> から短期パス・月額・年額を選択できます。
                  </li>
                </ol>
              </div>

              <div className="rounded-2xl border border-stone-200 p-5 space-y-3">
                <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Server className="w-4 h-4 text-stone-600" />
                  iOSアプリからの接続先サーバーURL（実機テスト用）
                </h4>
                <p className="text-xs text-stone-500">
                  シミュレータでは <code>http://localhost:3001</code>、iPhone実機では同じWi-Fi内のMacのIP（例：<code>http://192.168.1.10:3001</code>）を入力してください。
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={serverUrl}
                    onChange={(e) => setServerUrl(e.target.value)}
                    placeholder="http://localhost:3001"
                    className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSaveServerUrl}
                    className="px-4 py-2 rounded-xl bg-stone-800 text-white text-xs font-bold hover:bg-stone-900 cursor-pointer"
                  >
                    保存
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {showApplePay && (
        <ApplePaySheet
          planName={PLANS.app_pro.name}
          onConfirm={handleApplePayContract}
          onClose={() => setShowApplePay(false)}
        />
      )}
    </div>
  );
};
