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
  Layers,
} from 'lucide-react';
import { AccountRole, PlanId, UserAccount } from '../types';
import { detectAppEnvironment, EffectiveAccess, PLANS } from '../plans';
import {
  getApiServerUrl,
  loginAccount,
  logoutAccount,
  registerAccount,
  setApiServerUrl,
  updateAccountPlan,
  updateAccountProfile,
} from '../api';

interface AccountPlanModalProps {
  user?: UserAccount;
  access: EffectiveAccess;
  liquidGlassPreview: boolean;
  onToggleLiquidGlassPreview: (v: boolean) => void;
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
  liquidGlassPreview,
  onToggleLiquidGlassPreview,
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

  const handleSelectPlan = async (planId: PlanId) => {
    setBusy(true);
    try {
      await updateAccountPlan(planId);
      await onReloadState();
      onNotify(`プランを「${PLANS[planId].name}」に設定しました`);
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
            プラン＆アプリ特典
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
            Xcode / Liquid Glass設定
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* ========== プラン画面 ========== */}
          {section === 'plan' && (
            <div className="space-y-5">
              <div className="bg-gradient-to-r from-rose-50 via-amber-50 to-sky-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
                <div className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#E63946]" />
                  ブラウザは「無料版」・アプリを入れると「Liquid Glass＋全機能」が解放！
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">
                  通常のWebブラウザからは無料版（1日5問まで・基本採点）としてすぐ試せます。
                  iPhoneにアプリ（XcodeでビルドしたiOSアプリ、またはSafariから「ホーム画面に追加」）を入れると、<strong>Apple Liquid Glassデザイン</strong>になり、1,000問生成・赤ペン質問チャット・類題ジェネレーター・月間成績表分析がすべて解放されます！
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                {(['free', 'app_pro', 'family_pro'] as PlanId[]).map((pid) => {
                  const p = PLANS[pid];
                  const selected = (user?.plan || 'free') === pid;
                  return (
                    <div
                      key={pid}
                      className={`rounded-2xl border p-4 flex flex-col justify-between space-y-4 ${
                        selected
                          ? 'border-[#E63946] bg-rose-50/40 ring-2 ring-[#E63946]/20'
                          : 'border-stone-200 bg-white'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-stone-900 text-white">
                            {p.badge}
                          </span>
                          {selected && (
                            <span className="text-[11px] font-bold text-[#E63946]">
                              選択中のプラン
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

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectPlan(pid)}
                        className={`w-full py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          selected
                            ? 'bg-stone-800 text-white'
                            : 'bg-[#E63946] text-white hover:bg-rose-700'
                        }`}
                      >
                        {selected ? '設定中' : 'このプランを選択'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========== アカウント設定画面 ========== */}
          {section === 'account' && (
            <div className="grid md:grid-cols-2 gap-6">
              {/* 現在のアカウント編集 */}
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
                    現在のプラン：<strong>{PLANS[user?.plan || 'free'].name}</strong>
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

              {/* 新規登録・ログイン */}
              <form
                onSubmit={handleAuthSubmit}
                className="rounded-2xl border border-stone-200 p-5 space-y-3 bg-white"
              >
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
            </div>
          )}

          {/* ========== Xcode / Liquid Glass設定 ========== */}
          {section === 'xcode' && (
            <div className="space-y-5">
              {/* Liquid Glass プレビュー切替 */}
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-bold text-sm text-sky-950 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-sky-600" />
                    Apple Liquid Glass UI（アプリ側デザイン）
                  </div>
                  <p className="text-xs text-sky-900">
                    {env.isApp
                      ? '現在アプリ環境のため Liquid Glass が自動で有効です。'
                      : 'ブラウザ上でもアプリ側の Liquid Glass デザインをプレビューできます。'}
                  </p>
                </div>
                {!env.isApp && (
                  <button
                    type="button"
                    onClick={() => onToggleLiquidGlassPreview(!liquidGlassPreview)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                      liquidGlassPreview
                        ? 'bg-sky-600 text-white'
                        : 'bg-white border border-sky-300 text-sky-900'
                    }`}
                  >
                    {liquidGlassPreview ? 'Liquid Glass プレビュー ON' : 'Liquid Glass を試す'}
                  </button>
                )}
              </div>

              {/* Xcodeプロジェクト利用手順 */}
              <div className="rounded-2xl border border-stone-200 p-5 space-y-3 bg-stone-50">
                <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#E63946]" />
                  XcodeでiOSアプリとして起動・実機インストールする手順
                </h4>
                <ol className="text-xs text-stone-700 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    ターミナルで <code>npm run ios:sync</code>（ビルド＆Xcode同期）を実行するか、
                    <code>ios/App/App.xcodeproj</code> を Xcode で開きます。
                  </li>
                  <li>
                    Xcode上部の実行先で <strong>iPhoneシミュレータ</strong> または USB接続した <strong>自分のiPhone</strong> を選び、▶（Run）ボタンを押します。
                  </li>
                  <li>
                    iOSアプリ側では <strong>Liquid Glass UI</strong> と <strong>全プレミアム機能</strong> が自動で有効になります！
                  </li>
                </ol>
              </div>

              {/* サーバー接続先URL */}
              <div className="rounded-2xl border border-stone-200 p-5 space-y-3">
                <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Server className="w-4 h-4 text-stone-600" />
                  iOSアプリからの接続先サーバーURL（実機テスト用）
                </h4>
                <p className="text-xs text-stone-500">
                  iPhoneシミュレータでは空欄または <code>http://localhost:3001</code>、iPhone実機でテストする場合は同じWi-Fi内のMacのIP（例：<code>http://192.168.1.10:3001</code>）を入力してください。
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
    </div>
  );
};
