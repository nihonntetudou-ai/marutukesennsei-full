import {
  AppState,
  DailyPrint,
  MarkStatus,
  MonthlyReportData,
  ProblemItem,
  SchoolNote,
  StudyAdvice,
  StudySettings,
} from './types';

const BASE = '/api';

export async function fetchAppState(): Promise<AppState> {
  const res = await fetch(`${BASE}/state`);
  if (!res.ok) throw new Error('データの読み込みに失敗しました');
  return res.json();
}

export async function updateSettings(settings: Partial<StudySettings>): Promise<StudySettings> {
  const res = await fetch(`${BASE}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw new Error('設定の保存に失敗しました');
  const data = await res.json();
  return data.settings;
}

export async function generateWeeklyPrints(settings?: StudySettings): Promise<{ source: string; weeklyPrints: DailyPrint[] }> {
  const res = await fetch(`${BASE}/prints/generate-week`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ settings }),
  });
  if (!res.ok) throw new Error('1週間分のプリント生成に失敗しました');
  return res.json();
}

export async function markPrintAsPrinted(printId: string): Promise<DailyPrint> {
  const res = await fetch(`${BASE}/prints/${printId}/mark-printed`, { method: 'POST' });
  if (!res.ok) throw new Error('印刷状態の更新に失敗しました');
  const data = await res.json();
  return data.print;
}

export async function gradePrint(
  printId: string,
  payload: { imageDataUrl?: string; simulatedQuality?: 'auto' | 'messy' }
): Promise<{ print: DailyPrint; wrongBank: AppState['wrongBank']; source: string }> {
  const res = await fetch(`${BASE}/prints/${printId}/grade`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const res = await fetch(`${BASE}/prints/${printId}/grade-item`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ problemId, mark }),
  });
  if (!res.ok) throw new Error('採点の修正に失敗しました');
  return res.json();
}

export async function resolveWrongItem(wrongId: string, resolved = true) {
  const res = await fetch(`${BASE}/wrong-bank/${wrongId}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const res = await fetch(`${BASE}/school-notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('ノートの登録に失敗しました');
  return res.json();
}

export async function deleteSchoolNote(noteId: string): Promise<{ schoolNotes: SchoolNote[] }> {
  const res = await fetch(`${BASE}/school-notes/${noteId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('ノートの削除に失敗しました');
  return res.json();
}

export async function fetchStudyAdvice(): Promise<{ advice: StudyAdvice }> {
  const res = await fetch(`${BASE}/advice`, { method: 'POST' });
  if (!res.ok) throw new Error('アドバイスの取得に失敗しました');
  return res.json();
}

export async function fetchSimilarProblems(
  problem: ProblemItem
): Promise<{ source: string; problems: ProblemItem[] }> {
  const res = await fetch(`${BASE}/problems/similar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const res = await fetch(`${BASE}/chat-question`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('先生への質問に失敗しました');
  return res.json();
}

export async function fetchMonthlyReport(
  month?: string
): Promise<{ monthly_report: MonthlyReportData }> {
  const q = month ? `?month=${encodeURIComponent(month)}` : '';
  const res = await fetch(`${BASE}/monthly-report${q}`);
  if (!res.ok) throw new Error('月間成績表の取得に失敗しました');
  return res.json();
}
