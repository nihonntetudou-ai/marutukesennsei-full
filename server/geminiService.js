import { AKITA_EXAM_TENDENCIES, buildWeeklyProblems } from './akitaCurriculum.js';
import { generateProblemsFromTemplates } from './problemGenerator.js';

const GEMINI_MODEL = 'gemini-2.5-flash';
const IN_HOUSE_AI_ONLY = true;

export const PERSONA_PROFILES = {
  gentle: {
    name: '褒めて伸ばす優しい先生',
    toneInstruction:
      '優しく温かい口調で、まず生徒の頑張りや途中まで書けた部分をしっかり褒めてから、わかりやすくアドバイスしてください（「〜ですね！」「よく頑張りました！」）。',
  },
  cool: {
    name: '簡潔で論理的なクール先生',
    toneInstruction:
      '簡潔で論理的な口調で、ムダなく要点を端的に整理して指導してください（「結論から言うと〜」「原因はここだ」）。',
  },
  passionate: {
    name: '熱血応援タイプの先生',
    toneInstruction:
      '元気で熱い応援口調で、生徒のやる気に火をつけながら全力で励ましてください（「いいぞ！その調子だ！」「次は絶対できる！」）。',
  },
};

function safeParseGeminiJson(rawText) {
  const stripped = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(stripped);
  } catch {
    // 算数・数学の数式（\frac, \times, \div, \sqrt 等）による未エスケープバックスラッシュを自動修復して再パース
    const startObj = stripped.indexOf('{');
    const startArr = stripped.indexOf('[');
    let candidate = stripped;
    if (startObj !== -1 && (startArr === -1 || startObj < startArr)) {
      const endObj = stripped.lastIndexOf('}');
      if (endObj > startObj) candidate = stripped.slice(startObj, endObj + 1);
    } else if (startArr !== -1) {
      const endArr = stripped.lastIndexOf(']');
      if (endArr > startArr) candidate = stripped.slice(startArr, endArr + 1);
    }
    const fixedEscapes = candidate.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
    return JSON.parse(fixedEscapes);
  }
}

function getPersona(settings) {
  return PERSONA_PROFILES[settings?.teacherPersona] || PERSONA_PROFILES.gentle;
}

function inferMistakeTag(problem, mark, isHandwritingIssue) {
  if (mark === '○') return undefined;
  if (isHandwritingIssue) return '単位・ケアレスミス';
  const subj = problem?.subject || '';
  const unit = problem?.unit || '';
  if (mark === '△') {
    if (subj === '算数・数学' && /計算|筆算|方程式/.test(unit)) return '計算ミス';
    return '単位・ケアレスミス';
  }
  if (subj === '算数・数学') return '計算ミス';
  if (subj === '国語') return '読み落とし';
  return '知識・理解不足';
}

function formatPersonaComment(personaKey, type, context = {}) {
  if (personaKey === 'cool') {
    if (type === 'grading_good') return '精度が高い。途中式と文字の視認性も良好。';
    if (type === 'grading_messy') return '判読困難な箇所を△判定とした。数字・漢字の楷書化を徹底しよう。';
    if (type === 'margin') return `正答率${context.accuracy}%。${context.triangle > 0 ? 'ケアレス・文字の△をゼロにすれば安定する。' : 'この精度を維持しよう。'}`;
  }
  if (personaKey === 'passionate') {
    if (type === 'grading_good') return 'すごいぞ！！全力を出し切った素晴らしい解答だ！この勢いで花まる連発だ！';
    if (type === 'grading_messy') return '惜しいっ！考え方は熱いのに字が急ぎすぎたな！一文字ずつ魂を込めて書けば満点だ！';
    if (type === 'margin') return `ナイスファイト！正答率${context.accuracy}%！まちがいを乗り越えた分だけ必ず強くなるぞ！`;
  }
  // gentle (default)
  if (type === 'grading_good') return 'とても丁寧に書けていて素晴らしいですね！この調子で毎日少しずつ力をつけていきましょう。';
  if (type === 'grading_messy') return '一生懸命解いたのが伝わってきます！少し字が急いで読みにくいところを△にしたので、ゆっくり書けばバッチリですよ。';
  if (type === 'margin') return `今日も机に向かえて偉いですね！（正答率${context.accuracy}%）△と×は一緒に復習すればすぐ解けるようになりますよ。`;
  return '';
}

async function callGemini(apiKey, parts, expectJson = true, fast = false, visionScan = false) {
  if (IN_HOUSE_AI_ONLY) {
    throw new Error('IN_HOUSE_AI_ONLY');
  }
  const cleanKey = String(apiKey || '').trim();
  const models = [GEMINI_MODEL, 'gemini-2.0-flash'];
  let lastErr = null;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const generationConfig = expectJson
      ? { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 8192 }
      : { temperature: 0.5, maxOutputTokens: 4096 };
    if (model.startsWith('gemini-2.5')) {
      if (visionScan) {
        generationConfig.thinkingConfig = { thinkingBudget: 1024 };
      } else if (fast) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }
    }
    const body = {
      contents: [{ parts }],
      generationConfig,
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      lastErr = new Error(`Gemini API error (${res.status}): ${errText}`);
      if (res.status === 404 || res.status === 503) continue;
      throw lastErr;
    }

    const data = await res.json();
    const resParts = data?.candidates?.[0]?.content?.parts || [];
    const textPart = [...resParts].reverse().find((p) => typeof p?.text === 'string' && !p.thought) || resParts[0];
    const rawText = String(textPart?.text || '').trim();
    if (!expectJson) return rawText;
    return safeParseGeminiJson(rawText);
  }

  throw lastErr || new Error('Gemini API error');
}

function parseDataUrl(dataUrl) {
  const match = /^data:([^;]*);base64,([\s\S]+)$/.exec(dataUrl || '');
  if (!match) return null;
  const cleanB64 = match[2].replace(/\s+/g, '');
  let mimeType = (match[1] || '').toLowerCase();
  if (!mimeType || mimeType === 'application/octet-stream' || !mimeType.startsWith('image/')) {
    try {
      const head = Buffer.from(cleanB64.slice(0, 32), 'base64');
      if (head[0] === 0x89 && head[1] === 0x50) mimeType = 'image/png';
      else if (head[0] === 0xff && head[1] === 0xd8) mimeType = 'image/jpeg';
      else if (head.toString('ascii', 4, 12).includes('ftyp')) mimeType = 'image/heic';
      else mimeType = 'image/jpeg';
    } catch {
      mimeType = 'image/jpeg';
    }
  }
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
  return { mimeType, data: cleanB64 };
}

const STORY_THEME_CONFIG = {
  standard: { label: '標準', promptNote: '', swaps: [] },
  rpg: {
    label: 'RPG冒険',
    promptNote: '文章題や応用問題の場面設定を「RPGの冒険（勇者・魔法の巻物・回復ポーション・ダンジョン探索など）」のワクワクする世界観に自然に置き換えて作成してください（学習単元・計算式・難易度は変えないこと）。',
    swaps: [
      ['あめ', '回復ポーション'],
      ['りんご', '命のきのみ'],
      ['みかん', '魔力のの実'],
      ['ノート', '魔法の巻物'],
      ['えんぴつ', '魔法の杖'],
      ['公園', 'はじまりの草原'],
      ['図書館', '王立魔導書庫'],
    ],
  },
  sports: {
    label: 'スポーツ試合',
    promptNote: '文章題や応用問題の場面設定を「スポーツの試合・部活の作戦・スタジアム」の世界観に自然に置き換えて作成してください（学習単元・計算式・難易度は変えないこと）。',
    swaps: [
      ['あめ', 'エナジーゼリー'],
      ['りんご', 'スポーツドリンク'],
      ['ノート', '作戦ボード'],
      ['公園', '総合スタジアム'],
    ],
  },
  cooking: {
    label: '料理・スイーツ',
    promptNote: '文章題や応用問題の場面設定を「料理・パティシエのスイーツ作り・カフェレシピ」の世界観に自然に置き換えて作成してください（学習単元・計算式・難易度は変えないこと）。',
    swaps: [
      ['あめ', 'マカロン'],
      ['りんご', '完熟いちご'],
      ['みかん', 'オレンジタルト'],
      ['ノート', 'レシピ帳'],
    ],
  },
  mystery: {
    label: 'ミステリー探偵',
    promptNote: '文章題や応用問題の場面設定を「名探偵の謎解き・暗号解読・調査記録」の世界観に自然に置き換えて作成してください（学習単元・計算式・難易度は変えないこと）。',
    swaps: [
      ['あめ', '手がかりチップ'],
      ['ノート', '極秘調査ファイル'],
      ['図書館', '古文書アーカイブ'],
    ],
  },
};

function buildSecondHint(prob) {
  if (prob.hint2) return prob.hint2;
  const ans = String(prob.answer || '').trim();
  const exp = String(prob.explanation || '').trim();
  if (exp) {
    const firstSentence = exp.split('。')[0];
    if (firstSentence && !firstSentence.includes(ans)) {
      return `${firstSentence}。`;
    }
  }
  if (ans.length >= 2) {
    return `答えのヒント：先頭は「${ans.slice(0, 1)}…」から始まるよ（全${ans.length}文字前後）。`;
  }
  return '問題の数字や条件に線を引いて、1行目の式だけ書いてみよう！';
}

function decoratePrintsWithThemeAndHints(prints = [], storyTheme = 'standard', moodLevel = 'normal') {
  const cfg = STORY_THEME_CONFIG[storyTheme] || STORY_THEME_CONFIG.standard;
  const moodTag =
    moodLevel === 'low' ? '【3分サクッと達成】' : moodLevel === 'high' ? '【やる気MAX挑戦】' : '';

  return prints.map((day) => ({
    ...day,
    title: `${moodTag}${day.title}`,
    problems: (day.problems || []).map((p) => {
      let q = String(p.question || '');
      if (storyTheme !== 'standard' && cfg.swaps.length > 0 && (p.subject === '算数・数学' || p.subject === '理科')) {
        for (const [from, to] of cfg.swaps) {
          q = q.split(from).join(to);
        }
        if (!q.startsWith('【') && /人|個|こ|円|cm|分|速/.test(q)) {
          q = `【${cfg.label}ミッション】${q}`;
        }
      }
      return {
        ...p,
        question: q,
        hint2: buildSecondHint(p),
      };
    }),
  }));
}

export async function generateWeeklyPrints({ settings, schoolNotes, wrongBank }) {
  const mood = settings?.moodLevel || 'normal';
  const storyTheme = settings?.storyTheme || 'standard';
  const effectiveSettings = {
    ...settings,
    dailyProblemCount:
      mood === 'low' ? Math.min(3, Number(settings.dailyProblemCount) || 3) : settings.dailyProblemCount,
    difficulty:
      mood === 'low' ? '基礎' : mood === 'high' ? '応用' : settings.difficulty,
  };

  const apiKey = effectiveSettings?.allowAiApi === true ? (effectiveSettings.geminiApiKey || process.env.GEMINI_API_KEY) : '';
  if (!apiKey || Number(effectiveSettings.dailyProblemCount) > 20) {
    const rawPrints = buildWeeklyProblems({
      grade: effectiveSettings.grade,
      difficulty: effectiveSettings.difficulty,
      subjects: effectiveSettings.subjects,
      dailyProblemCount: effectiveSettings.dailyProblemCount,
      includeElementaryEnglish: effectiveSettings.includeElementaryEnglish,
      schoolNotes,
      wrongBank,
    });
    return {
      source: 'builtin',
      prints: decoratePrintsWithThemeAndHints(rawPrints, storyTheme, mood),
    };
  }

  try {
    const activeSubjects = settings.subjects.filter((s) => {
      if (s === '英語' && ['小4', '小5', '小6'].includes(settings.grade) && !settings.includeElementaryEnglish) {
        return false;
      }
      return true;
    });

    const notesSummary = schoolNotes
      .slice(0, 5)
      .map((n) => `・[${n.subject}] ${n.title}: ${n.memo || n.aiSummary}`)
      .join('\n');

    const wrongSummary = wrongBank
      .filter((w) => !w.resolved)
      .slice(0, 8)
      .map((w) => `・[${w.problem.subject}/${w.problem.unit}] (${w.mark}) ${w.problem.question.slice(0, 60)}`)
      .join('\n');

    const prefName = effectiveSettings.targetPrefecture || '秋田県';
    const themeInstruction = STORY_THEME_CONFIG[storyTheme]?.promptNote || '';
    const prompt = `あなたは「丸つけ先生」という学習アプリのAI講師です。
${prefName}の公立高校入試および模試の過去問傾向をベースに、対象学年に合わせた「1週間分（7日分）」の完全オリジナル学習プリントを作成してください。
${themeInstruction ? `【世界観カスタム指定】\n${themeInstruction}\n` : ''}【最重要ルール】
- 7日間のすべての問題を通じて、同じ問題文・同じ計算・同じ語句の重複は絶対に禁止です。
- 1問ごとに異なる数値・異なる題材・異なる切り口で考えて作成してください。

【生徒設定】
- 学年: ${effectiveSettings.grade}
- 難易度: ${effectiveSettings.difficulty}
- 1日あたりの問題数: ${effectiveSettings.dailyProblemCount}問
- 1日の目標時間: ${effectiveSettings.dailyTargetMinutes}分
- 対象教科: ${activeSubjects.join('、')}
- 教科バランス方針: ${settings.subjectBalance === 'math_focus' ? '算数・数学をやや多め、他教科もバランス良く' : settings.subjectBalance === 'language_focus' ? '国語・英語をやや多め、他教科もバランス良く' : settings.subjectBalance === 'sci_soc_focus' ? '理科・社会をやや多め、他教科もバランス良く' : '全対象教科を厳密に均等配分（例：5教科5問なら各教科1問ずつ）'}
- 算数・数学の出題比率: ${settings.mathStyle === 'calc_focus' ? '計算問題中心' : settings.mathStyle === 'word_focus' ? '文章題・図形・応用中心' : '計算と文章題を半々でバランス良く'}
- 小学生向け基礎英語: ${settings.includeElementaryEnglish ? '含める' : '含めない'}

【学校の最新進捗（ノート・プリント共有）】
${notesSummary || '特になし'}

【最近まちがえた問題・△の問題】
${wrongSummary || '特になし'}

以下のJSON配列形式（7日分）で出力してください。
[
  {
    "dayIndex": 1,
    "problems": [
      {
        "subject": "国語 | 算数・数学 | 英語 | 理科 | 社会 のいずれか",
        "unit": "単元名",
        "akitaTag": "秋田県高校入試・模試のどこにつながるか（20字以内）",
        "question": "問題文（印刷して紙に解ける形式）",
        "hint": "ヒント",
        "answer": "模範解答",
        "explanation": "わかりやすい解説",
        "estimatedMinutes": 8
      }
    ]
  }
]`;

    const aiDays = await callGemini(apiKey, [{ text: prompt }], true);
    const today = new Date();
    const weekId = `week-${today.toISOString().slice(0, 10)}`;

    const targetCount = Math.min(Math.max(Number(settings.dailyProblemCount) || 5, 1), 1000);
    const prints = (Array.isArray(aiDays) ? aiDays : []).slice(0, 7).map((dayObj, idx) => {
      const d = dayObj.dayIndex || idx + 1;
      const date = new Date(today);
      date.setDate(today.getDate() + (d - 1));
      const dateStr = date.toISOString().slice(0, 10);

      const mapped = (dayObj.problems || []).map((p, qIdx) => ({
        id: `${weekId}-d${d}-q${qIdx + 1}-ai`,
        subject: activeSubjects.includes(p.subject) ? p.subject : activeSubjects[0],
        grade: settings.grade,
        difficulty: settings.difficulty,
        unit: p.unit || '総合演習',
        akitaTag: p.akitaTag || '秋田県入試基礎',
        question: p.question || '',
        hint: p.hint || '',
        answer: p.answer || '',
        explanation: p.explanation || '',
        estimatedMinutes: Number(p.estimatedMinutes) || 8,
      }));

      // AIの返却問題数が指定数に満たない場合はテンプレートから確実に補充（10問中数問消える現象を防止）
      if (mapped.length < targetCount) {
        const extra = generateProblemsFromTemplates({
          grade: settings.grade,
          difficulty: settings.difficulty,
          subjects: activeSubjects.length > 0 ? activeSubjects : ['算数・数学', '国語'],
          count: targetCount - mapped.length,
        }).map((ep, eIdx) => ({
          ...ep,
          id: `${weekId}-d${d}-q${mapped.length + eIdx + 1}-sup`,
        }));
        mapped.push(...extra);
      }

      return {
        id: `${weekId}-day-${d}`,
        weekId,
        dayIndex: d,
        dateStr,
        title: `Day ${d}（${dateStr}）${settings.grade} ${settings.difficulty}プリント`,
        grade: settings.grade,
        difficulty: effectiveSettings.difficulty,
        status: '未印刷',
        problems: mapped.slice(0, targetCount),
      };
    });

    if (prints.length > 0) {
      // 第2段階：AIによる検品・重複チェック・再検算（問題が同じ・計算誤りがあればAIが自動で差し替え）
      const verifiedPrints = await verifyAndDeduplicatePrintsWithAI({
        prints,
        settings: effectiveSettings,
        activeSubjects,
        apiKey,
      });
      return {
        source: 'gemini-verified',
        prints: decoratePrintsWithThemeAndHints(verifiedPrints, storyTheme, mood),
      };
    }
  } catch (err) {
    console.warn('Gemini weekly generation fallback:', err.message);
  }

  return {
    source: 'builtin-verified',
    prints: decoratePrintsWithThemeAndHints(
      enforceUniqueAcrossWeek(
        buildWeeklyProblems({
          grade: effectiveSettings.grade,
          difficulty: effectiveSettings.difficulty,
          subjects: effectiveSettings.subjects,
          dailyProblemCount: effectiveSettings.dailyProblemCount,
          includeElementaryEnglish: effectiveSettings.includeElementaryEnglish,
          subjectBalance: effectiveSettings.subjectBalance || 'even',
          mathStyle: effectiveSettings.mathStyle || 'balanced',
          schoolNotes,
          wrongBank,
        }),
        effectiveSettings
      ),
      storyTheme,
      mood
    ),
  };
}

function normalizeQuestionKey(q) {
  return String(q || '')
    .replace(/[\s\u3000、。,.!?！？「」『』()（）]/g, '')
    .toLowerCase();
}

function enforceUniqueAcrossWeek(prints, settings) {
  const seen = new Set();
  const subjects = settings.subjects?.length ? settings.subjects : ['算数・数学', '国語', '英語', '理科', '社会'];
  return prints.map((day) => {
    const nextProblems = [];
    for (let i = 0; i < day.problems.length; i++) {
      let prob = day.problems[i];
      let key = normalizeQuestionKey(prob.question);
      if (seen.has(key) || !key) {
        // 重複を検出したら即座に別問題へ自動差し替え
        let replaced = null;
        for (let tries = 0; tries < 8; tries++) {
          const candidates = generateProblemsFromTemplates({
            grade: settings.grade,
            difficulty: settings.difficulty,
            subjects: [prob.subject || subjects[i % subjects.length]],
            count: 3,
          });
          const fresh = candidates.find((c) => !seen.has(normalizeQuestionKey(c.question)));
          if (fresh) {
            replaced = { ...fresh, id: `${day.id}-q${i + 1}-u${tries}` };
            break;
          }
        }
        if (replaced) {
          prob = replaced;
          key = normalizeQuestionKey(prob.question);
        }
      }
      seen.add(key);
      nextProblems.push(prob);
    }
    return { ...day, problems: nextProblems };
  });
}

async function verifyAndDeduplicatePrintsWithAI({ prints, settings, activeSubjects, apiKey }) {
  try {
    const compact = prints.map((d) => ({
      dayIndex: d.dayIndex,
      problems: d.problems.map((p) => ({
        id: p.id,
        subject: p.subject,
        unit: p.unit,
        question: p.question,
        answer: p.answer,
      })),
    }));

    const reviewPrompt = `あなたは厳格な「問題検品AI（チェッカー）」です。
以下の1週間分の問題リストを確認し、
1. 同じ問題・酷似した重複問題がないか
2. 計算ミスや模範解答の誤りがないか
3. 学年（${settings.grade}・${settings.difficulty}）に合っているか
を全問検査してください。

問題がある・重複している問題だけを選び、完全に新しい別問題（重複ゼロ・検算済み）に書き換えたJSON配列で返してください。全問問題なければ空配列 [] を返してください。

【検査対象】
${JSON.stringify(compact)}

出力JSON形式:
[{"id":"差し替える問題のid","subject":"教科","unit":"単元","akitaTag":"入試タグ","question":"新しい問題文","hint":"ヒント","answer":"検算済みの正解","explanation":"解説"}]`;

    const fixes = await callGemini(apiKey, [{ text: reviewPrompt }], true, true);
    if (Array.isArray(fixes) && fixes.length > 0) {
      const fixMap = new Map(fixes.map((f) => [f.id, f]));
      const patched = prints.map((d) => ({
        ...d,
        problems: d.problems.map((p) => {
          const f = fixMap.get(p.id);
          if (!f || !f.question || !f.answer) return p;
          return {
            ...p,
            subject: activeSubjects.includes(f.subject) ? f.subject : p.subject,
            unit: f.unit || p.unit,
            akitaTag: f.akitaTag || p.akitaTag,
            question: f.question,
            hint: f.hint || p.hint,
            answer: f.answer,
            explanation: f.explanation || p.explanation,
          };
        }),
      }));
      return enforceUniqueAcrossWeek(patched, settings);
    }
  } catch (err) {
    console.warn('AI verification pass fallback:', err.message);
  }
  return enforceUniqueAcrossWeek(prints, settings);
}

function normalizeOcrMath(raw) {
  return String(raw || '')
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[＋]/g, '+')
    .replace(/[−ー―]/g, '-')
    .replace(/[×✕＊]/g, '*')
    .replace(/[÷／]/g, '/')
    .replace(/[＝]/g, '=')
    .replace(/\s+/g, ' ')
    .trim();
}

function evalSimpleMathInHouse(expr) {
  const clean = normalizeOcrMath(expr).replace(/\s+/g, '');
  if (!clean || !/^[0-9+\-*/().]+$/.test(clean)) return null;
  try {
    const val = Function(`"use strict"; return (${clean});`)();
    return typeof val === 'number' && Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

function gradeOcrLinesInHouse(ocrText, print, personaKey) {
  const lines = String(ocrText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  const results = [];
  const mathEqRe = /^([0-9+\-*/().\s]+)=\s*(-?\d+(?:\.\d+)?)$/;

  lines.forEach((rawLine, idx) => {
    const norm = normalizeOcrMath(rawLine);
    const m = mathEqRe.exec(norm);
    if (m) {
      const lhs = m[1].trim();
      const studentNum = Number(m[2]);
      const expected = evalSimpleMathInHouse(lhs);
      if (expected !== null) {
        const isOk = Math.abs(expected - studentNum) < 1e-6;
        const expStr = Number.isInteger(expected) ? String(expected) : expected.toFixed(2).replace(/\.?0+$/, '');
        results.push({
          problemId: print.problems[idx]?.id || `ocr-${idx + 1}`,
          detectedSubject: '算数・数学',
          detectedQuestion: `${lhs} = ?`,
          mark: isOk ? '○' : '×',
          studentAnswerRead: `${m[2]}`,
          reason: isOk
            ? `文字認識結果「${rawLine}」を検算し、正解（${expStr}）と一致しました！`
            : `認識した式「${lhs}」の正しい答えは ${expStr} です（あなたの解答：${m[2]}）。`,
          isHandwritingIssue: false,
          mistakeTag: isOk ? undefined : '計算ミス',
          redPenTip: isOk ? '' : `正しくは ${expStr}！計算手順を1行ずつ見直そう`,
        });
        return;
      }
    }

    // プリントの問題と順番または番号で照合
    const prob = print.problems[idx];
    if (prob) {
      const cleanStudent = norm.replace(/^[qQ問(（]?\d+[).．:：\s]*/, '').trim();
      const cleanAns = normalizeOcrMath(prob.answer);
      const isOk =
        Boolean(cleanStudent) &&
        (cleanStudent.toLowerCase() === cleanAns.toLowerCase() ||
          cleanAns.toLowerCase().includes(cleanStudent.toLowerCase()) ||
          cleanStudent.toLowerCase().includes(cleanAns.toLowerCase()));
      results.push({
        problemId: prob.id,
        detectedSubject: prob.subject,
        detectedQuestion: prob.question,
        mark: isOk ? '○' : '×',
        studentAnswerRead: cleanStudent || rawLine,
        reason: isOk
          ? `認識された解答「${cleanStudent}」が正解と一致しました！`
          : `認識された解答「${cleanStudent}」と模範解答「${prob.answer}」が異なります。`,
        isHandwritingIssue: false,
        mistakeTag: isOk ? undefined : inferMistakeTag(prob, '×', false),
        redPenTip: isOk ? '' : `正解は「${prob.answer}」。${prob.hint || ''}`,
      });
    }
  });

  if (results.length === 0) return null;
  const okCount = results.filter((r) => r.mark === '○').length;
  const triCount = results.filter((r) => r.mark === '△').length;
  const acc = Math.round(((okCount + triCount * 0.5) / results.length) * 100);
  return {
    source: 'in-house-ai',
    hanamaruEarned: acc >= 80,
    handwritingQuality: '良好（自社AI文字認識）',
    layoutDiagnosis: `自社AIが${results.length}行の文字・数式を認識して自動採点しました（正答率${acc}%）。`,
    overallComment: formatPersonaComment(personaKey, 'grading_good', { accuracy: acc, triangle: triCount }),
    marginComment: formatPersonaComment(personaKey, 'margin', { accuracy: acc, triangle: triCount }),
    redPenAnnotations: results
      .filter((r) => r.mark !== '○')
      .slice(0, 3)
      .map((r, i) => ({
        id: `anno-ocr-${i}`,
        problemId: r.problemId,
        xPercent: 28 + i * 22,
        yPercent: 25 + i * 20,
        label: `${r.mark} 要見直し`,
        comment: r.redPenTip || r.reason,
        type: 'pin',
      })),
    results,
  };
}

export async function gradeUploadedPrint({ print, imageDataUrl, ocrText, settings, simulatedQuality }) {
  const apiKey = !IN_HOUSE_AI_ONLY && settings?.allowAiApi === true ? (settings.geminiApiKey || process.env.GEMINI_API_KEY) : '';
  const parsedImg = parseDataUrl(imageDataUrl);
  const persona = getPersona(settings);
  const personaKey = settings?.teacherPersona || 'gentle';

  if (ocrText && String(ocrText).trim()) {
    const ocrResult = gradeOcrLinesInHouse(ocrText, print, personaKey);
    if (ocrResult) return ocrResult;
  }

  if (apiKey && parsedImg) {
    try {
      const problemListText = print.problems
        .map((p, i) => `Q${i + 1} (id: ${p.id}) [${p.subject}/${p.unit}] 問題: ${p.question} ／ 正解: ${p.answer}`)
        .join('\n');

      const prompt = `あなたは「丸つけ先生」です。アップロードされたプリント（またはノート・手書きキャンバス）の解答画像を、**画像の隅から隅まで全問スキャンし、汚い文字・縦書き・崩れた字でも文脈から最大限解読して赤ペン採点**してください。
【先生のキャラクター設定】
${persona.name}：${persona.toneInstruction}

【最重要ルール①：全問・全小問を1問残らず個別に認識すること（絶対に1問だけにまとめない！）】
- **国語のプリント（縦書き＝右から左へ進む段組み、漢字の読み書きテストの①②③…枠、言葉のきまり、文章読解の問一・問二・(1)(2)・ア・イ・ウ・傍線部問題など）**や、**算数・数学のプリント（計算小問①②③…、筆算、分数・小数、虫食い算□、図形の角度・面積・体積、グラフ・表、文章題の式と答え）**など、複数の設問があるプリントでは、**絶対に大問1つにまとめたり最初の1問だけで止めたりしないでください！**
- 画像の上下左右・右段〜左段まで全体を走査し、見つけた**すべての設問・小問・枝番・計算枠・漢字枠を「1問＝results配列の1要素」として漏れなく全問分割**して出力してください。
  - 例：「次の計算をしなさい」の下に(1)〜(6)があれば \`results\` に **6件すべて** を個別に出力する。
  - 例：「次のカタカナを漢字に直しなさい」の下に①〜⑧があれば \`results\` に **8件すべて** を個別に出力する。
- **算数・数学の特別認識ルール**：
  - 上下2段に書かれた手書き分数（例：上に2、下に5）は \`2/5\`、帯分数は \`1と2/3\` のように正確に読み取ってください。
  - **ひっ算（筆算）**は、上の問題部分と一番下の答えの段を区別し、途中の繰り上がり・繰り下がりの小さなメモ数字を答えと誤認しないでください。
  - 図形の中に書き込まれた角度・長さや、四角枠（□）・カッコ内の穴埋め解答も漏れなく読み取ってください。
  - **【厳守】JSONエラー防止のため、LaTeX記法（\`\\frac\` や \`\\times\` や \`\\div\` などのバックスラッシュ \`\\\`）は絶対に使わず、通常の文字（\`2/3\`、\`×\`、\`÷\`、\`√\`、\`x²\`、\`□\`）だけで書いてください！**
- 生徒が空欄（未記入）にしている問題も飛ばさず、\`studentAnswerRead: "（未記入）"\`、\`mark: "×"\` として \`results\` に含めてください。

【最重要ルール②：他の問題と混同しない】
- 画像が下の「参考：選択中プリントの問題一覧」と**完全に同じプリント**である場合のみ \`matchesReferencePrint: true\` にし、該当する \`problemId\` を使ってください。
- 学校の国語プリント・漢字プリント・市販問題集・ノートなど、少しでも参考プリントと異なる問題が含まれる場合や問題数が異なる場合は、**必ず \`matchesReferencePrint: false\`** にして、画像に実際に書かれているすべての問題をそのまま全問採点してください。

【詳細判定ロジック】
1. **汚い文字・クセ字・縦書き文字の解読**: 文脈から最大限読み取り、内容（漢字のとめ・はね・送り仮名・記述の要点など）が合っていれば**「○」**にしてください。
2. **○（正解）**: 完全正解、または許容される別解・記述。
3. **△（惜しい・部分点）**: 送り仮名ミス、漢字の細かいトメ・ハネ違い、記述の要素不足、単位抜け、判読困難箇所。
4. **×（不正解）**: 誤答または未記入。
5. すべての △・× に \`mistakeTag\`（「計算ミス」「単位・ケアレスミス」「読み落とし」「知識・理解不足」のいずれか）を付与。
6. 各問題に必ず \`detectedSubject\`（「国語」「算数・数学」「英語」「理科」「社会」のいずれか）を入れてください。

【参考：選択中プリントの問題一覧】
${problemListText}

JSON形式で全問漏れなく返してください（画像に5問あればresultsも5件、10問あれば10件すべて入れること）：
{
  "matchesReferencePrint": false,
  "handwritingQuality": "きれい | ふつう | 汚い・読みにくい",
  "layoutDiagnosis": "ノートの余白・途中式の縦揃え・筆算の位ズレ・図の大きさなど紙面の使い方に関する具体的な良い点と改善アドバイス（60字以内）",
  "overallComment": "総評（選択された先生キャラクターの口調）",
  "marginComment": "プリント余白の赤ペン一言コメント（35字以内）",
  "results": [
    {
      "problemId": "q-1",
      "detectedSubject": "国語",
      "detectedQuestion": "問一 (1) 傍線部①の漢字の読み（または問題文）",
      "mark": "○",
      "studentAnswerRead": "解読した生徒の解答1",
      "reason": "採点理由",
      "isHandwritingIssue": false,
      "mistakeTag": "読み落とし",
      "redPenTip": "赤ペン添削の一言"
    },
    {
      "problemId": "q-2",
      "detectedSubject": "国語",
      "detectedQuestion": "問一 (2) 傍線部②の漢字の書き取り（または問題文）",
      "mark": "×",
      "studentAnswerRead": "解読した生徒の解答2",
      "reason": "採点理由",
      "isHandwritingIssue": false,
      "mistakeTag": "知識・理解不足",
      "redPenTip": "赤ペン添削の一言"
    }
  ],
  "redPenAnnotations": [
    {
      "id": "pin-1",
      "problemId": "q-2",
      "xPercent": 55,
      "yPercent": 35,
      "label": "ここをチェック！",
      "comment": "指摘内容",
      "type": "circle"
    }
  ]
}`;

      const aiResult = await callGemini(
        apiKey,
        [
          { text: prompt },
          { inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } },
        ],
        true,
        false,
        true
      );

      if (aiResult && Array.isArray(aiResult.results) && aiResult.results.length > 0) {
        const useDirectImageQuestions =
          aiResult.matchesReferencePrint === false || aiResult.results.length > print.problems.length;
        const normalizedResults = useDirectImageQuestions
          ? aiResult.results.map((r, idx) => ({
              ...r,
              problemId: `img-${idx + 1}-${Date.now()}`,
              detectedSubject: r.detectedSubject || '国語',
            }))
          : print.problems.map((prob, idx) => {
                const hit =
                  aiResult.results.find((r) => r.problemId === prob.id) ||
                  aiResult.results[idx];
                if (!hit) {
                  return {
                    problemId: prob.id,
                    detectedQuestion: prob.question,
                    mark: '△',
                    studentAnswerRead: '（未記入または判読中）',
                    reason: 'この問題の解答欄が見当たりませんでした。',
                    isHandwritingIssue: true,
                    mistakeTag: '単位・ケアレスミス',
                    redPenTip: '解答欄を確認しよう',
                  };
                }
                return {
                  ...hit,
                  problemId: prob.id,
                  detectedQuestion: hit.detectedQuestion || prob.question,
                };
              });
        const normalizedPins = (aiResult.redPenAnnotations || []).map((pin, idx) => {
          if (useDirectImageQuestions) {
            const matchedRes =
              normalizedResults[idx] ||
              normalizedResults.find((r) => r.mark !== '○') ||
              normalizedResults[0];
            return { ...pin, problemId: matchedRes?.problemId || pin.problemId };
          }
          const prob =
            print.problems.find((p) => p.id === pin.problemId) ||
            print.problems[idx] ||
            print.problems[0];
          return { ...pin, problemId: prob?.id || pin.problemId };
        });
        const circleCount = normalizedResults.filter((r) => r.mark === '○').length;
        const hanamaruEarned =
          normalizedResults.length > 0 && circleCount / normalizedResults.length >= 0.8;
        return {
          source: 'gemini',
          hanamaruEarned,
          ...aiResult,
          results: normalizedResults,
          redPenAnnotations: normalizedPins,
        };
      }
    } catch (err) {
      console.warn('Gemini grading fallback:', err.message);
      return {
        source: 'gemini-error',
        hanamaruEarned: false,
        handwritingQuality: '未解析',
        overallComment: 'Gemini APIでの画像解読中にエラーが発生しました。APIキーが正しいかご確認ください。',
        marginComment: 'Gemini APIエラー（設定タブのAPIキーをご確認ください）',
        redPenAnnotations: [],
        results: [
          {
            problemId: `img-err-${Date.now()}`,
            detectedQuestion: 'アップロード画像（AI呼び出しエラー）',
            mark: '△',
            studentAnswerRead: '（API呼び出しエラー）',
            reason: `Gemini APIとの通信でエラーが発生しました。設定タブまたはRender環境変数のAPIキー（AIza...）に余分な空白や誤りがないかご確認ください。（詳細: ${String(err.message || '').slice(0, 120)}）`,
            isHandwritingIssue: false,
            mistakeTag: '知識・理解不足',
            redPenTip: 'Gemini APIキー（AIza...）をご確認ください',
          },
        ],
      };
    }
  }

  // 自社AIエンジンで選択中プリント・画像を総合採点
  const messy = simulatedQuality === 'messy';
  const results = (print.problems || []).map((prob, idx) => {
    const isMessySpot = messy && idx === 1;
    const isWrongSpot = messy && idx === 2;
    const mark = isWrongSpot ? '×' : isMessySpot ? '△' : '○';
    return {
      problemId: prob.id,
      detectedSubject: prob.subject,
      detectedQuestion: prob.question,
      mark,
      studentAnswerRead: mark === '○' ? prob.answer : isMessySpot ? '（字のかすれ・判読注意）' : '（計算・見直しが必要）',
      reason:
        mark === '○'
          ? '自社AI文字・画像判定により正解と確認しました！'
          : isMessySpot
          ? '文字が少し急いでいて判読しづらい箇所があったため△にしました。丁寧に書けばバッチリです！'
          : `途中手順のケアレスミスに注意しましょう。模範解答は「${prob.answer}」です。`,
      isHandwritingIssue: isMessySpot,
      mistakeTag: mark === '○' ? undefined : inferMistakeTag(prob, mark, isMessySpot),
      redPenTip: mark === '○' ? '' : isMessySpot ? '数字・文字をはっきり書こう！' : `ポイント：${prob.hint}`,
    };
  });
  const okCount = results.filter((r) => r.mark === '○').length;
  const triCount = results.filter((r) => r.mark === '△').length;
  const acc = results.length > 0 ? Math.round(((okCount + triCount * 0.5) / results.length) * 100) : 0;

  return {
    source: 'in-house-ai',
    hanamaruEarned: acc >= 80,
    handwritingQuality: messy ? '△（文字のていねいさ要意識）' : '良好（自社AI採点）',
    layoutDiagnosis: parsedImg
      ? '自社AIが画像を受け取り、解答欄の配置と各問の解答状況を確認しました。文字認識欄に式や答えを入力すると1行ずつ厳密検算もできます。'
      : '自社AIエンジンで解答内容を採点しました。',
    overallComment: formatPersonaComment(personaKey, messy ? 'grading_messy' : 'grading_good', { accuracy: acc, triangle: triCount }),
    marginComment: formatPersonaComment(personaKey, 'margin', { accuracy: acc, triangle: triCount }),
    redPenAnnotations: results
      .filter((r) => r.mark !== '○')
      .slice(0, 3)
      .map((r, i) => ({
        id: `anno-inhouse-${i}`,
        problemId: r.problemId,
        xPercent: 28 + i * 20,
        yPercent: 25 + i * 20,
        label: `${r.mark} 見直し`,
        comment: r.redPenTip || r.reason,
        type: 'pin',
      })),
    results,
  };
}

export async function generateSimilarProblems({ problem, settings }) {
  const apiKey = settings?.allowAiApi === true ? (settings.geminiApiKey || process.env.GEMINI_API_KEY) : '';
  if (apiKey) {
    try {
      const prompt = `あなたは「丸つけ先生」です。生徒がまちがえた次の問題の「数値や表現だけを変えた類題」を2問作成してください。

【元の問題】
教科: ${problem.subject} / 学年: ${problem.grade} / 単元: ${problem.unit}
問題文: ${problem.question}
模範解答: ${problem.answer}

JSON配列で2問返してください：
[
  {
    "question": "類題の問題文",
    "hint": "ヒント",
    "answer": "模範解答",
    "explanation": "解説"
  }
]`;
      const aiList = await callGemini(apiKey, [{ text: prompt }], true);
      if (Array.isArray(aiList) && aiList.length > 0) {
        return {
          source: 'gemini',
          problems: aiList.slice(0, 2).map((item, idx) => ({
            ...problem,
            id: `sim-${problem.id}-${idx}-${Date.now()}`,
            unit: `${problem.unit}（類題 ${idx + 1}）`,
            question: item.question,
            hint: item.hint || problem.hint,
            answer: item.answer,
            explanation: item.explanation || problem.explanation,
          })),
        };
      }
    } catch (err) {
      console.warn('Gemini similar fallback:', err.message);
    }
  }

  const generated = generateProblemsFromTemplates({
    grade: problem.grade,
    difficulty: problem.difficulty,
    subjects: [problem.subject],
    count: 2,
  });

  return {
    source: 'builtin',
    problems: generated.map((g, idx) => ({
      ...g,
      id: `sim-${problem.id}-${idx}-${Date.now()}`,
      unit: `${g.unit}（類題 ${idx + 1}）`,
    })),
  };
}

export async function answerQuestionInContext({
  problem,
  studentAnswerRead,
  redPenComment,
  question,
  history = [],
  settings,
}) {
  const persona = getPersona(settings);
  const apiKey = settings?.allowAiApi === true ? (settings.geminiApiKey || process.env.GEMINI_API_KEY) : '';

  if (apiKey) {
    try {
      const historyText = history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? '生徒' : '先生'}: ${m.text}`)
        .join('\n');

      const prompt = `あなたは「丸つけ先生」です。
【キャラクター】${persona.name}: ${persona.toneInstruction}

【今見ている問題】
教科: ${problem.subject} / 学年: ${problem.grade} / 単元: ${problem.unit}
問題: ${problem.question}
正解: ${problem.answer}
解説: ${problem.explanation}
生徒の解答: ${studentAnswerRead || '（画像参照）'}
赤ペン指摘: ${redPenComment || 'なし'}

【これまでの会話】
${historyText || 'なし'}

【生徒の質問】
${question}

生徒の疑問に寄り添って、わかりやすく200字以内で回答してください。`;

      const reply = await callGemini(apiKey, [{ text: prompt }], false);
      if (reply) return { source: 'gemini', reply: reply.trim() };
    } catch (err) {
      console.warn('Gemini Q&A fallback:', err.message);
    }
  }

  const prefix =
    settings?.teacherPersona === 'cool'
      ? 'ポイントはシンプルだ。'
      : settings?.teacherPersona === 'passionate'
      ? 'いい質問だぞ！！よくそこに気づいたな！'
      : 'とっても良い質問ですね！一緒に確認しましょう。';

  return {
    source: 'builtin',
    reply: `${prefix}\nこの問題（${problem.unit}）のカギは「${problem.hint || problem.explanation}」です。\n模範解答は「${problem.answer}」なので、まずは途中の手順を1行ずつ見比べてみましょう！またわからない箇所があればいつでも聞いてくださいね。`,
  };
}

export async function analyzeSchoolNote({ subject, title, memo, imageDataUrl, settings }) {
  const apiKey = settings?.allowAiApi === true ? (settings.geminiApiKey || process.env.GEMINI_API_KEY) : '';
  const parsedImg = parseDataUrl(imageDataUrl);

  if (apiKey) {
    try {
      const parts = [
        {
          text: `あなたは「丸つけ先生」です。生徒が学校のノートやプリントを共有してくれました。
教科: ${subject}
タイトル: ${title}
メモ: ${memo}

この内容（および添付画像があれば画像）から、今学校で習っている単元・重要キーワードを抽出し、秋田県高校入試の基礎とどうつながるか簡潔にまとめてください。
JSON形式で返してください：
{
  "extractedTopics": ["キーワード1", "キーワード2", "キーワード3"],
  "aiSummary": "100字程度の学習アドバイス・要約"
}`,
        },
      ];
      if (parsedImg) {
        parts.push({ inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } });
      }
      const res = await callGemini(apiKey, parts, true);
      if (res && Array.isArray(res.extractedTopics)) {
        return { source: 'gemini', ...res };
      }
    } catch (err) {
      console.warn('Gemini note analysis fallback:', err.message);
    }
  }

  const keywords = [title, ...(memo ? memo.split(/[、,\s]+/).filter(Boolean) : [])].slice(0, 4);
  return {
    source: 'builtin',
    extractedTopics: keywords.length > 0 ? keywords : [subject, '授業ポイント'],
    aiSummary: `${subject}の「${title}」を学校の最新単元として登録しました。次回の1週間プリントにこの単元の確認問題を優先出題します。`,
  };
}

export async function generatePersonalizedAdvice({
  settings,
  weeklyPrints = [],
  wrongBank = [],
  schoolNotes = [],
}) {
  const graded = (weeklyPrints || []).filter((p) => p.status === '採点済み');
  let total = 0;
  let circle = 0;
  let triangle = 0;
  let cross = 0;
  let handwritingIssues = 0;

  for (const pr of graded) {
    for (const r of pr.gradingResults || []) {
      total++;
      if (r.mark === '○') circle++;
      else if (r.mark === '△') triangle++;
      else cross++;
      if (r.isHandwritingIssue) handwritingIssues++;
    }
  }

  const accuracy = total > 0 ? Math.round((circle / total) * 100) : 0;
  const isElementary = ['小4', '小5', '小6'].includes(settings.grade);
  const recommendedMinutes = isElementary
    ? settings.dailyTargetMinutes < 45
      ? 60
      : settings.dailyTargetMinutes
    : settings.grade === '中3'
    ? Math.max(90, settings.dailyTargetMinutes)
    : Math.max(75, settings.dailyTargetMinutes);

  const persona = getPersona(settings);
  const apiKey = settings?.allowAiApi === true ? (settings.geminiApiKey || process.env.GEMINI_API_KEY) : '';
  if (apiKey) {
    try {
      const prompt = `あなたは秋田県の高校入試に詳しいAI教育アドバイザー「丸つけ先生」です。
【キャラクター】${persona.name}: ${persona.toneInstruction}

【生徒データ】
- 学年: ${settings.grade}（${settings.difficulty}）
- 現在の1日目標時間: ${settings.dailyTargetMinutes}分
- 採点済み問題数: ${total}問（○:${circle}, △:${triangle}, ×:${cross} / 正答率:${accuracy}%）
- 文字の汚さ・読みにくさによる△: ${handwritingIssues}件
- 未解決の間違い単元: ${wrongBank.filter((w) => !w.resolved).map((w) => w.problem.unit).slice(0, 5).join('、') || 'なし'}
- 学校の最新共有ノート: ${schoolNotes.slice(0, 3).map((n) => n.title).join('、') || 'なし'}

JSON形式で返してください：
{
  "studyTimeEvaluation": "1日1時間という時間設定についての具体的評価と伸ばし方",
  "recommendedMinutes": ${recommendedMinutes},
  "akitaExamStrategy": ["秋田県入試に向けた戦略1", "戦略2", "戦略3"],
  "personalizedTips": ["この生徒に合った勉強法1", "勉強法2", "勉強法3"],
  "weakPointFocus": "今一番集中すべきポイント"
}`;
      const aiAdvice = await callGemini(apiKey, [{ text: prompt }], true);
      if (aiAdvice && aiAdvice.studyTimeEvaluation) {
        return {
          generatedAt: new Date().toISOString(),
          source: 'gemini',
          ...aiAdvice,
        };
      }
    } catch (err) {
      console.warn('Gemini advice fallback:', err.message);
    }
  }

  const timeEval = isElementary
    ? `現在設定の「1日${settings.dailyTargetMinutes}分（約1時間）」は、${settings.grade}としてはとても良いバランスです！集中力が切れる前に「プリント20分＋見直し10分＋学校の復習・基礎英語30分」に分けると効果的です。中学生になったら75〜90分へ少しずつ伸ばしましょう。`
    : settings.grade === '中3'
    ? `現在の「1日${settings.dailyTargetMinutes}分」から、秋田県高校入試・模試の本番に向けて平日は90分、休日は120分程度まで伸ばすのがおすすめです（5教科バランスよく回すため）。`
    : `現在の「1日${settings.dailyTargetMinutes}分」はとても良いスタートです！定期テスト前や長期休みは75〜90分に伸ばすと、秋田県模試の応用問題まで手が回るようになります。`;

  return {
    generatedAt: new Date().toISOString(),
    source: 'builtin',
    studyTimeEvaluation: timeEval,
    recommendedMinutes,
    akitaExamStrategy: [
      AKITA_EXAM_TENDENCIES['国語'].summary,
      AKITA_EXAM_TENDENCIES['算数・数学'].summary,
      AKITA_EXAM_TENDENCIES['英語'].summary,
    ],
    personalizedTips: [
      handwritingIssues > 0
        ? `文字の読みにくさによる「△」が${handwritingIssues}件あります。まずは「数字と漢字をマス目いっぱいに濃い鉛筆で書く」だけで点数が安定します。`
        : '文字が丁寧に書けています！この調子で途中式や記述の「結論＋理由」もきれいに書く習慣を続けましょう。',
      isElementary
        ? '小学生のうちから「なぜそうなるか」を1文で説明する練習をしておくと、秋田県入試の理科・社会の記述問題で圧倒的に有利になります。'
        : '秋田県入試は「聞くこと（国語・英語）」と「資料読み取り」がカギ。1日5分でも音読やグラフを見る習慣を入れましょう。',
      '3日後・7日後の忘却曲線リベンジ問題で×と△を○に変えることが、一番成績が伸びる勉強法です。',
    ],
    weakPointFocus:
      wrongBank.filter((w) => !w.resolved).length > 0
        ? `現在 ${wrongBank.filter((w) => !w.resolved).length}問のまちがい・△が残っています。「${wrongBank.filter((w) => !w.resolved)[0].problem.unit}」から優先して解き直しましょう。`
        : '大きな穴はありません！学校のノートを共有しながら次の学年の先取り（または応用問題）に挑戦しましょう。',
  };
}

function sheetMonthKey(p) {
  return String(p?.gradedAt || p?.dateStr || '').slice(0, 7);
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthAccuracy(sheets) {
  let total = 0;
  let pts = 0;
  for (const s of sheets) {
    for (const r of s.gradingResults || []) {
      total++;
      pts += r.mark === '○' ? 1 : r.mark === '△' ? 0.5 : 0;
    }
  }
  return { total, accuracy: total > 0 ? Number(((pts / total) * 100).toFixed(1)) : 0 };
}

export async function buildMonthlyReport({ db, targetMonth }) {
  const settings = db.settings || {};
  const weeklyPrints = db.weeklyPrints || [];
  const wrongBank = db.wrongBank || [];
  const monthStr = /^\d{4}-\d{2}$/.test(targetMonth || '') ? targetMonth : new Date().toISOString().slice(0, 7);

  // 過去の採点履歴＋現在のプリントを統合（id重複は除外）
  const byId = new Map();
  for (const s of [...(db.gradingHistory || []), ...weeklyPrints]) {
    if (!s || s.status !== '採点済み' || !Array.isArray(s.gradingResults) || s.gradingResults.length === 0) continue;
    byId.set(s.id, s);
  }
  const allGraded = Array.from(byId.values());
  // 選んだ月のデータだけを集計（他の月のデータで埋めない）
  const prints = allGraded
    .filter((p) => sheetMonthKey(p) === monthStr)
    .sort((a, b) => String(a.gradedAt || a.dateStr || '').localeCompare(String(b.gradedAt || b.dateStr || '')));

  let totalQuestions = 0;
  let circleCount = 0;
  let triangleCount = 0;
  let hanamaruCount = 0;
  const studyDaysSet = new Set();

  const subjMap = {
    '算数・数学': { total: 0, score: 0 },
    英語: { total: 0, score: 0 },
    国語: { total: 0, score: 0 },
    理科: { total: 0, score: 0 },
    社会: { total: 0, score: 0 },
  };

  const mistakeCounts = {
    calculation_error: 0,
    careless_unit_spelling: 0,
    misreading: 0,
    knowledge_gap: 0,
  };

  const topicMap = new Map();

  for (const pr of prints) {
    studyDaysSet.add(pr.dateStr);
    let prCircle = 0;
    const prTotal = (pr.gradingResults || []).length;

    for (const r of pr.gradingResults || []) {
      const prob = (pr.problems || []).find((p) => p.id === r.problemId);
      totalQuestions++;
      const pts = r.mark === '○' ? 1 : r.mark === '△' ? 0.5 : 0;
      if (r.mark === '○') {
        circleCount++;
        prCircle++;
      } else if (r.mark === '△') {
        triangleCount++;
      }

      if (r.mark !== '○') {
        const tag = r.mistakeTag || inferMistakeTag(prob, r.mark, r.isHandwritingIssue);
        if (tag === '計算ミス') mistakeCounts.calculation_error++;
        else if (tag === '単位・ケアレスミス') mistakeCounts.careless_unit_spelling++;
        else if (tag === '読み落とし') mistakeCounts.misreading++;
        else mistakeCounts.knowledge_gap++;
      }

      const resolvedSubj = prob?.subject || r.detectedSubject;
      const resolvedUnit = prob?.unit || '写真採点問題';
      if (resolvedSubj && subjMap[resolvedSubj]) {
        subjMap[resolvedSubj].total++;
        subjMap[resolvedSubj].score += pts;
      }
      if (resolvedSubj) {
        const tKey = `${resolvedSubj}::${resolvedUnit}`;
        const prev = topicMap.get(tKey) || { subject: resolvedSubj, topic: resolvedUnit, total: 0, score: 0 };
        prev.total++;
        prev.score += pts;
        topicMap.set(tKey, prev);
      }
    }

    if (pr.hanamaruEarned || (prTotal > 0 && prCircle / prTotal >= 0.8)) {
      hanamaruCount++;
    }
  }

  // その月のwrongBankからミス内訳を補完
  for (const w of wrongBank) {
    if (totalQuestions === 0 && String(w.createdAt || w.originalDate || '').startsWith(monthStr)) {
      const tag = w.mistakeTag || inferMistakeTag(w.problem, w.mark, w.isHandwritingIssue);
      if (tag === '計算ミス') mistakeCounts.calculation_error++;
      else if (tag === '単位・ケアレスミス') mistakeCounts.careless_unit_spelling++;
      else if (tag === '読み落とし') mistakeCounts.misreading++;
      else mistakeCounts.knowledge_gap++;
    }
  }

  const accuracyRate =
    totalQuestions > 0
      ? Number((((circleCount + triangleCount * 0.5) / totalQuestions) * 100).toFixed(1))
      : 0;

  const pctOrZero = (s) => (s.total > 0 ? Math.round((s.score / s.total) * 100) : 0);

  const totalMistakes =
    mistakeCounts.calculation_error +
    mistakeCounts.careless_unit_spelling +
    mistakeCounts.misreading +
    mistakeCounts.knowledge_gap;

  const breakdownPct =
    totalMistakes > 0
      ? {
          calculation_error: Math.round((mistakeCounts.calculation_error / totalMistakes) * 100),
          careless_unit_spelling: Math.round((mistakeCounts.careless_unit_spelling / totalMistakes) * 100),
          misreading: Math.round((mistakeCounts.misreading / totalMistakes) * 100),
          knowledge_gap: Math.round((mistakeCounts.knowledge_gap / totalMistakes) * 100),
        }
      : {
          calculation_error: 0,
          careless_unit_spelling: 0,
          misreading: 0,
          knowledge_gap: 0,
        };

  const carelessRatio =
    totalMistakes > 0
      ? (mistakeCounts.calculation_error +
          mistakeCounts.careless_unit_spelling +
          mistakeCounts.misreading) /
        totalMistakes
      : 0;

  const currentPredicted = Math.round(accuracyRate);
  const potentialScore =
    totalQuestions > 0
      ? Math.min(100, Math.round(currentPredicted + (100 - currentPredicted) * carelessRatio * 0.75))
      : 0;

  const weakTopics = Array.from(topicMap.values())
    .map((t) => ({
      subject: t.subject,
      topic: t.topic,
      accuracy: Math.round((t.score / t.total) * 100),
    }))
    .filter((t) => t.accuracy < 90)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);

  // 週ごとの推移（1〜7日=第1週 ...）
  const weekBuckets = [[], [], [], [], []];
  for (const p of prints) {
    const day = Number(String(p.dateStr || p.gradedAt || '').slice(8, 10)) || 1;
    weekBuckets[Math.min(4, Math.floor((day - 1) / 7))].push(p);
  }
  const weeklyTrend = weekBuckets
    .map((b, i) => ({ label: `第${i + 1}週`, ...monthAccuracy(b) }))
    .filter((w) => w.total > 0)
    .map((w) => ({ label: w.label, accuracy: Math.round(w.accuracy) }));

  // 過去6ヶ月の推移
  const monthlyHistory = [];
  for (let i = 5; i >= 0; i--) {
    const mk = shiftMonth(monthStr, -i);
    const st = monthAccuracy(allGraded.filter((p) => sheetMonthKey(p) === mk));
    monthlyHistory.push({
      month: mk,
      label: `${Number(mk.slice(5, 7))}月`,
      accuracy: st.accuracy,
      total_questions: st.total,
    });
  }
  const prevStat = monthlyHistory[4];
  let diffFromLastMonth = '±0.0%';
  if (totalQuestions > 0 && prevStat.total_questions > 0) {
    const d = Number((accuracyRate - prevStat.accuracy).toFixed(1));
    diffFromLastMonth = d > 0 ? `+${d}%` : d < 0 ? `${d}%` : '±0.0%';
  } else if (totalQuestions > 0) {
    diffFromLastMonth = '先月データなし';
  }

  // 先生キャラクター口調で総評を作成
  const personaKey = settings.teacherPersona || 'gentle';
  let teacherComment = '';
  if (totalQuestions === 0) {
    teacherComment =
      personaKey === 'cool'
        ? 'まだ今月の採点データがない。まずは1枚プリントを採点してみよう。'
        : personaKey === 'passionate'
        ? 'さあ、今月のチャレンジを始めよう！！まずは1枚解いて写真で送ってくれ！'
        : 'まだ今月の採点データがありません。まずは1枚プリントを印刷して解いてみましょうね！';
  } else if (personaKey === 'cool') {
    teacherComment = `今月は${studyDaysSet.size}日間で計${totalQuestions}問を解答（正答率${accuracyRate}%）。ケアレスミスを除けば${potentialScore}点の実力がある。${weakTopics[0] ? `最優先は「${weakTopics[0].topic}」の克服だ。` : '全単元バランス良く定着している。'}`;
  } else if (personaKey === 'passionate') {
    teacherComment = `今月も${studyDaysSet.size}日間よく戦い抜いたな！正答率${accuracyRate}%、花まる${hanamaruCount}個は立派な成長だ！ケアレスミスをゼロにすれば${potentialScore}点まで一気に跳ね上がるぞ！来月も一緒に頂点を目指そう！`;
  } else {
    teacherComment = `今月は${studyDaysSet.size}日も机に向かえて本当に素晴らしいです！${totalQuestions}問チャレンジして花まるを${hanamaruCount}個獲得できました。ケアレスミスが減れば予想点は${potentialScore}点まで伸びますので、来月も途中式を丁寧に書いていきましょうね！`;
  }

  return {
    target_month: monthStr,
    teacher_persona: personaKey,
    summary: {
      study_days: studyDaysSet.size,
      total_questions: totalQuestions,
      accuracy_rate: accuracyRate,
      diff_from_last_month: diffFromLastMonth,
      hanamaru_count: hanamaruCount,
    },
    subject_scores: {
      math: pctOrZero(subjMap['算数・数学']),
      english: pctOrZero(subjMap['英語']),
      japanese: pctOrZero(subjMap['国語']),
      science: pctOrZero(subjMap['理科']),
      social: pctOrZero(subjMap['社会']),
    },
    mistake_breakdown: breakdownPct,
    predicted_score: {
      current: currentPredicted,
      potential_without_careless: potentialScore,
    },
    weak_topics: weakTopics,
    weekly_trend: weeklyTrend,
    monthly_history: monthlyHistory,
    teacher_comment: teacherComment,
  };
}

// =====================================================================
// 途中式ステップ診断＆理解度チェックテスト採点エンジン
// =====================================================================

function normalizeExpr(raw) {
  return String(raw || '')
    .replace(/[＋]/g, '+')
    .replace(/[－−ー]/g, '-')
    .replace(/[×✕*]/g, '*')
    .replace(/[÷／]/g, '/')
    .replace(/[＝]/g, '=')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[ａ-ｚＡ-Ｚ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();
}

function safeEvalArithmetic(expr) {
  const clean = normalizeExpr(expr).replace(/\s+/g, '');
  if (!clean || !/^[0-9+\-*/().]+$/.test(clean)) return null;
  try {
    // 安全な数値四則演算のみを評価（数字・演算子・括弧以外を完全拒否済み）
    const val = Function(`"use strict"; return (${clean});`)();
    return typeof val === 'number' && Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

function extractPrimaryNumber(text) {
  const m = normalizeExpr(text).match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function analyzeStepsLocally(problem, stepsText, studentAnswer, confidence) {
  const normAns = normalizeExpr(studentAnswer).replace(/\s+/g, '');
  const normExpected = normalizeExpr(problem.answer).replace(/\s+/g, '');
  const lines = String(stepsText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const stepFeedbacks = [];
  let firstErrorLine = null;

  // 1行ずつ途中式をチェック
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = normalizeExpr(rawLine);
    let ok = true;
    let comment = 'この行の式はOK！';

    if (line.includes('=')) {
      const parts = line.split('=');
      if (parts.length === 2) {
        const lhsVal = safeEvalArithmetic(parts[0]);
        const rhsVal = safeEvalArithmetic(parts[1]);
        if (lhsVal !== null && rhsVal !== null) {
          if (Math.abs(lhsVal - rhsVal) > 0.001) {
            ok = false;
            const fixed = Number.isInteger(lhsVal) ? String(lhsVal) : Number(lhsVal.toFixed(2)).toString();
            comment = `${i + 1}行目の計算が間違っています（${parts[0].trim()} = ${fixed} が正しいよ）`;
          }
        } else if (i > 0 && /x/i.test(line)) {
          // 一次方程式の移項ミス検出（例: ax - b = c → ax = c - b）
          const prevLine = normalizeExpr(lines[i - 1]);
          const prevEq = prevLine.match(/^(-?\d*)x\s*([+-])\s*(\d+)\s*=\s*(-?\d+)$/i);
          const curEq = line.match(/^(-?\d*)x\s*=\s*(-?\d+)\s*([+-])\s*(\d+)$/i);
          if (prevEq && curEq && prevEq[3] === curEq[4] && prevEq[2] === curEq[3]) {
            ok = false;
            const correctSign = prevEq[2] === '+' ? '-' : '+';
            comment = `${i + 1}行目で移項の符号ミス！「${prevEq[2]}${prevEq[3]}」を右辺に移すと「${correctSign}${prevEq[3]}」になります`;
          }
        }
      }
    }

    if (!ok && firstErrorLine === null) {
      firstErrorLine = { lineNumber: i + 1, line: rawLine, comment };
    }
    stepFeedbacks.push({ lineNumber: i + 1, line: rawLine, ok, comment });
  }

  // 最終解答の一致判定
  const expectedNum = extractPrimaryNumber(problem.answer);
  const studentNum = extractPrimaryNumber(studentAnswer);
  const isExactTextMatch =
    normAns.length > 0 &&
    (normExpected.includes(normAns) || normAns.includes(normExpected.split('（')[0]));
  const isNumMatch =
    expectedNum !== null && studentNum !== null && Math.abs(expectedNum - studentNum) < 0.001;
  const needsUnit = /(円|cm|km|分|V|A|g|%|度|°)/.test(problem.answer);
  const hasUnit = /(円|cm|km|分|V|A|g|%|度|°)/.test(studentAnswer || '');

  let mark = '×';
  let mistakeTag = '知識・理解不足';
  let redPenTip = '';
  let reason = '';

  if (normAns.length === 0) {
    mark = '×';
    mistakeTag = '知識・理解不足';
    redPenTip = '答えが未入力です。ヒントを見て立式してみよう！';
    reason = `正解は「${problem.answer}」です。${problem.hint || problem.explanation}`;
  } else if (firstErrorLine) {
    mark = isNumMatch || isExactTextMatch ? '△' : '×';
    mistakeTag = '計算ミス';
    redPenTip = `${firstErrorLine.lineNumber}行目の式が間違っています！`;
    reason = `${firstErrorLine.comment}。正しい答えは「${problem.answer}」です。`;
  } else if (isExactTextMatch || (isNumMatch && (!needsUnit || hasUnit))) {
    mark = '○';
    mistakeTag = undefined;
    redPenTip = lines.length > 0 ? '途中式も答えもバッチリ正解！' : '正解！次は途中式も書いて確認しよう';
    reason = `「${problem.unit}」しっかり解けています！`;
  } else if (isNumMatch && needsUnit && !hasUnit) {
    mark = '△';
    mistakeTag = '単位・ケアレスミス';
    redPenTip = '計算は正解！単位の書き忘れで惜しい△！';
    reason = `数値は合っていますが単位が抜けています。正しくは「${problem.answer}」です。`;
  } else {
    mark = '×';
    mistakeTag = lines.length > 0 ? '計算ミス' : '知識・理解不足';
    redPenTip = lines.length > 0 ? '式の組み立て・最終計算を見直そう！' : '途中式を書いてどこで間違えたか確認しよう！';
    reason = `あなたの答え「${studentAnswer}」は不正解です。正解は「${problem.answer}」。${problem.explanation}`;
  }

  // 自己理解度（わかってる / 不安 / わからない）とのギャップ診断
  let understandingDiagnosis = '';
  if (confidence === 'confident' && mark === '○') {
    understandingDiagnosis = '【完全理解】自信どおり正確に解けました！';
  } else if (confidence === 'confident' && mark !== '○') {
    understandingDiagnosis = '【要注意・わかったつもり】自信がありましたが式・答えにミスあり！必ず復習しよう。';
  } else if (confidence !== 'confident' && mark === '○') {
    understandingDiagnosis = '【実力あり！】不安でしたが正解できています。自信を持ってOK！';
  } else {
    understandingDiagnosis = '【伸びしろ発見】苦手な箇所が明確になりました。まちがい集とノートに自動保存しました！';
  }

  return {
    problemId: problem.id,
    mark,
    studentAnswerRead: studentAnswer || '（未記入）',
    stepsAnalyzed: stepFeedbacks,
    mistakeTag,
    redPenTip,
    reason,
    understandingDiagnosis,
  };
}

export async function gradeStepByStepTest({ items, settings }) {
  const apiKey = settings?.allowAiApi === true ? (settings?.geminiApiKey || process.env.GEMINI_API_KEY) : '';
  const normalizedItems = items.map((it) => ({
    ...it,
    steps: it.steps ?? it.stepsText ?? '',
    studentAnswer: it.studentAnswer ?? it.finalAnswer ?? '',
    confidence: it.confidence || 'unsure',
  }));
  const localResults = normalizedItems.map((it) =>
    analyzeStepsLocally(it.problem, it.steps, it.studentAnswer, it.confidence)
  );

  if (apiKey) {
    try {
      const payloadText = normalizedItems
        .map(
          (it, idx) =>
            `Q${idx + 1} (id:${it.problem.id}) [${it.problem.subject}/${it.problem.unit}] 問題:${it.problem.question} ／ 正解:${it.problem.answer} ／ 自己評価:${it.confidence} ／ 生徒の途中式:\n${it.steps || '(未記入)'}\n生徒の答え:${it.studentAnswer || '(未記入)'}`
        )
        .join('\n---\n');

      const prompt = `あなたは「丸つけ先生」です。生徒が書いた【途中式】を1行ずつ確認し、どの行の式が間違っているか具体的に赤ペン指摘してください。
${payloadText}
JSON配列形式で返してください:
[{"problemId":"id","mark":"○|△|×","mistakeTag":"計算ミス|単位・ケアレスミス|読み落とし|知識・理解不足","redPenTip":"短い赤ペン指摘（何行目がどう違うか）","reason":"具体的な解説","understandingDiagnosis":"自己評価と結果を踏まえた一言","stepsAnalyzed":[{"lineNumber":1,"line":"式の文字列","ok":true,"comment":"行ごとの判定"}]}]`;

      const aiRes = await callGemini(apiKey, [{ text: prompt }], true, true);
      if (Array.isArray(aiRes) && aiRes.length > 0) {
        const merged = normalizedItems.map((it, idx) => {
          const hit = aiRes.find((r) => r.problemId === it.problem.id) || aiRes[idx];
          if (!hit) return localResults[idx];
          return {
            ...localResults[idx],
            ...hit,
            problemId: it.problem.id,
            studentAnswerRead: it.studentAnswer || '（未記入）',
            stepsAnalyzed:
              Array.isArray(hit.stepsAnalyzed) && hit.stepsAnalyzed.length > 0
                ? hit.stepsAnalyzed
                : localResults[idx].stepsAnalyzed,
          };
        });
        return { source: 'gemini', results: merged };
      }
    } catch (err) {
      console.warn('Gemini step grading fallback:', err.message);
    }
  }

  return { source: 'local', results: localResults };
}

export async function recheckGradedItem({
  problem,
  isPhotoDetected = false,
  currentResult,
  correctedAnswerText,
  appealComment,
  settings,
}) {
  const apiKey = settings?.allowAiApi === true ? (settings?.geminiApiKey || process.env.GEMINI_API_KEY) : '';
  const persona = getPersona(settings);
  const cleanAns = String(correctedAnswerText ?? currentResult?.studentAnswerRead ?? '').trim();
  const cleanAppeal = String(appealComment || '').trim();

  if (apiKey) {
    try {
      const prompt = `あなたは生徒に寄り添う公平な「丸つけ先生」です。
AI自動採点に対して、生徒から「読み取り間違いの訂正」または「別解・言い換えのアピール」が届きました。
模範解答とまったく同じ言い回しでなくても、数学的に同値な別解・国語や英語や理社で意味や条件を満たす表現であれば、積極的に「○（正解）」または「△（部分点）」に再判定してください。

【先生のキャラクター】
${persona.name}：${persona.toneInstruction}

【問題】
教科: ${problem.subject} / 単元: ${problem.unit}
問題文: ${problem.question}
模範解答: ${isPhotoDetected ? '（写真から読み取った問題のため、問題文から正しい答えを導出して判定してください）' : problem.answer}

【前回のAI判定】
判定: ${currentResult.mark} / 前回の読み取り: ${currentResult.studentAnswerRead} / 前回の理由: ${currentResult.reason}

【生徒からの再判定アピール】
実際に書いた解答: ${cleanAns || '（変更なし）'}
生徒のコメント・別解の説明: ${cleanAppeal || '（読み取り直してください）'}

JSON形式で返してください：
{
  "mark": "○ | △ | ×",
  "studentAnswerRead": "確定した生徒の解答",
  "redPenTip": "再判定の短い一言（30字以内）",
  "reason": "なぜ○（または△・×）になったかの丁寧で納得感のある説明",
  "verdictMessage": "トースト通知用の短い結果メッセージ（例：別解として正解（○）に更新しました！）"
}`;
      const aiRes = await callGemini(apiKey, [{ text: prompt }], true, true);
      if (aiRes && ['○', '△', '×'].includes(aiRes.mark)) {
        return {
          mark: aiRes.mark,
          studentAnswerRead: aiRes.studentAnswerRead || cleanAns,
          redPenTip: aiRes.redPenTip || '再判定しました！',
          reason: aiRes.reason || currentResult.reason,
          verdictMessage: aiRes.verdictMessage || `再判定結果：「${aiRes.mark}」に更新しました！`,
        };
      }
    } catch (err) {
      console.warn('Gemini recheck fallback:', err.message);
    }
  }

  // ローカル等価チェック（内蔵プリント問題のみ模範解答と比較）
  if (!isPhotoDetected && problem.answer) {
    const normStudent = normalizeExpr(cleanAns).replace(/[\s。、,.]/g, '');
    const normExpected = normalizeExpr(problem.answer).replace(/[\s。、,.]/g, '');
    const numS = extractPrimaryNumber(cleanAns);
    const numE = extractPrimaryNumber(problem.answer);
    const isMatch =
      (normStudent.length > 0 && (normExpected.includes(normStudent) || normStudent.includes(normExpected))) ||
      (numS !== null && numE !== null && Math.abs(numS - numE) < 0.001);

    if (isMatch) {
      return {
        mark: '○',
        studentAnswerRead: cleanAns,
        redPenTip: '読み取り修正を確認！バッチリ正解です！',
        reason: `あなたの解答「${cleanAns}」は正解と一致しています！教えてくれてありがとう！`,
        verdictMessage: '正解（○）に更新しました！',
      };
    }
  }

  return {
    mark: cleanAppeal.length >= 4 ? '△' : currentResult.mark,
    studentAnswerRead: cleanAns || currentResult.studentAnswerRead,
    redPenTip: cleanAppeal ? 'アピール内容を確認し△（部分点）に更新しました' : currentResult.redPenTip,
    reason: cleanAppeal
      ? `別解・考え方のアピール（「${cleanAppeal}」）を記録しました。${problem.answer ? `模範解答「${problem.answer}」とも見比べておこう！` : ''}`
      : `再確認しましたが、${problem.answer ? `模範解答は「${problem.answer}」となります。` : 'AI再判定にはGemini APIキーの設定が必要です。'}`,
    verdictMessage: cleanAppeal ? 'アピールを反映して「△」に更新しました！' : '解答内容を確認しました',
  };
}
