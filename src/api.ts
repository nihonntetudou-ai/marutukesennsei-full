import { detectAppEnvironment } from './plans';
import {
  AccountRole,
  AppState,
  BillingCycle,
  DailyPrint,
  MarkStatus,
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

export async function registerAccount(payload: {
  username: string;
  password: string;
  displayName: string;
  role: AccountRole;
}): Promise<{ token: string; user: UserAccount }> {
  const res = await fetch(`${getBaseUrl()}/auth/register`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '登録に失敗しました');
  setAuthToken(data.token);
  return data;
}

export async function loginAccount(payload: {
  username: string;
  password: string;
}): Promise<{ token: string; user: UserAccount }> {
  const res = await fetch(`${getBaseUrl()}/auth/login`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'ログインに失敗しました');
  setAuthToken(data.token);
  return data;
}

export async function logoutAccount(): Promise<void> {
  await fetch(`${getBaseUrl()}/auth/logout`, {
    method: 'POST',
    headers: authHeaders(),
  }).catch(() => {});
  setAuthToken('');
}

export async function updateAccountProfile(payload: {
  displayName: string;
  role: AccountRole;
}): Promise<{ user: UserAccount; settings: StudySettings }> {
  const res = await fetch(`${getBaseUrl()}/account/profile`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('プロフィールの更新に失敗しました');
  return res.json();
}

export async function updateAccountPlan(
  plan: PlanId,
  billingCycle?: BillingCycle
): Promise<{ user: UserAccount }> {
  const res = await fetch(`${getBaseUrl()}/account/plan`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ plan, billingCycle }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'プランの変更に失敗しました');
  }
  return res.json();
}

export async function fetchAppState(): Promise<AppState> {
  const res = await fetch(`${getBaseUrl()}/state`, { headers: authHeaders() });
  if (!res.ok) throw new Error('データの読み込みに失敗しました');
  return res.json();
}

export async function updateSettings(settings: Partial<StudySettings>): Promise<StudySettings> {
  const res = await fetch(`${getBaseUrl()}/settings`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw new Error('設定の保存に失敗しました');
  const data = await res.json();
  return data.settings;
}

export async function generateWeeklyPrints(
  settings?: StudySettings
): Promise<{ source: string; weeklyPrints: DailyPrint[] }> {
  const res = await fetch(`${getBaseUrl()}/prints/generate-week`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ settings }),
  });
  if (!res.ok) throw new Error('1週間分のプリント生成に失敗しました');
  return res.json();
}

export async function markPrintAsPrinted(printId: string): Promise<DailyPrint> {
  const res = await fetch(`${getBaseUrl()}/prints/${printId}/mark-printed`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('印刷状態の更新に失敗しました');
  const data = await res.json();
  return data.print;
}

export async function gradePrint(
  printId: string,
  payload: { imageDataUrl?: string; simulatedQuality?: 'auto' | 'messy' }
): Promise<{ print: DailyPrint; wrongBank: AppState['wrongBank']; source: string }> {
  const res = await fetch(`${getBaseUrl()}/prints/${printId}/grade`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('採点に失敗しました');
  return res.json();
}

export async function updateGradeItemMark(
  printId: string,
  problemId: string,
  mark: MarkStatus
): Promise<{ print: DailyPrint; wrongBank: AppState['wrongBank'] }> {
  const res = await fetch(`${getBaseUrl()}/prints/${printId}/grade-item`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ problemId, mark }),
  });
  if (!res.ok) throw new Error('採点の修正に失敗しました');
  return res.json();
}

export async function resolveWrongItem(wrongId: string, resolved = true) {
  const res = await fetch(`${getBaseUrl()}/wrong-bank/${wrongId}/resolve`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ resolved }),
  });
  if (!res.ok) throw new Error('復習状態の更新に失敗しました');
  return res.json();
}

export async function createSchoolNote(payload: {
  subject: string;
  title: string;
  memo: string;
  imageDataUrl?: string;
}): Promise<{ note: SchoolNote; schoolNotes: SchoolNote[]; source: string }> {
  const res = await fetch(`${getBaseUrl()}/school-notes`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('ノートの登録に失敗しました');
  return res.json();
}

export async function deleteSchoolNote(noteId: string): Promise<{ schoolNotes: SchoolNote[] }> {
  const res = await fetch(`${getBaseUrl()}/school-notes/${noteId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('ノートの削除に失敗しました');
  return res.json();
}

export async function fetchStudyAdvice(): Promise<{ advice: StudyAdvice }> {
  const res = await fetch(`${getBaseUrl()}/advice`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('アドバイスの取得に失敗しました');
  return res.json();
}

export async function fetchSimilarProblems(
  problem: ProblemItem
): Promise<{ source: string; problems: ProblemItem[] }> {
  const res = await fetch(`${getBaseUrl()}/problems/similar`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ problem }),
  });
  if (!res.ok) throw new Error('類題の生成に失敗しました');
  return res.json();
}

export async function askTeacherChat(payload: {
  problem: ProblemItem;
  studentAnswerRead?: string;
  redPenComment?: string;
  question: string;
  history?: { role: 'user' | 'teacher'; text: string }[];
}): Promise<{ source: string; reply: string }> {
  const res = await fetch(`${getBaseUrl()}/chat-question`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('先生への質問に失敗しました');
  return res.json();
}

export async function fetchMonthlyReport(
  month?: string
): Promise<{ monthly_report: MonthlyReportData }> {
  const q = month ? `?month=${encodeURIComponent(month)}` : '';
  const res = await fetch(`${getBaseUrl()}/monthly-report${q}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('月間成績表の取得に失敗しました');
  return res.json();
}
