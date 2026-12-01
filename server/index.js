import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildWeeklyProblems } from './akitaCurriculum.js';
import {
  analyzeSchoolNote,
  answerQuestionInContext,
  buildMonthlyReport,
  generatePersonalizedAdvice,
  generateSimilarProblems,
  generateWeeklyPrints,
  gradeUploadedPrint,
} from './geminiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_SETTINGS = {
  studentName: '学習者',
  grade: '小5',
  difficulty: '基礎',
  dailyTargetMinutes: 60,
  dailyProblemCount: 5,
  includeElementaryEnglish: true,
  subjects: ['国語', '算数・数学', '英語', '理科', '社会'],
  reminderEnabled: true,
  reminderTime: '17:00',
  geminiApiKey: '',
  autoStepUpToJuniorHigh: true,
  paperSize: 'A4',
  schoolName: '',
  className: '',
  teacherPersona: 'gentle',
};

function createAccountWorkspace(studentName = '学習者') {
  const settings = { ...DEFAULT_SETTINGS, studentName };
  const initialPrints = buildWeeklyProblems({
    grade: settings.grade,
    difficulty: settings.difficulty,
    subjects: settings.subjects,
    dailyProblemCount: settings.dailyProblemCount,
    includeElementaryEnglish: settings.includeElementaryEnglish,
  });
  return {
    settings,
    weeklyPrints: initialPrints,
    wrongBank: [],
    schoolNotes: [],
    lastAdvice: null,
  };
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = (stored || '').split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
}

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    plan: u.plan,
    createdAt: u.createdAt,
  };
}

function loadStore() {
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw);

      // 既にマルチアカウント形式の場合
      if (parsed.users && parsed.workspaces) {
        return parsed;
      }

      // 旧シングルユーザー形式からの自動移行
      const defaultUser = {
        id: 'guest',
        username: 'guest',
        displayName: parsed.settings?.studentName || 'ゲスト学習者',
        role: 'student',
        plan: 'free',
        passwordHash: '',
        createdAt: new Date().toISOString(),
      };
      const migrated = {
        users: [defaultUser],
        sessions: {},
        workspaces: {
          guest: {
            settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
            weeklyPrints: parsed.weeklyPrints || [],
            wrongBank: parsed.wrongBank || [],
            schoolNotes: parsed.schoolNotes || [],
            lastAdvice: parsed.lastAdvice || null,
          },
        },
      };
      saveStore(migrated);
      return migrated;
    } catch (e) {
      console.error('Failed to parse db.json, reinitializing:', e);
    }
  }

  const defaultUser = {
    id: 'guest',
    username: 'guest',
    displayName: 'ゲスト学習者',
    role: 'student',
    plan: 'free',
    passwordHash: '',
    createdAt: new Date().toISOString(),
  };
  const initial = {
    users: [defaultUser],
    sessions: {},
    workspaces: {
      guest: createAccountWorkspace('学習者'),
    },
  };
  saveStore(initial);
  return initial;
}

function saveStore(store) {
  fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

function resolveUser(req, store) {
  const token = req.headers['x-auth-token'];
  let userId = token && store.sessions[token] ? store.sessions[token] : 'guest';
  let user = store.users.find((u) => u.id === userId);
  if (!user) {
    user = store.users[0];
    userId = user.id;
  }
  if (!store.workspaces[userId]) {
    store.workspaces[userId] = createAccountWorkspace(user.displayName);
  }
  store.workspaces[userId].settings = {
    ...DEFAULT_SETTINGS,
    ...(store.workspaces[userId].settings || {}),
  };
  return { user, db: store.workspaces[userId] };
}

function isProActive(req, user) {
  return req.headers['x-app-env'] === 'app' && user?.plan === 'app_pro';
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

// ================= アカウント・プラン API =================

app.post('/api/auth/register', (req, res) => {
  const store = loadStore();
  const { username, password, displayName, role } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser || !password || String(password).length < 4) {
    return res.status(400).json({ error: 'ユーザーIDと4文字以上のパスワードを入力してください' });
  }
  if (store.users.some((u) => u.username === cleanUser)) {
    return res.status(409).json({ error: 'このユーザーIDはすでに登録されています' });
  }

  const newUser = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    username: cleanUser,
    displayName: String(displayName || cleanUser).trim(),
    role: ['student', 'parent', 'teacher'].includes(role) ? role : 'student',
    plan: 'free',
    passwordHash: hashPassword(String(password)),
    createdAt: new Date().toISOString(),
  };

  store.users.push(newUser);
  store.workspaces[newUser.id] = createAccountWorkspace(newUser.displayName);
  const token = crypto.randomBytes(24).toString('hex');
  store.sessions[token] = newUser.id;
  saveStore(store);

  res.json({ token, user: sanitizeUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const store = loadStore();
  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  const user = store.users.find((u) => u.username === cleanUser);
  if (!user || !user.passwordHash || !verifyPassword(String(password || ''), user.passwordHash)) {
    return res.status(401).json({ error: 'ユーザーIDまたはパスワードが正しくありません' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  store.sessions[token] = user.id;
  saveStore(store);

  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const store = loadStore();
  const token = req.headers['x-auth-token'];
  if (token && store.sessions[token]) {
    delete store.sessions[token];
    saveStore(store);
  }
  res.json({ ok: true });
});

app.put('/api/account/profile', (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const { displayName, role } = req.body || {};
  if (displayName) {
    user.displayName = String(displayName).trim();
    db.settings.studentName = user.displayName;
  }
  if (['student', 'parent', 'teacher'].includes(role)) {
    user.role = role;
  }
  saveStore(store);
  res.json({ user: sanitizeUser(user), settings: db.settings });
});

app.put('/api/account/plan', (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store);
  const { plan, billingCycle } = req.body || {};
  if (!['free', 'app_pro'].includes(plan)) {
    return res.status(400).json({ error: '不正なプランです' });
  }
  if (plan === 'app_pro' && req.headers['x-app-env'] !== 'app') {
    return res
      .status(403)
      .json({ error: 'アプリ版プランの契約（Apple Pay）はiPhone/iPadアプリ内でのみ行えます' });
  }
  user.plan = plan;
  if (plan === 'app_pro') {
    user.billingCycle = billingCycle === 'yearly' ? 'yearly' : 'monthly';
  }
  saveStore(store);
  res.json({ user: sanitizeUser(user) });
});

// ================= アプリ状態・学習 API =================

app.get('/api/state', (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  res.json({
    user: sanitizeUser(user),
    ...db,
  });
});

app.put('/api/settings', (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const incoming = { ...req.body };
  // ブラウザ無料版または未契約時は1日最大5問に制限
  if (!isProActive(req, user) && incoming.dailyProblemCount > 5) {
    incoming.dailyProblemCount = 5;
  }
  db.settings = { ...db.settings, ...incoming };
  saveStore(store);
  res.json({ settings: db.settings });
});

app.post('/api/prints/generate-week', async (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  if (req.body?.settings) {
    db.settings = { ...db.settings, ...req.body.settings };
  }
  const effectiveSettings = {
    ...db.settings,
    dailyProblemCount: isProActive(req, user)
      ? Math.min(1000, Math.max(1, Number(db.settings.dailyProblemCount) || 5))
      : Math.min(5, Math.max(1, Number(db.settings.dailyProblemCount) || 5)),
  };

  const { source, prints } = await generateWeeklyPrints({
    settings: effectiveSettings,
    schoolNotes: db.schoolNotes,
    wrongBank: db.wrongBank,
  });
  db.weeklyPrints = prints;
  saveStore(store);
  res.json({ source, weeklyPrints: db.weeklyPrints });
});

app.post('/api/prints/:id/mark-printed', (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const print = db.weeklyPrints.find((p) => p.id === req.params.id);
  if (!print) return res.status(404).json({ error: 'Print not found' });
  if (print.status === '未印刷') {
    print.status = '印刷済み';
  }
  saveStore(store);
  res.json({ print });
});

app.post('/api/prints/:id/grade', async (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const print = db.weeklyPrints.find((p) => p.id === req.params.id);
  if (!print) return res.status(404).json({ error: 'Print not found' });

  const { imageDataUrl, simulatedQuality } = req.body || {};
  const grading = await gradeUploadedPrint({
    print,
    imageDataUrl,
    settings: db.settings,
    simulatedQuality,
  });

  print.status = '採点済み';
  print.gradedAt = new Date().toISOString();
  if (imageDataUrl) {
    print.uploadedImageDataUrl = imageDataUrl;
  }
  print.handwritingQuality = grading.handwritingQuality;
  print.overallComment = grading.overallComment;
  print.marginComment = grading.marginComment;
  print.hanamaruEarned = grading.hanamaruEarned;
  print.redPenAnnotations = grading.redPenAnnotations || [];
  print.gradingResults = grading.results;

  for (const r of grading.results) {
    if (r.mark === '△' || r.mark === '×') {
      const prob = print.problems.find((p) => p.id === r.problemId);
      if (!prob) continue;
      const existing = db.wrongBank.find(
        (w) => w.originalPrintId === print.id && w.problem.id === prob.id
      );
      if (existing) {
        existing.mark = r.mark;
        existing.reason = r.reason;
        existing.isHandwritingIssue = r.isHandwritingIssue;
        existing.mistakeTag = r.mistakeTag;
        existing.redPenTip = r.redPenTip;
        if (imageDataUrl) existing.studentImageDataUrl = imageDataUrl;
        existing.resolved = false;
      } else {
        db.wrongBank.unshift({
          id: `wrong-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          problem: prob,
          originalPrintId: print.id,
          originalDate: print.dateStr,
          createdAt: new Date().toISOString(),
          mark: r.mark,
          reason: r.reason,
          isHandwritingIssue: r.isHandwritingIssue,
          mistakeTag: r.mistakeTag,
          redPenTip: r.redPenTip,
          studentImageDataUrl: imageDataUrl,
          reviewedCount: 0,
          resolved: false,
        });
      }
    }
  }

  saveStore(store);
  res.json({ print, wrongBank: db.wrongBank, source: grading.source });
});

app.patch('/api/prints/:id/grade-item', (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const print = db.weeklyPrints.find((p) => p.id === req.params.id);
  if (!print || !print.gradingResults) {
    return res.status(404).json({ error: 'Graded print not found' });
  }
  const { problemId, mark } = req.body;
  const item = print.gradingResults.find((r) => r.problemId === problemId);
  if (!item) return res.status(404).json({ error: 'Result item not found' });

  item.mark = mark;
  if (mark === '○') {
    item.isHandwritingIssue = false;
    item.reason = '先生・保護者確認により「○」に更新されました。';
    const wrong = db.wrongBank.find(
      (w) => w.originalPrintId === print.id && w.problem.id === problemId
    );
    if (wrong) wrong.resolved = true;
  } else {
    const prob = print.problems.find((p) => p.id === problemId);
    if (prob) {
      const existing = db.wrongBank.find(
        (w) => w.originalPrintId === print.id && w.problem.id === problemId
      );
      if (existing) {
        existing.mark = mark;
        existing.resolved = false;
      } else {
        db.wrongBank.unshift({
          id: `wrong-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          problem: prob,
          originalPrintId: print.id,
          originalDate: print.dateStr,
          createdAt: new Date().toISOString(),
          mark,
          reason: item.reason,
          isHandwritingIssue: mark === '△',
          reviewedCount: 0,
          resolved: false,
        });
      }
    }
  }

  saveStore(store);
  res.json({ print, wrongBank: db.wrongBank });
});

app.post('/api/wrong-bank/:id/resolve', (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const item = db.wrongBank.find((w) => w.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Wrong item not found' });
  item.reviewedCount += 1;
  item.resolved = Boolean(req.body?.resolved ?? true);
  saveStore(store);
  res.json({ item, wrongBank: db.wrongBank });
});

app.post('/api/school-notes', async (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const { subject, title, memo, imageDataUrl } = req.body || {};
  const analysis = await analyzeSchoolNote({
    subject: subject || '算数・数学',
    title: title || '学校のノート',
    memo: memo || '',
    imageDataUrl,
    settings: db.settings,
  });

  const note = {
    id: `note-${Date.now()}`,
    createdAt: new Date().toISOString(),
    subject: subject || '算数・数学',
    title: title || '学校のノート',
    memo: memo || '',
    imageDataUrl,
    extractedTopics: analysis.extractedTopics,
    aiSummary: analysis.aiSummary,
  };

  db.schoolNotes.unshift(note);
  saveStore(store);
  res.json({ note, schoolNotes: db.schoolNotes, source: analysis.source });
});

app.delete('/api/school-notes/:id', (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  db.schoolNotes = db.schoolNotes.filter((n) => n.id !== req.params.id);
  saveStore(store);
  res.json({ schoolNotes: db.schoolNotes });
});

app.post('/api/advice', async (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const advice = await generatePersonalizedAdvice({
    settings: db.settings,
    weeklyPrints: db.weeklyPrints,
    wrongBank: db.wrongBank,
    schoolNotes: db.schoolNotes,
  });
  db.lastAdvice = advice;
  saveStore(store);
  res.json({ advice });
});

app.post('/api/problems/similar', async (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const { problem } = req.body || {};
  if (!problem) return res.status(400).json({ error: 'problem is required' });
  const result = await generateSimilarProblems({ problem, settings: db.settings });
  res.json(result);
});

app.post('/api/chat-question', async (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const { problem, studentAnswerRead, redPenComment, question, history } = req.body || {};
  if (!problem || !question) {
    return res.status(400).json({ error: 'problem and question are required' });
  }
  const result = await answerQuestionInContext({
    problem,
    studentAnswerRead,
    redPenComment,
    question,
    history,
    settings: db.settings,
  });
  res.json(result);
});

app.get('/api/monthly-report', async (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const targetMonth = typeof req.query.month === 'string' ? req.query.month : undefined;
  const report = await buildMonthlyReport({ db, targetMonth });
  res.json({ monthly_report: report });
});

const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Marutsuke Sensei server running at http://localhost:${PORT}`);
});
