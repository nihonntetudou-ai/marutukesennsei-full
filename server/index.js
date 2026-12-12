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
  gradeStepByStepTest,
  gradeUploadedPrint,
  recheckGradedItem,
} from './geminiService.js';
import { generateProblemsFromTemplates } from './problemGenerator.js';
import { generateQrSvg } from './qr.js';
import {
  getPersistenceDriverName,
  restoreStoreFromExternalIfNeeded,
  scheduleExternalStoreSync,
} from './storePersistence.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const ENC_DB_PATH = path.join(DATA_DIR, 'db.enc.json');
const KEY_PATH = path.join(DATA_DIR, '.secret.key');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
}

function getEncryptionKey() {
  if (process.env.DATA_ENCRYPTION_KEY) {
    return crypto.createHash('sha256').update(process.env.DATA_ENCRYPTION_KEY).digest();
  }
  if (fs.existsSync(KEY_PATH)) {
    const hex = fs.readFileSync(KEY_PATH, 'utf-8').trim();
    if (hex.length === 64) return Buffer.from(hex, 'hex');
  }
  const generated = crypto.randomBytes(32);
  fs.writeFileSync(KEY_PATH, generated.toString('hex'), { encoding: 'utf-8', mode: 0o600 });
  return generated;
}

const ENC_KEY = getEncryptionKey();

const DEFAULT_SETTINGS = {
  studentName: '学習者',
  targetPrefecture: '秋田県',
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
    gradingHistory: [],
    wrongBank: [],
    schoolNotes: [],
    lastAdvice: null,
    aiGaugeUsage: {
      usedPoints: 0,
      resetAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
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
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(derived, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    plan: u.plan,
    isGuest: Boolean(u.isGuest || u.id === 'guest'),
    billingCycle: u.billingCycle,
    planExpiresAt: u.planExpiresAt,
    promoUnlocked: Boolean(u.promoUnlocked),
    createdAt: u.createdAt,
  };
}

function loadStore() {
  if (fs.existsSync(ENC_DB_PATH)) {
    try {
      const payload = JSON.parse(fs.readFileSync(ENC_DB_PATH, 'utf-8'));
      const iv = Buffer.from(payload.iv, 'base64');
      const tag = Buffer.from(payload.tag, 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, iv);
      decipher.setAuthTag(tag);
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(payload.data, 'base64')),
        decipher.final(),
      ]).toString('utf-8');
      const parsed = JSON.parse(decrypted);
      if (parsed.users && parsed.workspaces) {
        return parsed;
      }
    } catch (e) {
      console.error('Failed to decrypt db.enc.json, checking fallback:', e.message);
    }
  }

  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw);

      // 既にマルチアカウント形式の場合 → 暗号化ストレージへ自動移行して平文を削除
      if (parsed.users && parsed.workspaces) {
        saveStore(parsed);
        try { fs.unlinkSync(DB_PATH); } catch {}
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
      try { fs.unlinkSync(DB_PATH); } catch {}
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
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv);
  const plain = Buffer.from(JSON.stringify(store), 'utf-8');
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = {
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
  const payloadStr = JSON.stringify(payload);
  fs.writeFileSync(ENC_DB_PATH, payloadStr, { encoding: 'utf-8', mode: 0o600 });
  scheduleExternalStoreSync(payloadStr);
}

function isGuestUser(user) {
  return !user || user.id === 'guest' || Boolean(user.isGuest);
}

function resolveUser(req, store, res = null) {
  const token = req.headers['x-auth-token'];
  let userId = null;
  if (token && store.sessions[token]) {
    const sess = store.sessions[token];
    if (typeof sess === 'string') {
      userId = sess;
    } else if (sess && sess.userId && (!sess.expiresAt || Date.now() < sess.expiresAt)) {
      userId = sess.userId;
    } else {
      delete store.sessions[token];
    }
  }
  let user = userId ? store.users.find((u) => u.id === userId) : null;
  if (!user) {
    // 未ログイン時はブラウザごとに分離された専用のゲストセッションを発行（他人のデータと共有しない）
    const guestId = `guest-${crypto.randomBytes(8).toString('hex')}`;
    user = {
      id: guestId,
      username: guestId,
      displayName: 'ゲスト学習者',
      role: 'student',
      plan: 'free',
      isGuest: true,
      passwordHash: '',
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    store.workspaces[guestId] = createAccountWorkspace('学習者');
    const newToken = createSessionToken(store, guestId);
    saveStore(store);
    if (res && !res.headersSent) {
      res.setHeader('x-guest-token', newToken);
    }
    userId = guestId;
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

function createSessionToken(store, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  store.sessions[token] = {
    userId,
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30日間有効
  };
  return token;
}

function sanitizeSettings(settings) {
  const copy = { ...settings };
  copy.geminiApiKey = '';
  copy.hasGeminiApiKey = false;
  return copy;
}

function isValidImageDataUrl(val) {
  if (!val) return true;
  if (typeof val !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(val);
}

function findPrintFlexible(weeklyPrints = [], rawId = '') {
  const exact = weeklyPrints.find((p) => p.id === rawId);
  if (exact) return exact;
  const m = /day-(\d+)/i.exec(String(rawId));
  if (m) {
    const dayIdx = Number(m[1]);
    const byDay = weeklyPrints.find((p) => p.dayIndex === dayIdx);
    if (byDay) return byDay;
  }
  return weeklyPrints[0] || null;
}

function upsertGradingHistory(db, sheet) {
  if (!db.gradingHistory) db.gradingHistory = [];
  if (!sheet || !Array.isArray(sheet.gradingResults) || sheet.gradingResults.length === 0) return;
  const snapshot = JSON.parse(JSON.stringify(sheet));
  const idx = db.gradingHistory.findIndex((h) => h.id === snapshot.id);
  if (idx >= 0) {
    db.gradingHistory[idx] = snapshot;
  } else {
    db.gradingHistory.unshift(snapshot);
    if (db.gradingHistory.length > 500) {
      db.gradingHistory.length = 500;
    }
  }
}

// 認証エンドポイント用 ブルートフォース対策レートリミッタ
const authAttempts = new Map();
function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'local';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  if (authAttempts.size > 2000) {
    for (const [k, v] of authAttempts.entries()) {
      if (now - v.start >= windowMs) authAttempts.delete(k);
    }
  }
  const rec = authAttempts.get(ip);
  if (rec && now - rec.start < windowMs) {
    if (rec.count >= 15) {
      return res.status(429).json({
        error: '試行回数が上限に達しました。15分ほど待ってから再度お試しください。',
      });
    }
    rec.count++;
  } else {
    authAttempts.set(ip, { count: 1, start: now });
  }
  next();
}

const FREE_DEMO_MODE = process.env.FREE_DEMO_MODE === 'true';

const AI_GAUGE_CYCLE_MS = 7 * 24 * 60 * 60 * 1000;

function getAiGaugeTier(req, user) {
  const pro = isProActive(req, user);
  if (!pro) return { multiplier: 1, maxPoints: 100, label: '無料（1倍）' };
  if (user?.billingCycle === 'advance') {
    return { multiplier: 3, maxPoints: 300, label: 'アドバンス（3倍）' };
  }
  return { multiplier: 6, maxPoints: 600, label: 'Pro（6倍）' };
}

function ensureAiGaugeUsage(db) {
  const now = Date.now();
  if (!db.aiGaugeUsage || !db.aiGaugeUsage.resetAt || now >= new Date(db.aiGaugeUsage.resetAt).getTime()) {
    db.aiGaugeUsage = {
      usedPoints: 0,
      resetAt: new Date(now + AI_GAUGE_CYCLE_MS).toISOString(),
    };
  }
  return db.aiGaugeUsage;
}

function getAiGaugeSnapshot(req, user, db) {
  const tier = getAiGaugeTier(req, user);
  const usage = ensureAiGaugeUsage(db);
  const used = Math.min(tier.maxPoints, Math.max(0, Number(usage.usedPoints) || 0));
  const remaining = Math.max(0, tier.maxPoints - used);
  const remainingPercent = Math.max(0, Math.min(100, Math.round((remaining / tier.maxPoints) * 100)));
  const resetMs = new Date(usage.resetAt).getTime();
  const daysUntilReset = Math.max(1, Math.ceil((resetMs - Date.now()) / (24 * 60 * 60 * 1000)));
  return {
    remainingPercent,
    usedPoints: used,
    maxPoints: tier.maxPoints,
    tierMultiplier: tier.multiplier,
    tierLabel: tier.label,
    resetAt: usage.resetAt,
    daysUntilReset,
  };
}

function canUseAiWithGauge(req, user, db) {
  const snap = getAiGaugeSnapshot(req, user, db);
  return snap.remainingPercent > 0;
}

function consumeAiGauge(req, user, db, costPoints) {
  const usage = ensureAiGaugeUsage(db);
  const tier = getAiGaugeTier(req, user);
  usage.usedPoints = Math.min(tier.maxPoints, (Number(usage.usedPoints) || 0) + costPoints);
  return getAiGaugeSnapshot(req, user, db);
}

function getEffectiveAiAllow(req, user, db) {
  return canUseAiWithGauge(req, user, db);
}

function isProActive(req, user) {
  if (FREE_DEMO_MODE) return true;
  // Web版はすべて無料で利用可能（iOSアプリ専用課金のみ判定）
  if (req && req.headers?.['x-native-ios'] !== '1') return true;
  if (user?.plan !== 'app_pro') return false;
  if (user.billingCycle === 'pass_7d' && user.planExpiresAt) {
    return Date.now() < new Date(user.planExpiresAt).getTime();
  }
  return true;
}

function getTrustedOrigin(req) {
  if (process.env.PUBLIC_ORIGIN) return process.env.PUBLIC_ORIGIN.replace(/\/+$/, '');
  const origin = String(req.headers?.origin || '');
  if (origin && (ALLOWED_ORIGIN_RE.test(origin) || EXTRA_ALLOWED_ORIGINS.includes(origin))) {
    return origin.replace(/\/+$/, '');
  }
  const host = String(req.headers?.host || 'localhost:3001').replace(/[^a-zA-Z0-9.:-]/g, '');
  const candidate = `${process.env.NODE_ENV === 'production' ? 'https' : 'http'}://${host}`;
  if (ALLOWED_ORIGIN_RE.test(candidate) || EXTRA_ALLOWED_ORIGINS.includes(candidate)) {
    return candidate;
  }
  return 'http://localhost:3001';
}

function verifyDeveloperPromoCode(rawCode) {
  const clean = String(rawCode || '').trim().toUpperCase();
  if (!clean || clean.length > 64) return false;
  const inputHash = crypto.createHash('sha256').update(clean).digest();

  const envCodes = (process.env.DEVELOPER_PROMO_CODES || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  for (const code of envCodes) {
    const h = crypto.createHash('sha256').update(code).digest();
    if (crypto.timingSafeEqual(inputHash, h)) return true;
  }
  return false;
}

const EXTRA_ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const ALLOWED_ORIGIN_RE =
  /^(https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?|(capacitor|ionic):\/\/localhost)$/i;

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=()');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net; worker-src 'self' blob:; connect-src 'self' blob: data: https://checkout.stripe.com https://cdn.jsdelivr.net https://tessdata.projectnaptha.com"
  );
  next();
});
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  next();
});
app.use(
  cors((req, cb) => {
    const origin = req.headers.origin;
    if (!origin) return cb(null, { origin: true });
    let isSameOrigin = false;
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const reqHost = String(req.headers.host || '').toLowerCase();
      isSameOrigin = Boolean(reqHost && originHost === reqHost);
    } catch {
      isSameOrigin = false;
    }
    if (isSameOrigin || ALLOWED_ORIGIN_RE.test(origin) || EXTRA_ALLOWED_ORIGINS.includes(origin)) {
      cb(null, { origin: true });
    } else {
      cb(new Error('Not allowed by CORS'));
    }
  })
);
app.use(
  express.json({
    limit: '12mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// ヘルスチェック（公開・デプロイ死活監視用）
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'marutsuke-sensei', timestamp: new Date().toISOString() });
});

// ================= スマホアプリ ダウンロード配信 API =================

function resolveSafePublicOrigin(req) {
  if (process.env.PUBLIC_ORIGIN) return process.env.PUBLIC_ORIGIN.replace(/\/+$/, '');
  const reqHost = String(req.headers.host || 'localhost:3001')
    .split(',')[0]
    .trim()
    .replace(/[^a-zA-Z0-9.:-]/g, '');
  const isHttps = process.env.NODE_ENV === 'production' && !reqHost.startsWith('localhost') && !reqHost.startsWith('127.0.0.1');
  const candidate = `${isHttps ? 'https' : 'http'}://${reqHost}`;
  if (ALLOWED_ORIGIN_RE.test(candidate) || EXTRA_ALLOWED_ORIGINS.includes(candidate)) {
    return candidate;
  }
  return 'http://localhost:3001';
}

app.get('/api/download/info', (_req, res) => {
  res.json({
    iosStoreUrl: process.env.IOS_APP_DOWNLOAD_URL || '',
    androidApkUrl: process.env.ANDROID_APP_DOWNLOAD_URL || '',
  });
});

app.get('/api/download/qr.svg', (req, res) => {
  try {
    const targetUrl = `${resolveSafePublicOrigin(req)}/`;
    const svg = generateQrSvg(targetUrl);
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.send(svg);
  } catch {
    res.status(500).send('QR generation error');
  }
});

app.get('/api/download/marutsuke-sensei.mobileconfig', (req, res) => {
  const appUrl = `${resolveSafePublicOrigin(req)}/?mode=app`;
  const iconPath = path.join(ROOT_DIR, 'public', 'icons', 'apple-touch-icon.png');
  const distIconPath = path.join(ROOT_DIR, 'dist', 'icons', 'apple-touch-icon.png');
  let iconBase64 = '';
  try {
    const p = fs.existsSync(iconPath) ? iconPath : distIconPath;
    if (fs.existsSync(p)) {
      iconBase64 = fs.readFileSync(p).toString('base64');
    }
  } catch {}

  const xmlEscape = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const mobileconfig = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>丸つけ先生</string>
      <key>PayloadDescription</key>
      <string>丸つけ先生 ホーム画面アプリ</string>
      <key>PayloadDisplayName</key>
      <string>丸つけ先生</string>
      <key>PayloadIdentifier</key>
      <string>jp.marutsuke.sensei.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>7A4B9C12-51DB-456C-BAF1-185A6065E2FD</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${xmlEscape(appUrl)}</string>${
        iconBase64
          ? `
      <key>Icon</key>
      <data>${iconBase64}</data>`
          : ''
      }
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>「丸つけ先生」をiPhone・iPadのホーム画面にフルスクリーンアプリとして追加します。</string>
  <key>PayloadDisplayName</key>
  <string>丸つけ先生 アプリ</string>
  <key>PayloadIdentifier</key>
  <string>jp.marutsuke.sensei.profile</string>
  <key>PayloadOrganization</key>
  <string>丸つけ先生</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>9E1F3A44-51DB-456C-BAF1-185A6065E2FE</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;

  res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="marutsuke-sensei.mobileconfig"');
  res.send(mobileconfig);
});

// ================= アカウント・プラン API =================

app.post('/api/auth/register', authRateLimit, (req, res) => {
  const store = loadStore();
  const { username, password, displayName, role } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser || cleanUser.length > 32 || !/^[a-z0-9._-]+$/.test(cleanUser)) {
    return res.status(400).json({ error: 'ユーザーIDは半角英数字（._-）で32文字以内で入力してください' });
  }
  if (!password || String(password).length < 8 || String(password).length > 128) {
    return res.status(400).json({ error: '8文字以上のパスワードを入力してください' });
  }
  if (store.users.some((u) => u.username === cleanUser)) {
    return res.status(409).json({ error: 'このユーザーIDはすでに登録されています' });
  }

  const newUser = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    username: cleanUser,
    displayName: String(displayName || cleanUser).trim().slice(0, 40),
    role: ['student', 'parent', 'teacher'].includes(role) ? role : 'student',
    plan: 'free',
    passwordHash: hashPassword(String(password)),
    createdAt: new Date().toISOString(),
  };

  store.users.push(newUser);
  store.workspaces[newUser.id] = createAccountWorkspace(newUser.displayName);
  const token = createSessionToken(store, newUser.id);
  saveStore(store);

  res.json({ token, user: sanitizeUser(newUser) });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const store = loadStore();
  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  const user = store.users.find((u) => u.username === cleanUser);
  if (!user || !user.passwordHash || !verifyPassword(String(password || ''), user.passwordHash)) {
    return res.status(401).json({ error: 'ユーザーIDまたはパスワードが正しくありません' });
  }
  const token = createSessionToken(store, user.id);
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
  const { user } = resolveUser(req, store, res);
  const { plan } = req.body || {};
  if (plan !== 'free') {
    return res.status(403).json({ error: '有料プランの契約はStripe決済画面から行ってください' });
  }
  user.plan = 'free';
  delete user.billingCycle;
  delete user.planExpiresAt;
  delete user.promoUnlocked;
  saveStore(store);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/oauth', authRateLimit, (_req, res) => {
  return res.status(501).json({ error: 'ソーシャルログインは現在メンテナンス中です。ID・パスワードでログインしてください。' });
});

app.post('/api/auth/redeem-code', authRateLimit, (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store, res);
  if (isGuestUser(user)) {
    return res.status(401).json({ error: '開発者コードを適用するには先にログインしてください' });
  }
  const { code } = req.body || {};
  if (!verifyDeveloperPromoCode(code)) {
    return res.status(400).json({ error: 'コードが正しくありません' });
  }
  user.plan = 'app_pro';
  user.billingCycle = 'monthly';
  user.promoUnlocked = true;
  delete user.planExpiresAt;
  saveStore(store);
  res.json({ user: sanitizeUser(user), message: '開発者コードを確認しました！月額プランが無料で有効になりました。' });
});

app.post('/api/billing/subscribe', authRateLimit, async (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store, res);
  if (isGuestUser(user)) {
    return res.status(401).json({ error: 'プランを契約するにはログインしてください' });
  }
  const { billingCycle } = req.body || {};
  const allowedCycles = ['pass_7d', 'advance', 'monthly', 'yearly'];
  if (!allowedCycles.includes(billingCycle)) {
    return res.status(400).json({ error: '不正なプラン種別です' });
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const priceMap = {
    pass_7d: process.env.STRIPE_PRICE_PASS7D,
    advance: process.env.STRIPE_PRICE_ADVANCE,
    monthly: process.env.STRIPE_PRICE_MONTHLY,
    yearly: process.env.STRIPE_PRICE_YEARLY,
  };
  const priceId = priceMap[billingCycle];
  if (!stripeKey || !priceId) {
    return res.status(503).json({ error: 'Web決済はStripe設定の完了後に利用できます。' });
  }
  try {
    const mode = billingCycle === 'pass_7d' ? 'payment' : 'subscription';
    const safeOrigin = getTrustedOrigin(req);
    const idempotencyKey = `chk_${user.id}_${billingCycle}_${Math.floor(Date.now() / 10000)}`;
    const body = new URLSearchParams({
      mode,
      'line_items[0][price]': priceId,
      'line_items[0][quantity]': '1',
      success_url: `${safeOrigin}/?checkout=success`,
      cancel_url: `${safeOrigin}/?checkout=cancel`,
      client_reference_id: user.id,
      'metadata[userId]': user.id,
      'metadata[billingCycle]': String(billingCycle),
    });
    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': idempotencyKey,
      },
      body: body.toString(),
    });
    const data = await stripeRes.json();
    if (!stripeRes.ok || !data.url) {
      return res.status(502).json({ error: 'Stripe決済セッションの作成に失敗しました' });
    }
    return res.json({ mode: 'stripe', url: data.url });
  } catch {
    return res.status(502).json({ error: '決済サービスとの通信に失敗しました' });
  }
});

app.post('/api/billing/checkout', authRateLimit, async (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store, res);
  if (isGuestUser(user)) {
    return res.status(401).json({ error: 'プランを契約するにはログインしてください' });
  }
  const { billingCycle } = req.body || {};
  const allowedCycles = ['pass_7d', 'advance', 'monthly', 'yearly'];
  if (!allowedCycles.includes(billingCycle)) {
    return res.status(400).json({ error: '不正なプラン種別です' });
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const priceMap = {
    pass_7d: process.env.STRIPE_PRICE_PASS7D,
    advance: process.env.STRIPE_PRICE_ADVANCE,
    monthly: process.env.STRIPE_PRICE_MONTHLY,
    yearly: process.env.STRIPE_PRICE_YEARLY,
  };
  const priceId = priceMap[billingCycle];
  if (!stripeKey || !priceId) {
    return res.status(503).json({
      error: 'Web決済はStripe公式決済設定の登録後に利用できます。開発者コードをお持ちの方は下のコード欄から解放できます。',
    });
  }
  try {
    const mode = billingCycle === 'pass_7d' ? 'payment' : 'subscription';
    // Open Redirect防止：自ホストと一致する安全なHTTPS/localhostオリジンのみ許可
    const safeOrigin = getTrustedOrigin(req);
    const idempotencyKey = `chk_${user.id}_${billingCycle}_${Math.floor(Date.now() / 10000)}`;
    const body = new URLSearchParams({
      mode,
      'line_items[0][price]': priceId,
      'line_items[0][quantity]': '1',
      success_url: `${safeOrigin}/?checkout=success`,
      cancel_url: `${safeOrigin}/?checkout=cancel`,
      client_reference_id: user.id,
      'metadata[userId]': user.id,
      'metadata[billingCycle]': String(billingCycle),
    });
    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': idempotencyKey,
      },
      body: body.toString(),
    });
    const data = await stripeRes.json();
    if (!stripeRes.ok || !data.url) {
      return res.status(502).json({ error: 'Stripe決済セッションの作成に失敗しました' });
    }
    return res.json({ url: data.url });
  } catch {
    return res.status(502).json({ error: '決済サービスとの通信に失敗しました' });
  }
});

app.post('/api/billing/webhook', (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sigHeader = String(req.headers['stripe-signature'] || '');
  if (!secret || !sigHeader) {
    return res.status(400).send('Missing signature');
  }
  const parts = Object.fromEntries(
    sigHeader
      .split(',')
      .map((kv) => kv.trim().split('='))
      .filter(([k, v]) => k && v)
  );
  const timestamp = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(timestamp) || !v1) return res.status(400).send('Invalid signature');

  // リプレイ攻撃防止（5分以上のタイムスタンプ差は拒否）
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestamp) > 300) {
    return res.status(400).send('Signature timestamp expired');
  }

  const rawBody = Buffer.isBuffer(req.rawBody) ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(v1, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(400).send('Signature mismatch');
  }
  try {
    const event = JSON.parse(rawBody);
    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object || {};
      const paid = session.payment_status === 'paid' || session.payment_status === 'no_payment_required';
      const meta = session.metadata || {};
      const userId = meta.userId || session.client_reference_id;
      if (paid && userId) {
        const store = loadStore();
        const targetUser = store.users.find((u) => u.id === userId);
        if (targetUser) {
          targetUser.plan = 'app_pro';
          targetUser.billingCycle = ['pass_7d', 'advance', 'monthly', 'yearly'].includes(meta.billingCycle)
            ? meta.billingCycle
            : 'monthly';
          targetUser.promoUnlocked = true;
          if (targetUser.billingCycle === 'pass_7d') {
            targetUser.planExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
          } else {
            delete targetUser.planExpiresAt;
          }
          saveStore(store);
        }
      }
    }
  } catch {}
  res.json({ received: true });
});

// ================= アプリ状態・学習 API =================

app.get('/api/state', (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store, res);
  res.json({
    user: sanitizeUser(user),
    ...db,
    settings: sanitizeSettings(db.settings),
    aiGauge: getAiGaugeSnapshot(req, user, db),
  });
});

app.put('/api/settings', (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const pro = isProActive(req, user);
  const incoming = { ...req.body };

  // Gemini APIキーは課金（プレミアム）ユーザーのみ登録・利用可能
  if (!pro) {
    delete incoming.geminiApiKey;
    delete incoming.clearGeminiApiKey;
  } else if (incoming.clearGeminiApiKey) {
    incoming.geminiApiKey = '';
  } else if (!incoming.geminiApiKey) {
    incoming.geminiApiKey = db.settings.geminiApiKey || '';
  }
  delete incoming.clearGeminiApiKey;
  delete incoming.hasGeminiApiKey;
  delete incoming.allowAiApi;

  // プランに応じた1日最大問題数制限（無料5問 / アドバンス30問 / プレミアム1000問）
  const maxDaily = getMaxProblemsForUser(req, user);
  if (incoming.dailyProblemCount > maxDaily) {
    incoming.dailyProblemCount = maxDaily;
  }
  db.settings = { ...db.settings, ...incoming };
  saveStore(store);
  res.json({ settings: sanitizeSettings(db.settings) });
});

app.post('/api/prints/generate-week', async (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const pro = isProActive(req, user);
  if (req.body?.settings) {
    const patch = { ...req.body.settings };
    delete patch.geminiApiKey;
    delete patch.hasGeminiApiKey;
    delete patch.clearGeminiApiKey;
    delete patch.allowAiApi;
    db.settings = { ...db.settings, ...patch };
  }
  const maxDaily = getMaxProblemsForUser(req, user);
  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const effectiveSettings = {
    ...db.settings,
    allowAiApi: aiAllowed,
    dailyProblemCount: Math.min(maxDaily, Math.max(1, Number(db.settings.dailyProblemCount) || 5)),
  };

  const { source, prints } = await generateWeeklyPrints({
    settings: effectiveSettings,
    schoolNotes: db.schoolNotes,
    wrongBank: db.wrongBank,
  });
  if (source === 'gemini') {
    consumeAiGauge(req, user, db, 10);
  }
  // 新しい1週間プリントを作る前に、採点済みの過去プリントを履歴に自動保存して成績グラフから消えないようにする
  for (const oldPrint of db.weeklyPrints || []) {
    if (oldPrint.status === '採点済み') {
      upsertGradingHistory(db, oldPrint);
    }
  }
  db.weeklyPrints = prints;
  saveStore(store);
  res.json({ source, weeklyPrints: db.weeklyPrints, aiGauge: getAiGaugeSnapshot(req, user, db) });
});

function getMaxProblemsForUser(req, user) {
  if (!isProActive(req, user)) return 5;
  if (user?.billingCycle === 'advance') return 30;
  return 1000;
}

function checkAndIncrementFreeGradeQuota(db, isPro, billingCycle) {
  if (isPro && billingCycle !== 'advance') return { allowed: true, remaining: 9999 };
  const limit = isPro && billingCycle === 'advance' ? 15 : 2;
  const today = new Date().toISOString().slice(0, 10);
  if (!db.dailyGradeUsage || db.dailyGradeUsage.date !== today) {
    db.dailyGradeUsage = { date: today, count: 0 };
  }
  if (db.dailyGradeUsage.count >= limit) {
    return { allowed: false, remaining: 0 };
  }
  db.dailyGradeUsage.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - db.dailyGradeUsage.count) };
}

app.post('/api/prints/:id/mark-printed', (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const print = findPrintFlexible(db.weeklyPrints, req.params.id);
  if (!print) return res.status(404).json({ error: 'Print not found' });
  if (print.status === '未印刷') {
    print.status = '印刷済み';
  }
  saveStore(store);
  res.json({ print });
});

app.post('/api/prints/:id/grade', async (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const pro = isProActive(req, user);
  const print = findPrintFlexible(db.weeklyPrints, req.params.id);
  if (!print) return res.status(404).json({ error: 'Print not found' });

  const quota = checkAndIncrementFreeGradeQuota(db, pro, user?.billingCycle);
  if (!quota.allowed) {
    const msg =
      pro && user?.billingCycle === 'advance'
        ? 'アドバンスプランの丸つけは1日15回までです。プレミアムプランで無制限になります。'
        : '無料プランの丸つけは1日2回までです。アドバンス（月額¥480）やプレミアムで上限を解放できます。';
    return res.status(403).json({ error: msg });
  }

  const { imageDataUrl, ocrText, simulatedQuality } = req.body || {};
  if (!isValidImageDataUrl(imageDataUrl)) {
    return res.status(400).json({ error: '無効な画像形式です（PNG/JPEG/WEBPのみ対応）' });
  }
  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const grading = await gradeUploadedPrint({
    print,
    imageDataUrl,
    ocrText,
    settings: { ...db.settings, allowAiApi: aiAllowed },
    simulatedQuality,
  });
  if (grading.source === 'gemini' || grading.source === 'in-house-ai') {
    consumeAiGauge(req, user, db, 5);
  }

  print.status = '採点済み';
  print.gradedAt = new Date().toISOString();
  if (imageDataUrl) {
    print.uploadedImageDataUrl = imageDataUrl;
  }
  print.handwritingQuality = grading.handwritingQuality;
  print.layoutDiagnosis = grading.layoutDiagnosis || '';
  print.overallComment = grading.overallComment;
  print.marginComment = grading.marginComment;
  print.hanamaruEarned = grading.hanamaruEarned;
  print.redPenAnnotations = grading.redPenAnnotations || [];
  print.gradingResults = grading.results;
  if (grading.source !== 'requires-ai-api' && grading.source !== 'gemini-error') {
    upsertGradingHistory(db, print);
  }

  const wrongTips = [];
  if (grading.source !== 'requires-ai-api') {
  for (const r of grading.results) {
    if (r.mark === '△' || r.mark === '×') {
      const validSubjs = ['国語', '算数・数学', '英語', '理科', '社会'];
      const detectedSubj = validSubjs.includes(r.detectedSubject) ? r.detectedSubject : '国語';
      const prob =
        print.problems.find((p) => p.id === r.problemId) || {
          id: r.problemId,
          subject: detectedSubj,
          grade: print.grade,
          difficulty: print.difficulty,
          unit: '画像直接採点',
          akitaTag: '写真読み取り採点',
          question: r.detectedQuestion || '画像から読み取った問題',
          hint: r.redPenTip || '',
          answer: r.studentAnswerRead || '',
          explanation: r.reason || '',
          estimatedMinutes: 5,
        };
      wrongTips.push(`【${prob.unit}】${r.redPenTip || r.reason}`);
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
  }

  // 採点結果を「勉強法・学校ノート」にも自動保存して振り返り・アドバイスに連動
  if (grading.source !== 'requires-ai-api') {
  const noteId = `grade-note-${print.id}`;
  const noteTitle = wrongTips.length > 0
    ? `【赤ペン振り返り】${print.title}`
    : `【赤ペン満点達成】${print.title}`;
  const noteMemo = wrongTips.length > 0
    ? wrongTips.slice(0, 4).join(' ／ ')
    : (print.marginComment || '全問しっかり正解できました！');
  const existingNoteIdx = db.schoolNotes.findIndex((n) => n.id === noteId);
  const autoNote = {
    id: noteId,
    createdAt: new Date().toISOString(),
    subject: print.problems[0]?.subject || '算数・数学',
    title: noteTitle,
    memo: noteMemo,
    extractedTopics: [print.grade, '赤ペン採点振り返り', ...wrongTips.slice(0, 2)],
    aiSummary: wrongTips.length > 0
      ? `今回の赤ペン採点で ${wrongTips.length} 問の復習ポイントが見つかりました。まちがい集と勉強法AIに反映済みです！`
      : '素晴らしい正答率です！この調子で次のプリントも進めましょう。',
  };
  if (existingNoteIdx >= 0) {
    db.schoolNotes[existingNoteIdx] = autoNote;
  } else {
    db.schoolNotes.unshift(autoNote);
  }
  db.lastAdvice = await generatePersonalizedAdvice({
    settings: { ...db.settings, allowAiApi: aiAllowed },
    weeklyPrints: db.weeklyPrints || [],
    wrongBank: db.wrongBank || [],
    schoolNotes: db.schoolNotes || [],
  });
  }

  saveStore(store);
  res.json({
    print,
    wrongBank: db.wrongBank,
    schoolNotes: db.schoolNotes,
    lastAdvice: db.lastAdvice,
    source: grading.source,
    aiGauge: getAiGaugeSnapshot(req, user, db),
  });
});

app.patch('/api/prints/:id/grade-item', (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const print = findPrintFlexible(db.weeklyPrints, req.params.id);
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
    const validSubjs = ['国語', '算数・数学', '英語', '理科', '社会'];
    const detectedSubj = validSubjs.includes(item.detectedSubject) ? item.detectedSubject : '国語';
    const prob =
      print.problems.find((p) => p.id === problemId) || {
        id: problemId,
        subject: detectedSubj,
        grade: print.grade,
        difficulty: print.difficulty,
        unit: '画像直接採点',
        akitaTag: '写真読み取り採点',
        question: item.detectedQuestion || '画像から読み取った問題',
        hint: item.redPenTip || '',
        answer: item.studentAnswerRead || '',
        explanation: item.reason || '',
        estimatedMinutes: 5,
      };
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

  const circleCount = print.gradingResults.filter((r) => r.mark === '○').length;
  print.hanamaruEarned =
    print.gradingResults.length > 0 && circleCount / print.gradingResults.length >= 0.8;
  upsertGradingHistory(db, print);

  saveStore(store);
  res.json({ print, wrongBank: db.wrongBank });
});

app.post('/api/prints/:id/recheck-item', async (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const pro = isProActive(req, user);
  const print = findPrintFlexible(db.weeklyPrints, req.params.id);
  if (!print || !print.gradingResults) {
    return res.status(404).json({ error: '採点済みのプリントが見つかりません' });
  }

  const { problemId, correctedAnswerText, appealComment } = req.body || {};
  const item = print.gradingResults.find((r) => r.problemId === problemId);
  if (!item) {
    return res.status(404).json({ error: '対象の問題が見つかりません' });
  }

  const validSubjs = ['国語', '算数・数学', '英語', '理科', '社会'];
  const detectedSubj = validSubjs.includes(item.detectedSubject) ? item.detectedSubject : '国語';
  const builtinProb = print.problems.find((p) => p.id === problemId);
  const prob = builtinProb || {
    id: problemId,
    subject: detectedSubj,
    grade: print.grade,
    difficulty: print.difficulty,
    unit: '画像直接採点',
    akitaTag: '写真読み取り採点',
    question: item.detectedQuestion || '画像から読み取った問題',
    hint: item.redPenTip || '',
    answer: '',
    explanation: item.reason || '',
    estimatedMinutes: 5,
  };

  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const rechecked = await recheckGradedItem({
    problem: prob,
    isPhotoDetected: !builtinProb,
    currentResult: item,
    correctedAnswerText,
    appealComment,
    settings: { ...db.settings, allowAiApi: aiAllowed },
  });
  if (rechecked.source === 'gemini') {
    consumeAiGauge(req, user, db, 2);
  }

  item.mark = rechecked.mark;
  item.studentAnswerRead = rechecked.studentAnswerRead;
  item.redPenTip = rechecked.redPenTip;
  item.reason = rechecked.reason;
  if (rechecked.mark === '○') {
    item.isHandwritingIssue = false;
  }

  const circleCount = print.gradingResults.filter((r) => r.mark === '○').length;
  print.hanamaruEarned =
    print.gradingResults.length > 0 && circleCount / print.gradingResults.length >= 0.8;

  const existingWrong = db.wrongBank.find(
    (w) => w.originalPrintId === print.id && w.problem.id === problemId
  );
  if (rechecked.mark === '○') {
    if (existingWrong) existingWrong.resolved = true;
  } else if (existingWrong) {
    existingWrong.mark = rechecked.mark;
    existingWrong.reason = rechecked.reason;
    existingWrong.redPenTip = rechecked.redPenTip;
    existingWrong.resolved = false;
  }
  upsertGradingHistory(db, print);

  saveStore(store);
  res.json({
    print,
    wrongBank: db.wrongBank,
    verdictMessage: rechecked.verdictMessage,
    aiGauge: getAiGaugeSnapshot(req, user, db),
  });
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
  const { user, db } = resolveUser(req, store);
  const pro = isProActive(req, user);
  const { subject, title, memo, imageDataUrl } = req.body || {};
  if (!isValidImageDataUrl(imageDataUrl)) {
    return res.status(400).json({ error: '無効な画像形式です（PNG/JPEG/WEBPのみ対応）' });
  }
  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const analysis = await analyzeSchoolNote({
    subject: subject || '算数・数学',
    title: title || '学校のノート',
    memo: memo || '',
    imageDataUrl,
    settings: { ...db.settings, allowAiApi: aiAllowed },
  });
  if (analysis.source === 'gemini') {
    consumeAiGauge(req, user, db, 2);
  }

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
  res.json({ note, schoolNotes: db.schoolNotes, source: analysis.source, aiGauge: getAiGaugeSnapshot(req, user, db) });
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
  const { user, db } = resolveUser(req, store, res);
  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const advice = await generatePersonalizedAdvice({
    settings: { ...db.settings, allowAiApi: aiAllowed },
    weeklyPrints: db.weeklyPrints || [],
    wrongBank: db.wrongBank || [],
    schoolNotes: db.schoolNotes || [],
  });
  if (advice?.source === 'gemini') {
    consumeAiGauge(req, user, db, 5);
  }
  db.lastAdvice = advice;
  saveStore(store);
  res.json({ advice, aiGauge: getAiGaugeSnapshot(req, user, db) });
});

app.post('/api/problems/similar', async (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store, res);
  if (!isProActive(req, user)) {
    return res.status(403).json({ error: '類題生成はプレミアムプラン限定です' });
  }
  const { problem } = req.body || {};
  if (!problem) return res.status(400).json({ error: 'problem is required' });
  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const result = await generateSimilarProblems({ problem, settings: { ...db.settings, allowAiApi: aiAllowed } });
  if (result.source === 'gemini') {
    consumeAiGauge(req, user, db, 5);
    saveStore(store);
  }
  res.json({ ...result, aiGauge: getAiGaugeSnapshot(req, user, db) });
});

app.post('/api/chat-question', async (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store, res);
  if (!isProActive(req, user)) {
    return res.status(403).json({ error: '先生チャットはプレミアムプラン限定です' });
  }
  const { problem, studentAnswerRead, redPenComment, question, history } = req.body || {};
  if (!problem || !question) {
    return res.status(400).json({ error: 'problem and question are required' });
  }
  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const result = await answerQuestionInContext({
    problem,
    studentAnswerRead,
    redPenComment,
    question,
    history,
    settings: { ...db.settings, allowAiApi: aiAllowed },
  });
  if (result.source === 'gemini') {
    consumeAiGauge(req, user, db, 2);
    saveStore(store);
  }
  res.json({ ...result, aiGauge: getAiGaugeSnapshot(req, user, db) });
});

app.get('/api/monthly-report', async (req, res) => {
  const store = loadStore();
  const { db } = resolveUser(req, store);
  const targetMonth = typeof req.query.month === 'string' ? req.query.month : undefined;
  const report = await buildMonthlyReport({ db, targetMonth });
  res.json({ monthly_report: report });
});

// ================= 保護者連携 API（暗号乱数ペアリングコード方式） =================

app.post('/api/family/code', (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store);
  const code = crypto
    .randomBytes(4)
    .toString('hex')
    .toUpperCase()
    .replace(/(.{4})(.{4})/, 'MR-$1-$2');
  user.familyLinkCode = code;
  user.familyLinkCodeExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  saveStore(store);
  res.json({ code, expiresAt: user.familyLinkCodeExpiresAt });
});

app.post('/api/family/link', authRateLimit, (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store);
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ error: '連携コードを入力してください' });

  const student = store.users.find(
    (u) =>
      u.familyLinkCode === code &&
      (!u.familyLinkCodeExpiresAt || Date.now() < u.familyLinkCodeExpiresAt)
  );
  if (!student) {
    return res.status(404).json({ error: '連携コードが見つからないか期限切れです' });
  }
  if (student.id === user.id) {
    return res.status(400).json({ error: '自分自身のアカウントとは連携できません' });
  }
  user.linkedStudentId = student.id;
  saveStore(store);
  res.json({ linkedStudentName: student.displayName, linkedStudentId: student.id });
});

app.post('/api/family/unlink', (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store);
  delete user.linkedStudentId;
  delete user.familyLinkCode;
  delete user.familyLinkCodeExpiresAt;
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/family/summary', (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store);
  if (!user.linkedStudentId) {
    return res.json({ linked: false });
  }
  const student = store.users.find((u) => u.id === user.linkedStudentId);
  const sDb = store.workspaces[user.linkedStudentId];
  if (!student || !sDb) {
    return res.json({ linked: false });
  }

  const gradedPrints = (sDb.weeklyPrints || []).filter((p) => p.status === '採点済み');
  const allRes = gradedPrints.flatMap((p) => p.gradingResults || []);
  const okCount = allRes.filter((r) => r.mark === '○').length;
  const accuracy = allRes.length > 0 ? Math.round((okCount / allRes.length) * 100) : 0;
  const unresolvedWrong = (sDb.wrongBank || []).filter((w) => !w.resolved);

  res.json({
    linked: true,
    studentName: sDb.settings?.studentName || student.displayName,
    grade: sDb.settings?.grade || '小5',
    gradedDays: gradedPrints.length,
    totalAnswered: allRes.length,
    accuracy,
    unresolvedCount: unresolvedWrong.length,
    weakUnits: [...new Set(unresolvedWrong.map((w) => w.problem.unit))].slice(0, 3),
    recentNotes: (sDb.schoolNotes || []).slice(0, 4).map((n) => ({
      id: n.id,
      title: n.title,
      memo: n.memo,
      createdAt: n.createdAt,
    })),
    cheerMessage: sDb.guardianCheerMessage || '',
  });
});

app.post('/api/family/cheer', (req, res) => {
  const store = loadStore();
  const { user } = resolveUser(req, store);
  if (!user.linkedStudentId || !store.workspaces[user.linkedStudentId]) {
    return res.status(400).json({ error: '連携中の生徒がいません' });
  }
  const message = String(req.body?.message || '').trim().slice(0, 120);
  store.workspaces[user.linkedStudentId].guardianCheerMessage = message;
  saveStore(store);
  res.json({ ok: true, message });
});

// ================= 理解度チェックテスト & 途中式ステップ判定 API =================

app.post('/api/understanding-test/create', (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const { subject, count } = req.body || {};
  const maxAllowed = !isProActive(req, user) ? 3 : user?.billingCycle === 'advance' ? 10 : 20;
  const targetCount = Math.min(maxAllowed, Math.max(1, Number(count) || 5));

  const targetSubjects =
    subject && subject !== '全教科'
      ? [subject]
      : db.settings.subjects?.length
      ? db.settings.subjects
      : ['算数・数学', '国語', '英語', '理科', '社会'];

  // 未解決のまちがい集から優先的に出題し、不足分をテンプレートから生成
  const weakProblems = (db.wrongBank || [])
    .filter((w) => !w.resolved && targetSubjects.includes(w.problem.subject))
    .slice(0, Math.min(2, targetCount))
    .map((w, idx) => ({
      ...w.problem,
      id: `utest-weak-${Date.now()}-${idx}`,
      unit: `【弱点チェック】${w.problem.unit}`,
    }));

  const remain = targetCount - weakProblems.length;
  const generated =
    remain > 0
      ? generateProblemsFromTemplates({
          grade: db.settings.grade,
          difficulty: db.settings.difficulty,
          subjects: targetSubjects,
          count: remain,
        })
      : [];

  res.json({
    testId: `utest-${Date.now()}`,
    createdAt: new Date().toISOString(),
    problems: [...weakProblems, ...generated].slice(0, targetCount),
  });
});

app.post('/api/understanding-test/grade', async (req, res) => {
  const store = loadStore();
  const { user, db } = resolveUser(req, store);
  const pro = isProActive(req, user);
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: '採点するテスト問題がありません' });
  }
  const quota = checkAndIncrementFreeGradeQuota(db, pro, user?.billingCycle);
  if (!quota.allowed) {
    return res.status(403).json({
      error: '無料プランの採点・テスト診断は1日2回までです。プレミアムプランで無制限＆AI API診断を解放できます。',
    });
  }

  const aiAllowed = getEffectiveAiAllow(req, user, db);
  const graded = await gradeStepByStepTest({ items, settings: { ...db.settings, allowAiApi: aiAllowed } });
  if (graded.source === 'gemini') {
    consumeAiGauge(req, user, db, 5);
  }
  const wrongTips = [];

  for (const r of graded.results) {
    if (r.mark !== '○') {
      const src = items.find((i) => i.problem.id === r.problemId);
      if (!src) continue;
      wrongTips.push(`【${src.problem.unit}】${r.redPenTip}`);
      db.wrongBank.unshift({
        id: `wrong-utest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        problem: src.problem,
        originalPrintId: `utest-${Date.now()}`,
        originalDate: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
        mark: r.mark,
        reason: `${r.understandingDiagnosis} ${r.reason}`,
        isHandwritingIssue: false,
        mistakeTag: r.mistakeTag || '計算ミス',
        redPenTip: r.redPenTip,
        reviewedCount: 0,
        resolved: false,
      });
    }
  }

  // 理解度テストの結果も成績履歴へ自動保存（月間成績表のグラフに即反映）
  const okCount = graded.results.filter((r) => r.mark === '○').length;
  const acc = Math.round((okCount / graded.results.length) * 100);
  const todayStr = new Date().toISOString().slice(0, 10);
  upsertGradingHistory(db, {
    id: `utest-sheet-${Date.now()}`,
    dayIndex: 1,
    dateStr: todayStr,
    gradedAt: new Date().toISOString(),
    title: `理解度テスト（${todayStr}）`,
    grade: db.settings.grade,
    difficulty: db.settings.difficulty,
    status: '採点済み',
    hanamaruEarned: acc >= 80,
    problems: items.map((it) => it.problem),
    gradingResults: graded.results.map((r) => {
      const src = items.find((i) => i.problem.id === r.problemId);
      return {
        ...r,
        detectedSubject: src?.problem?.subject || '算数・数学',
      };
    }),
  });
  db.schoolNotes.unshift({
    id: `utest-note-${Date.now()}`,
    createdAt: new Date().toISOString(),
    subject: items[0]?.problem?.subject || '算数・数学',
    title: `【理解度テスト結果】正答率${acc}%（${okCount}/${graded.results.length}問）`,
    memo:
      wrongTips.length > 0
        ? wrongTips.slice(0, 4).join(' ／ ')
        : '途中式・答えともにすべて正解！よく理解できています！',
    extractedTopics: [db.settings.grade, '理解度テスト', '途中式診断'],
    aiSummary:
      wrongTips.length > 0
        ? `途中式チェックで ${wrongTips.length} 問のつまずき箇所を特定し、まちがい集と勉強法に保存しました。`
        : '全問クリア！自信を持って次の単元へ進みましょう。',
  });

  db.lastAdvice = await generatePersonalizedAdvice({
    settings: { ...db.settings, allowAiApi: aiAllowed },
    weeklyPrints: db.weeklyPrints || [],
    wrongBank: db.wrongBank || [],
    schoolNotes: db.schoolNotes || [],
  });

  saveStore(store);
  res.json({
    source: graded.source,
    results: graded.results,
    wrongBank: db.wrongBank,
    schoolNotes: db.schoolNotes,
    lastAdvice: db.lastAdvice,
    aiGauge: getAiGaugeSnapshot(req, user, db),
  });
});

// ================= 不具合・エラー報告 API（日次メンテナンス用） =================
const BUG_REPORTS_FILE = path.join(__dirname, 'bug_reports.json');

function loadBugReports() {
  try {
    if (!fs.existsSync(BUG_REPORTS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(BUG_REPORTS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function scrubApiKeys(raw) {
  return String(raw || '')
    .replace(/AIza[0-9A-Za-z\-_]{10,}/g, '[REDACTED_KEY]')
    .replace(/AQ\.[0-9A-Za-z\-_.]{10,}/g, '[REDACTED_KEY]')
    .replace(/sk-[0-9A-Za-z\-_]{12,}/g, '[REDACTED_KEY]');
}

app.post('/api/bug-reports', authRateLimit, (req, res) => {
  const b = req.body || {};
  const screen = String(b.screen || '不明').slice(0, 80);
  const errorText = scrubApiKeys(String(b.errorText || '').slice(0, 1200));
  const userNote = scrubApiKeys(String(b.userNote || '').slice(0, 1200));
  const platform = String(b.platform || 'iOS').slice(0, 40);
  const appVersion = String(b.appVersion || '2.0').slice(0, 40);
  const osVersion = String(b.osVersion || '').slice(0, 60);
  if (!errorText.trim() && !userNote.trim()) {
    return res.status(400).json({ error: 'エラー内容またはメモを入力してください' });
  }
  const entry = {
    id: `bug-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    createdAt: new Date().toISOString(),
    status: 'open',
    platform,
    appVersion,
    osVersion,
    screen,
    errorText,
    userNote,
  };
  const list = loadBugReports();
  list.unshift(entry);
  fs.writeFileSync(BUG_REPORTS_FILE, JSON.stringify(list.slice(0, 500), null, 2), 'utf8');
  res.json({ ok: true, id: entry.id, message: 'エラー報告を受け付けました。日次アップデートで確認・修正します！' });
});

app.get('/api/bug-reports', (req, res) => {
  const expected = String(process.env.ADMIN_BUG_REPORT_TOKEN || '').trim();
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const supplied = String(req.headers['x-admin-token'] || bearer || '').trim();
  if (!expected) {
    return res.status(403).json({ error: '管理トークン（ADMIN_BUG_REPORT_TOKEN）が未設定のため一覧取得は無効です' });
  }
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: '認証が必要です' });
  }
  const list = loadBugReports();
  res.json({ count: list.length, reports: list.slice(0, 100) });
});

app.get('/privacy', (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'public', 'privacy.html'));
});

app.get('/terms', (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'public', 'terms.html'));
});

const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err?.message || err);
  if (res.headersSent) return;
  res.status(err?.status || 500).json({ error: 'サーバーエラーが発生しました。しばらくしてからお試しください。' });
});

const PORT = process.env.PORT || 3001;
await restoreStoreFromExternalIfNeeded(ENC_DB_PATH);
app.listen(PORT, () => {
  console.log(`Marutsuke Sensei server running at http://localhost:${PORT} (persistence: ${getPersistenceDriverName()})`);
});
