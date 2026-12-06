import { detectAppEnvironment } from './plans';
import { getInitialLocalState, localFallbackApi, saveServerStateToLocalCache } from './localEngine';
import {
  AccountRole,
  AppState,
  BillingCycle,
  DailyPrint,
  MarkStatus,
  MistakeTag,
  MonthlyReportData,
  PlanId,
  ProblemItem,
  SchoolNote,
  StudyAdvice,
  StudySettings,
  UserAccount,
} from './types';

const TOKEN_KEY = 'marutsuke_auth_token';
const SERVER_URL_KEY = 'marutsuke_server_url';

let serverOfflineSession = false;

export function getAuthToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getApiServerUrl(): string {
  const saved = localStorage.getItem(SERVER_URL_KEY);
  if (saved) return saved.replace(/\/+$/, '');
  const env = detectAppEnvironment();
  return env.isNativeIOS ? 'http://localhost:3001' : '';
}

export function setApiServerUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  serverOfflineSession = false;
  if (clean) localStorage.setItem(SERVER_URL_KEY, clean);
  else localStorage.removeItem(SERVER_URL_KEY);
}

function getBaseUrl(): string {
  const host = getApiServerUrl();
  return host ? `${host}/api` : '/api';
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const env = detectAppEnvironment();
  const token = getAuthToken();
  return {
    ...(token ? { 'x-auth-token': token } : {}),
    'x-app-env': env.isApp ? 'app' : 'browser',
    ...extra,
  };
}

async function fastFetch(url: string, init: RequestInit = {}, timeoutMs = 15000): Promise<Response> {
  const env = detectAppEnvironment();
  if (env.isNativeIOS && serverOfflineSession) {
    throw new Error('OFFLINE_MODE');
  }
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    serverOfflineSession = false;
    return res;
  } catch (err) {
    if (env.isNativeIOS) {
      serverOfflineSession = true;
    }
    throw err;
  } finally {
    clearTimeout(id);
  }
}

export async function registerAccount(payload: {
  username: string;
  password: string;
  displayName: string;
  role: AccountRole;
}): Promise<{ token: string; user: UserAccount }> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/auth/register`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error || '登録に失敗しました'), { isHttp: true });
    setAuthToken(data.token);
    return data;
  } catch (e: unknown) {
    if ((e as { isHttp?: boolean })?.isHttp) throw e;
    const local = localFallbackApi.register(payload);
    setAuthToken(local.token);
    return local;
  }
}

export async function loginAccount(payload: {
  username: string;
  password: string;
}): Promise<{ token: string; user: UserAccount }> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/auth/login`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error || 'ログインに失敗しました'), { isHttp: true });
    setAuthToken(data.token);
    return data;
  } catch (e: unknown) {
    if ((e as { isHttp?: boolean })?.isHttp) throw e;
    const local = localFallbackApi.login(payload);
    setAuthToken(local.token);
    return local;
  }
}

export async function loginWithOAuth(payload: {
  provider: 'google' | 'apple';
  email?: string;
  displayName?: string;
  role?: AccountRole;
}): Promise<{ token: string; user: UserAccount }> {
  const res = await fastFetch(`${getBaseUrl()}/auth/oauth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'ソーシャルログインに失敗しました');
  setAuthToken(data.token);
  return data;
}

export async function redeemDeveloperCode(code: string): Promise<{ user: UserAccount; message: string }> {
  const res = await fastFetch(`${getBaseUrl()}/auth/redeem-code`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ code }),
  }, 5000);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'コードが正しくありません');
  return data;
}

export async function startStripeCheckout(billingCycle: BillingCycle): Promise<{ url: string }> {
  const res = await fastFetch(`${getBaseUrl()}/billing/checkout`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ billingCycle }),
  }, 12000);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '決済セッションを開始できませんでした');
  return data;
}

export async function subscribePlan(billingCycle: BillingCycle): Promise<{
  mode: 'stripe' | 'activated';
  url?: string;
  user?: UserAccount;
  message?: string;
}> {
  const res = await fastFetch(
    `${getBaseUrl()}/billing/subscribe`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ billingCycle }),
    },
    12000
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '契約手続きに失敗しました');
  return data;
}

export async function logoutAccount(): Promise<void> {
  try {
    await fastFetch(`${getBaseUrl()}/auth/logout`, {
      method: 'POST',
      headers: authHeaders(),
    });
  } catch {
    localFallbackApi.logout();
  }
  setAuthToken('');
}

export async function updateAccountProfile(payload: {
  displayName: string;
  role: AccountRole;
}): Promise<{ user: UserAccount; settings: StudySettings }> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/account/profile`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('プロフィールの更新に失敗しました');
    return res.json();
  } catch {
    return localFallbackApi.updateProfile(payload);
  }
}

export async function updateAccountPlan(
  plan: PlanId,
  billingCycle?: BillingCycle
): Promise<{ user: UserAccount }> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/account/plan`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ plan, billingCycle }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw Object.assign(new Error(err.error || 'プランの変更に失敗しました'), { isHttp: true });
    }
    return res.json();
  } catch (e: unknown) {
    if ((e as { isHttp?: boolean })?.isHttp) throw e;
    return localFallbackApi.updatePlan(plan, billingCycle);
  }
}

export async function fetchAppState(): Promise<AppState> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/state`, { headers: authHeaders() }, 15000);
    if (!res.ok) throw new Error('サーバーエラー');
    const data: AppState = await res.json();
    saveServerStateToLocalCache(data);
    return data;
  } catch {
    return getInitialLocalState();
  }
}

export async function updateSettings(settings: Partial<StudySettings>): Promise<StudySettings> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/settings`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(settings),
    });
    if (!res.ok) throw new Error('設定エラー');
    const data = await res.json();
    return data.settings;
  } catch {
    return localFallbackApi.updateSettings(settings);
  }
}

export async function generateWeeklyPrints(
  settings?: StudySettings
): Promise<{ source: string; weeklyPrints: DailyPrint[] }> {
  try {
    const res = await fastFetch(
      `${getBaseUrl()}/prints/generate-week`,
      {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ settings }),
      },
      45000
    );
    if (!res.ok) throw new Error('生成エラー');
    return res.json();
  } catch {
    return localFallbackApi.generateWeek(settings);
  }
}

export async function markPrintAsPrinted(printId: string): Promise<DailyPrint> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/prints/${printId}/mark-printed`, {
      method: 'POST',
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error('エラー');
    const data = await res.json();
    return data.print;
  } catch {
    return localFallbackApi.markPrinted(printId);
  }
}

export async function gradePrint(
  printId: string,
  payload: { imageDataUrl?: string; simulatedQuality?: 'auto' | 'messy' }
): Promise<{
  print: DailyPrint;
  wrongBank: AppState['wrongBank'];
  schoolNotes?: AppState['schoolNotes'];
  lastAdvice?: AppState['lastAdvice'];
  source: string;
}> {
  try {
    const res = await fastFetch(
      `${getBaseUrl()}/prints/${printId}/grade`,
      {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      },
      45000
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw Object.assign(new Error(errData.error || '採点エラー'), { isHttp: true });
    }
    return res.json();
  } catch (err: unknown) {
    if ((err as { isHttp?: boolean })?.isHttp) {
      throw err;
    }
    return localFallbackApi.gradePrint(printId, payload);
  }
}

export async function updateGradeItemMark(
  printId: string,
  problemId: string,
  mark: MarkStatus
): Promise<{ print: DailyPrint; wrongBank: AppState['wrongBank'] }> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/prints/${printId}/grade-item`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ problemId, mark }),
    });
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.overrideMark(printId, problemId, mark);
  }
}

export async function recheckGradeItem(
  printId: string,
  payload: { problemId: string; correctedAnswerText: string; appealComment: string }
): Promise<{
  print: DailyPrint;
  wrongBank: AppState['wrongBank'];
  verdictMessage: string;
}> {
  const res = await fastFetch(
    `${getBaseUrl()}/prints/${printId}/recheck-item`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    },
    30000
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '再判定に失敗しました');
  return data;
}

export async function resolveWrongItem(wrongId: string, resolved = true) {
  try {
    const res = await fastFetch(`${getBaseUrl()}/wrong-bank/${wrongId}/resolve`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ resolved }),
    });
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.resolveWrong(wrongId, resolved);
  }
}

export async function createSchoolNote(payload: {
  subject: string;
  title: string;
  memo: string;
  imageDataUrl?: string;
}): Promise<{ note: SchoolNote; schoolNotes: SchoolNote[]; source: string }> {
  try {
    const res = await fastFetch(
      `${getBaseUrl()}/school-notes`,
      {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      },
      6000
    );
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.addNote(payload);
  }
}

export async function deleteSchoolNote(noteId: string): Promise<{ schoolNotes: SchoolNote[] }> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/school-notes/${noteId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.deleteNote(noteId);
  }
}

export async function fetchStudyAdvice(): Promise<{ advice: StudyAdvice }> {
  try {
    const res = await fastFetch(
      `${getBaseUrl()}/advice`,
      {
        method: 'POST',
        headers: authHeaders(),
      },
      6000
    );
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.getAdvice();
  }
}

export async function fetchSimilarProblems(
  problem: ProblemItem
): Promise<{ source: string; problems: ProblemItem[] }> {
  try {
    const res = await fastFetch(
      `${getBaseUrl()}/problems/similar`,
      {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ problem }),
      },
      5000
    );
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.getSimilar(problem);
  }
}

export async function askTeacherChat(payload: {
  problem: ProblemItem;
  studentAnswerRead?: string;
  redPenComment?: string;
  question: string;
  history?: { role: 'user' | 'teacher'; text: string }[];
}): Promise<{ source: string; reply: string }> {
  try {
    const res = await fastFetch(
      `${getBaseUrl()}/chat-question`,
      {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      },
      6000
    );
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.chat(payload);
  }
}

export async function fetchMonthlyReport(
  month?: string
): Promise<{ monthly_report: MonthlyReportData }> {
  try {
    const q = month ? `?month=${encodeURIComponent(month)}` : '';
    const res = await fastFetch(`${getBaseUrl()}/monthly-report${q}`, {
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error('エラー');
    return res.json();
  } catch {
    return localFallbackApi.getMonthlyReport(month);
  }
}

export interface FamilySummaryData {
  linked: boolean;
  studentName?: string;
  grade?: string;
  gradedDays?: number;
  totalAnswered?: number;
  accuracy?: number;
  unresolvedCount?: number;
  weakUnits?: string[];
  recentNotes?: { id: string; title: string; memo: string; createdAt: string }[];
  cheerMessage?: string;
}

export async function generateFamilyCode(): Promise<{ code: string; expiresAt: number }> {
  const res = await fastFetch(`${getBaseUrl()}/family/code`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
  });
  if (!res.ok) throw new Error('連携コードの発行に失敗しました');
  return res.json();
}

export async function linkWithFamilyCode(
  code: string
): Promise<{ linkedStudentName: string; linkedStudentId: string }> {
  const res = await fastFetch(`${getBaseUrl()}/family/link`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ code }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '連携に失敗しました');
  return data;
}

export async function unlinkFamily(): Promise<void> {
  await fastFetch(`${getBaseUrl()}/family/unlink`, {
    method: 'POST',
    headers: authHeaders(),
  });
}

export async function fetchFamilySummary(): Promise<FamilySummaryData> {
  try {
    const res = await fastFetch(`${getBaseUrl()}/family/summary`, {
      headers: authHeaders(),
    });
    if (!res.ok) return { linked: false };
    return res.json();
  } catch {
    return { linked: false };
  }
}

export async function sendGuardianCheer(message: string): Promise<void> {
  const res = await fastFetch(`${getBaseUrl()}/family/cheer`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ message }),
  });
  if (!res.ok) throw new Error('応援メッセージの送信に失敗しました');
}

export type ConfidenceLevel = 'confident' | 'unsure' | 'unknown';

export interface StepFeedbackItem {
  lineNumber: number;
  line: string;
  ok: boolean;
  comment: string;
}

export interface StepTestResultItem {
  problemId: string;
  mark: MarkStatus;
  studentAnswerRead: string;
  stepsAnalyzed: StepFeedbackItem[];
  mistakeTag?: MistakeTag;
  redPenTip: string;
  reason: string;
  understandingDiagnosis: string;
}

export async function createUnderstandingTest(payload: {
  subject: string;
  count: number;
}): Promise<{ testId: string; problems: ProblemItem[] }> {
  const res = await fastFetch(`${getBaseUrl()}/understanding-test/create`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('テスト作成に失敗しました');
  return res.json();
}

export async function gradeUnderstandingTest(items: {
  problem: ProblemItem;
  steps: string;
  studentAnswer: string;
  confidence: ConfidenceLevel;
}[]): Promise<{
  source: string;
  results: StepTestResultItem[];
  wrongBank: AppState['wrongBank'];
  schoolNotes: AppState['schoolNotes'];
  lastAdvice?: AppState['lastAdvice'];
}> {
  const res = await fastFetch(
    `${getBaseUrl()}/understanding-test/grade`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ items }),
    },
    10000
  );
  if (!res.ok) throw new Error('テスト採点に失敗しました');
  return res.json();
}
