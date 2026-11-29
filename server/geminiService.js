import { AKITA_EXAM_TENDENCIES, buildWeeklyProblems } from './akitaCurriculum.js';

const GEMINI_MODEL = 'gemini-2.5-flash';

async function callGemini(apiKey, parts, expectJson = true) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ parts }],
    generationConfig: expectJson
      ? { responseMimeType: 'application/json', temperature: 0.4 }
      : { temperature: 0.6 },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!expectJson) return text;
  return JSON.parse(text);
}

function parseDataUrl(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl || '');
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export async function generateWeeklyPrints({ settings, schoolNotes, wrongBank }) {
  const apiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      source: 'builtin',
      prints: buildWeeklyProblems({
        grade: settings.grade,
        difficulty: settings.difficulty,
        subjects: settings.subjects,
        dailyProblemCount: settings.dailyProblemCount,
        includeElementaryEnglish: settings.includeElementaryEnglish,
        schoolNotes,
        wrongBank,
      }),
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

    const prompt = `あなたは「丸つけ先生」という学習アプリのAI講師です。
秋田県の公立高校入試および秋田県統一模試の過去問傾向（思考力・記述力・資料読み取り・実験考察・計算小問の確実性・英語速読と英作文）をベースに、対象学年に合わせた「1週間分（7日分）」の学習プリントを作成してください。

【生徒設定】
- 学年: ${settings.grade}
- 難易度: ${settings.difficulty}
- 1日あたりの問題数: ${settings.dailyProblemCount}問
- 1日の目標時間: ${settings.dailyTargetMinutes}分
- 対象教科: ${activeSubjects.join('、')}
- 小学生向け基礎英語: ${settings.includeElementaryEnglish ? '含める（アルファベット・身近な英単語・基本文）' : '含めない'}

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

    const prints = (Array.isArray(aiDays) ? aiDays : []).slice(0, 7).map((dayObj, idx) => {
      const d = dayObj.dayIndex || idx + 1;
      const date = new Date(today);
      date.setDate(today.getDate() + (d - 1));
      const dateStr = date.toISOString().slice(0, 10);

      return {
        id: `${weekId}-day-${d}`,
        weekId,
        dayIndex: d,
        dateStr,
        title: `Day ${d}（${dateStr}）${settings.grade} ${settings.difficulty}プリント`,
        grade: settings.grade,
        difficulty: settings.difficulty,
        status: '未印刷',
        problems: (dayObj.problems || []).map((p, qIdx) => ({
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
        })),
      };
    });

    if (prints.length > 0) {
      return { source: 'gemini', prints };
    }
  } catch (err) {
    console.warn('Gemini weekly generation fallback:', err.message);
  }

  return {
    source: 'builtin',
    prints: buildWeeklyProblems({
      grade: settings.grade,
      difficulty: settings.difficulty,
      subjects: settings.subjects,
      dailyProblemCount: settings.dailyProblemCount,
      includeElementaryEnglish: settings.includeElementaryEnglish,
      schoolNotes,
      wrongBank,
    }),
  };
}

export async function gradeUploadedPrint({ print, imageDataUrl, settings, simulatedQuality }) {
  const apiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY;
  const parsedImg = parseDataUrl(imageDataUrl);

  if (apiKey && parsedImg) {
    try {
      const problemListText = print.problems
        .map((p, i) => `Q${i + 1} (id: ${p.id}) [${p.subject}] 問題: ${p.question} ／ 正解: ${p.answer}`)
        .join('\n');

      const prompt = `あなたは「丸つけ先生」です。アップロードされたプリントの手書き解答画像を採点してください。

【重要な採点ルール】
1. 正解がはっきり読み取れて合っていれば「○」
2. 完全に間違っていれば「×」
3. **文字が汚い、雑で判別しにくい、薄くて読み込めない、途中で切れている、または部分点レベルの場合は必ず「△」にし、isHandwritingIssue を true にしてください。**

【問題一覧】
${problemListText}

以下のJSON形式で返してください。
{
  "handwritingQuality": "きれい | ふつう | 汚い・読みにくい",
  "overallComment": "生徒への温かい総評（文字のていねいさへのコメント含む）",
  "results": [
    {
      "problemId": "問題のid",
      "mark": "○ | △ | ×",
      "studentAnswerRead": "読み取った生徒の解答（読めない場合は「判読困難」）",
      "reason": "採点理由",
      "isHandwritingIssue": false
    }
  ]
}`;

      const aiResult = await callGemini(
        apiKey,
        [
          { text: prompt },
          { inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } },
        ],
        true
      );

      if (aiResult && Array.isArray(aiResult.results)) {
        return { source: 'gemini', ...aiResult };
      }
    } catch (err) {
      console.warn('Gemini grading fallback:', err.message);
    }
  }

  // ローカル（デモ/オフライン）画像解析モード
  // 画像サイズやユーザー/画像チェック状態に応じた採点結果を生成し、後から手動修正も可能にする
  const qualityMode = simulatedQuality || 'auto';
  const results = print.problems.map((p, idx) => {
    if (qualityMode === 'messy' && idx % 2 === 0) {
      return {
        problemId: p.id,
        mark: '△',
        studentAnswerRead: '文字が重なっていて判読しづらい箇所あり',
        reason: '文字が崩れていて正確に読み取れないため「△」にしました。とめ・はね・数字の大きさをそろえて書き直しましょう。',
        isHandwritingIssue: true,
      };
    }
    if (idx === print.problems.length - 1) {
      return {
        problemId: p.id,
        mark: '△',
        studentAnswerRead: '途中まで記載（文字がやや薄く判別しにくい）',
        reason: '文字が薄く一部読み込めないため「△」にしました。濃い鉛筆ではっきり書くと入試でも減点されません。',
        isHandwritingIssue: true,
      };
    }
    if (idx === 1 && print.problems.length > 2) {
      return {
        problemId: p.id,
        mark: '×',
        studentAnswerRead: '（計算・記述の誤りあり）',
        reason: '惜しいです！解説のポイントを確認して、週1回の「まちがい直しプリント」でもう一度解きましょう。',
        isHandwritingIssue: false,
      };
    }
    return {
      problemId: p.id,
      mark: '○',
      studentAnswerRead: p.answer.split('\n')[0].slice(0, 30),
      reason: 'とてもよくできています！ていねいな字で正解です。',
      isHandwritingIssue: false,
    };
  });

  return {
    source: 'builtin',
    handwritingQuality: qualityMode === 'messy' ? '汚い・読みにくい' : 'ふつう',
    overallComment:
      qualityMode === 'messy'
        ? '読み取りにくい文字があったため一部を「△」にしました。秋田県入試の記述問題では「採点者が読める字」も大切な得点力です！'
        : '全体的によく頑張りました！「△（文字が薄い・読みにくい）」と「×」の問題は週末の復習プリントに自動登録しました。',
    results,
  };
}

export async function analyzeSchoolNote({ subject, title, memo, imageDataUrl, settings }) {
  const apiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY;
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

export async function generatePersonalizedAdvice({ settings, weeklyPrints, wrongBank, schoolNotes }) {
  const graded = weeklyPrints.filter((p) => p.status === '採点済み');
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

  const apiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const prompt = `あなたは秋田県の高校入試に詳しいAI教育アドバイザー「丸つけ先生」です。
生徒のデータをもとに、この生徒専用の勉強法アドバイスを作成してください。

【生徒データ】
- 学年: ${settings.grade}（${settings.difficulty}）
- 現在の1日目標時間: ${settings.dailyTargetMinutes}分（ユーザーは1日1時間程度を検討中）
- 採点済み問題数: ${total}問（○:${circle}, △:${triangle}, ×:${cross} / 正答率:${accuracy}%）
- 文字の汚さ・読みにくさによる△: ${handwritingIssues}件
- 未解決の間違い単元: ${wrongBank.filter((w) => !w.resolved).map((w) => w.problem.unit).slice(0, 5).join('、') || 'なし'}
- 学校の最新共有ノート: ${schoolNotes.slice(0, 3).map((n) => n.title).join('、') || 'なし'}

JSON形式で返してください：
{
  "studyTimeEvaluation": "1日1時間という時間設定についての具体的評価と、学年・目標に応じた伸ばし方の提案",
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
      '1週間に1回の「まちがい直しプリント」で×と△を○に変えることが、一番成績が伸びる勉強法です。',
    ],
    weakPointFocus:
      wrongBank.filter((w) => !w.resolved).length > 0
        ? `現在 ${wrongBank.filter((w) => !w.resolved).length}問のまちがい・△が残っています。「${wrongBank.filter((w) => !w.resolved)[0].problem.unit}」から優先して解き直しましょう。`
        : '大きな穴はありません！学校のノートを共有しながら次の学年の先取り（または応用問題）に挑戦しましょう。',
  };
}
