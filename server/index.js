import express from 'express';
import cors from 'cors';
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

function loadDb() {
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      parsed.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
      return parsed;
    } catch (e) {
      console.error('Failed to parse db.json, reinitializing:', e);
    }
  }
  const initialPrints = buildWeeklyProblems({
    grade: DEFAULT_SETTINGS.grade,
    difficulty: DEFAULT_SETTINGS.difficulty,
    subjects: DEFAULT_SETTINGS.subjects,
    dailyProblemCount: DEFAULT_SETTINGS.dailyProblemCount,
    includeElementaryEnglish: DEFAULT_SETTINGS.includeElementaryEnglish,
  });
  const initial = {
    settings: DEFAULT_SETTINGS,
    weeklyPrints: initialPrints,
    wrongBank: [],
    schoolNotes: [],
    lastAdvice: null,
  };
  saveDb(initial);
  return initial;
}

function saveDb(state) {
  fs.writeFileSync(DB_PATH, JSON.stringify(state, null, 2), 'utf-8');
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

app.get('/api/state', (_req, res) => {
  const db = loadDb();
  res.json(db);
});

app.put('/api/settings', (req, res) => {
  const db = loadDb();
  db.settings = { ...db.settings, ...req.body };
  saveDb(db);
  res.json({ settings: db.settings });
});

app.post('/api/prints/generate-week', async (req, res) => {
  const db = loadDb();
  if (req.body?.settings) {
    db.settings = { ...db.settings, ...req.body.settings };
  }
  const { source, prints } = await generateWeeklyPrints({
    settings: db.settings,
    schoolNotes: db.schoolNotes,
    wrongBank: db.wrongBank,
  });
  db.weeklyPrints = prints;
  saveDb(db);
  res.json({ source, weeklyPrints: db.weeklyPrints });
});

app.post('/api/prints/:id/mark-printed', (req, res) => {
  const db = loadDb();
  const print = db.weeklyPrints.find((p) => p.id === req.params.id);
  if (!print) return res.status(404).json({ error: 'Print not found' });
  if (print.status === '未印刷') {
    print.status = '印刷済み';
  }
  saveDb(db);
  res.json({ print });
});

app.post('/api/prints/:id/grade', async (req, res) => {
  const db = loadDb();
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

  // ×と△の問題をwrongBank（週間まちがい問題集）へ登録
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

  saveDb(db);
  res.json({ print, wrongBank: db.wrongBank, source: grading.source });
});

app.patch('/api/prints/:id/grade-item', (req, res) => {
  const db = loadDb();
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
          mark,
          reason: item.reason,
          isHandwritingIssue: mark === '△',
          reviewedCount: 0,
          resolved: false,
        });
      }
    }
  }

  saveDb(db);
  res.json({ print, wrongBank: db.wrongBank });
});

app.post('/api/wrong-bank/:id/resolve', (req, res) => {
  const db = loadDb();
  const item = db.wrongBank.find((w) => w.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Wrong item not found' });
  item.reviewedCount += 1;
  item.resolved = Boolean(req.body?.resolved ?? true);
  saveDb(db);
  res.json({ item, wrongBank: db.wrongBank });
});

app.post('/api/school-notes', async (req, res) => {
  const db = loadDb();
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
  saveDb(db);
  res.json({ note, schoolNotes: db.schoolNotes, source: analysis.source });
});

app.delete('/api/school-notes/:id', (req, res) => {
  const db = loadDb();
  db.schoolNotes = db.schoolNotes.filter((n) => n.id !== req.params.id);
  saveDb(db);
  res.json({ schoolNotes: db.schoolNotes });
});

app.post('/api/advice', async (_req, res) => {
  const db = loadDb();
  const advice = await generatePersonalizedAdvice({
    settings: db.settings,
    weeklyPrints: db.weeklyPrints,
    wrongBank: db.wrongBank,
    schoolNotes: db.schoolNotes,
  });
  db.lastAdvice = advice;
  saveDb(db);
  res.json({ advice });
});

app.post('/api/problems/similar', async (req, res) => {
  const db = loadDb();
  const { problem } = req.body || {};
  if (!problem) return res.status(400).json({ error: 'problem is required' });
  const result = await generateSimilarProblems({ problem, settings: db.settings });
  res.json(result);
});

app.post('/api/chat-question', async (req, res) => {
  const db = loadDb();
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
  const db = loadDb();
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
