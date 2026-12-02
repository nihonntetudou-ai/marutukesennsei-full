import { detectAppEnvironment } from './plans';
import {
  AccountRole,
  AppState,
  BillingCycle,
  DailyPrint,
  Difficulty,
  GradeLevel,
  GradingResultItem,
  MarkStatus,
  MistakeTag,
  MonthlyReportData,
  PlanId,
  ProblemItem,
  SchoolNote,
  StudyAdvice,
  StudySettings,
  Subject,
  UserAccount,
} from './types';

const LOCAL_STORE_KEY = 'marutsuke_standalone_store_v1';

const DEFAULT_SETTINGS: StudySettings = {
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
  hasGeminiApiKey: false,
  autoStepUpToJuniorHigh: true,
  paperSize: 'A4',
  schoolName: '',
  className: '',
  teacherPersona: 'gentle',
};

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[rand(0, arr.length - 1)];
}

export function generateLocalProblems(
  grade: GradeLevel,
  difficulty: Difficulty,
  subjects: Subject[],
  count: number,
  subjectBalance: StudySettings['subjectBalance'] = 'even',
  mathStyle: StudySettings['mathStyle'] = 'balanced'
): ProblemItem[] {
  const clamped = Math.min(1000, Math.max(1, count));
  const list: ProblemItem[] = [];
  const baseSubjects: Subject[] = subjects.length > 0 ? subjects : ['国語', '算数・数学', '英語', '理科', '社会'];
  const activeSubjects: Subject[] = [];
  for (const s of baseSubjects) {
    activeSubjects.push(s);
    if (subjectBalance === 'math_focus' && s === '算数・数学') activeSubjects.push(s);
    if (subjectBalance === 'language_focus' && (s === '国語' || s === '英語')) activeSubjects.push(s);
    if (subjectBalance === 'sci_soc_focus' && (s === '理科' || s === '社会')) activeSubjects.push(s);
  }
  const isJunior = ['中1', '中2', '中3'].includes(grade);

  const usedQuestions = new Set<string>();
  let guard = 0;
  let i = 0;
  while (list.length < clamped && guard < clamped * 12) {
    guard++;
    const subj = activeSubjects[list.length % activeSubjects.length];
    let unit = '';
    let question = '';
    let answer = '';
    let hint = '';
    let akitaTag = '秋田県入試基礎';

    if (subj === '算数・数学') {
      if (!isJunior) {
        const mode = mathStyle === 'calc_focus' ? 0 : mathStyle === 'word_focus' ? 1 : i % 3;
        const a = rand(12, 96);
        const b = rand(3, 18);
        if (mode === 0) {
          unit = grade === '小4' ? 'かけ算とわり算' : grade === '小5' ? '小数と割合' : '比と速さ・分数';
          question = `次の計算をしなさい。\n${a} × ${b}`;
          answer = `${a * b}`;
          hint = '位をそろえて筆算しよう。';
        } else if (mode === 1) {
          const pct = pick([10, 20, 25, 30, 40]);
          unit = '割合と百分率';
          question = `定価${a * 20}円の品物を${pct}%引きで買うと代金はいくらですか。`;
          answer = `${Math.round(a * 20 * ((100 - pct) / 100))}円`;
          hint = `定価 × ${(100 - pct) / 100} で求めよう。`;
        } else {
          unit = '四則混合計算';
          question = `次の計算をしなさい。\n${a * 3} + ${b} × 4`;
          answer = `${a * 3 + b * 4}`;
          hint = 'かけ算を先に計算しよう。';
        }
        akitaTag = '秋田県入試・大問1計算基盤';
      } else {
        const a = rand(2, 8);
        const x = rand(-7, 11);
        const b = rand(1, 16);
        const rhs = a * x - b;
        unit = grade === '中1' ? '一次方程式' : grade === '中2' ? '一次関数と連立方程式' : '二次方程式と関数';
        question = `次の方程式を解きなさい。\n${a}x − ${b} = ${rhs}`;
        answer = `x = ${x}`;
        hint = `-${b} を右辺に移項して +${b} にしよう。`;
        akitaTag = '秋田県高校入試・必答計算';
      }
    } else if (subj === '国語') {
      const words = [
        { q: 'セイセキが上がる', a: '成績', h: '糸へんに注意' },
        { q: 'イケンを述べる', a: '意見', h: '自分の考え' },
        { q: 'キョウリョクして取り組む', a: '協力', h: '力を合わせる' },
        { q: 'コンキョを示す', a: '根拠', h: '理由のよりどころ' },
        { q: 'カンサツ記録を書く', a: '観察', h: 'よく見ること' },
        { q: 'ソンチョウする姿勢', a: '尊重', h: '大切にすること' },
        { q: 'キョウツウ点を探す', a: '共通', h: 'どちらも同じ' },
        { q: 'カダイを解決する', a: '課題', h: '取り組むべき問題' },
        { q: 'セキニンを果たす', a: '責任', h: '引き受けた務め' },
        { q: 'カンキョウを守る', a: '環境', h: 'まわりの自然' },
        { q: 'ショウライの夢', a: '将来', h: 'これからの未来' },
        { q: 'シュウカンをつける', a: '習慣', h: '毎日のくり返し' },
        { q: 'キソを固める', a: '基礎', h: '土台になる部分' },
        { q: 'ヒョウゲンを工夫する', a: '表現', h: '言葉で伝えること' },
        { q: 'ケンキュウの成果', a: '研究', h: '深く調べること' },
      ];
      const w = words[i % words.length];
      unit = '漢字と論理表現';
      question = `カタカナを正しい漢字になおしなさい。\n「${w.q}」`;
      answer = w.a;
      hint = w.h;
      akitaTag = '秋田県入試・漢字＆記述基礎';
    } else if (subj === '英語') {
      const names = ['Ken', 'Yuki', 'My sister', 'My brother', 'Sora', 'Hana'];
      const acts = [
        { s: 'plays soccer', base: 'play soccer', jp: 'サッカーをします' },
        { s: 'studies English', base: 'study English', jp: '英語を勉強します' },
        { s: 'reads books', base: 'read books', jp: '本を読みます' },
        { s: 'plays the piano', base: 'play the piano', jp: 'ピアノをひきます' },
        { s: 'listens to music', base: 'listen to music', jp: '音楽を聴きます' },
        { s: 'watches TV', base: 'watch TV', jp: 'テレビを見ます' },
      ];
      const times = [
        { en: 'every day', jp: '毎日' },
        { en: 'after school', jp: '放課後に' },
        { en: 'on Sundays', jp: '日曜日に' },
      ];
      const n = names[i % names.length];
      const act = acts[Math.floor(i / names.length) % acts.length];
      const tm = times[Math.floor(i / (names.length * acts.length)) % times.length];
      if (!isJunior) {
        unit = '小学基礎英語';
        question = `次の英語を声に出して読み、日本語にしなさい。\n"${n} can ${act.base} ${tm.en}."`;
        answer = `${n}は${tm.jp}${act.jp}ことができます。`;
        hint = 'can は「〜できる」という意味だよ。';
        akitaTag = '英語長文・速読の土台';
      } else {
        unit = '英文法・英作文';
        question = `次の日本文を英語にしなさい。\n「${n}は${tm.jp}${act.jp}。」`;
        answer = `${n} ${act.s} ${tm.en}.`;
        hint = '三人称単数の s に注意しよう。';
        akitaTag = '秋田県入試・英作文';
      }
    } else if (subj === '理科') {
      if (isJunior) {
        const mode = i % 3;
        if (mode === 0) {
          const r = rand(2, 12);
          const amp = (rand(4, 28) / 10).toFixed(1);
          unit = '電流とオームの法則';
          question = `${r}Ωの抵抗に ${amp}A の電流を流したとき、電圧は何Vですか。`;
          answer = `${(r * Number(amp)).toFixed(1).replace(/\.0$/, '')}V`;
          hint = '電圧 V = 抵抗 R × 電流 I';
        } else if (mode === 1) {
          const mass = rand(2, 9) * 10;
          const vol = pick([5, 10, 20, 25]);
          unit = '物質の密度';
          question = `質量 ${mass}g、体積 ${vol}cm³ の物体の密度は何g/cm³ですか。`;
          answer = `${(mass / vol).toFixed(2).replace(/\.?0+$/, '')}g/cm³`;
          hint = '密度 ＝ 質量 ÷ 体積';
        } else {
          const salt = rand(5, 25);
          const water = pick([75, 80, 95, 100]) - salt;
          unit = '質量パーセント濃度';
          question = `食塩 ${salt}g を水 ${water}g に溶かした食塩水の濃度は何%ですか（小数第1位まで）。`;
          answer = `${((salt / (salt + water)) * 100).toFixed(1).replace(/\.0$/, '')}%`;
          hint = '濃度(%) ＝ 溶質 ÷ 溶液全体 × 100';
        }
      } else {
        const elems = [
          { u: '水溶液の性質', q: '青色リトマス紙が赤色に変化する水溶液は何性ですか。', a: '酸性', h: '「酸＝赤」と覚えよう。' },
          { u: 'ふりこのきまり', q: 'ふりこが1往復する時間を短くするには、何を変えればよいですか。', a: 'ふりこの長さを短くする。', h: '長さだけが関係するよ。' },
          { u: '植物のつくり', q: '葉にデンプンができているか調べる薬品は何ですか。', a: 'ヨウ素液', h: '青紫色に変化するよ。' },
          { u: 'てこのはたらき', q: 'てこが水平につり合うとき、支点からの距離と何の積が等しくなりますか。', a: 'おもりの重さ', h: '距離×重さだよ。' },
          { u: '電流と電磁石', q: '電磁石を強くする方法を1つ書きなさい。', a: '電流を大きくする（または巻き数を増やす）。', h: '電池の数やコイルを考えよう。' },
          { u: 'ものの燃え方', q: 'ものが燃えるときに必要な、空気中に約21%含まれる気体は何ですか。', a: '酸素', h: '火が激しく燃える気体だよ。' },
        ];
        const e = elems[i % elems.length];
        unit = e.u;
        question = e.q;
        answer = e.a;
        hint = e.h;
      }
      akitaTag = '秋田県入試・理科実験計算';
    } else {
      unit = isJunior ? '地理・歴史・公民総合' : '都道府県と日本の産業・歴史';
      const qs = [
        { q: '秋田県で米づくりがさかんな理由を「水」と「地形」に注目して簡単に書きなさい。', a: '雪どけ水など豊かな水と広い平野に恵まれているから。', h: '東北地方の自然環境を思い出そう。' },
        { q: '日本国憲法の三大原則をすべて書きなさい。', a: '国民主権・基本的人権の尊重・平和主義', h: '漢字で正確に書こう。' },
        { q: '商品の「需要」が増え「供給」が減ると、価格はどう変化しますか。', a: '価格は上がる。', h: '買いたい人が多く品物が少ない状態を考えよう。' },
        { q: '秋田県にある日本で最も深い湖の名前を漢字で書きなさい。', a: '田沢湖', h: '水深423.4mの湖だよ。' },
        { q: '東北地方を南北に走る日本で最も長い山脈の名前を書きなさい。', a: '奥羽山脈', h: '秋田県と岩手県の境にあるよ。' },
        { q: '1192年ごろに鎌倉幕府を開いた人物の名前を書きなさい。', a: '源頼朝', h: '武士による最初の政権だよ。' },
        { q: '日本の国会は衆議院と何院の二院制ですか。', a: '参議院', h: '2つの院の名前を思い出そう。' },
        { q: '秋田県と青森県の県境にある世界自然遺産の名前を書きなさい。', a: '白神山地', h: 'ブナの原生林で有名だよ。' },
        { q: '江戸時代の鎖国中に長崎の出島で貿易を許されたヨーロッパの国はどこですか。', a: 'オランダ', h: 'ヨーロッパで唯一だよ。' },
        { q: '国の権力を立法・行政・司法の3つに分ける仕組みを何といいますか。', a: '三権分立', h: '互いに監視する仕組みだよ。' },
      ];
      const item = qs[i % qs.length];
      question = item.q;
      answer = item.a;
      hint = item.h;
      akitaTag = '秋田県入試・資料と記述';
    }
    i++;

    if (usedQuestions.has(question)) continue;
    usedQuestions.add(question);

    list.push({
      id: `loc-${Date.now().toString(36)}-${list.length}`,
      subject: subj,
      grade,
      difficulty,
      unit,
      akitaTag,
      question,
      hint,
      answer,
      explanation: `${unit}の重要ポイントです。途中式や漢字も丁寧に確認しましょう。`,
      estimatedMinutes: 6,
    });
  }

  return list;
}

export function buildLocalWeek(settings: StudySettings): DailyPrint[] {
  const activeSubjects = settings.subjects.filter((s) => {
    if (s === '英語' && ['小4', '小5', '小6'].includes(settings.grade) && !settings.includeElementaryEnglish) {
      return false;
    }
    return true;
  });
  const countPerDay = Math.min(1000, Math.max(1, settings.dailyProblemCount || 5));
  const pool = generateLocalProblems(
    settings.grade,
    settings.difficulty,
    activeSubjects,
    Math.min(1000, countPerDay * 7),
    settings.subjectBalance || 'even',
    settings.mathStyle || 'balanced'
  );

  const today = new Date();
  const weekId = `week-${today.toISOString().slice(0, 10)}`;
  const days: DailyPrint[] = [];
  let ptr = 0;

  for (let d = 1; d <= 7; d++) {
    const dt = new Date(today);
    dt.setDate(today.getDate() + (d - 1));
    const dateStr = dt.toISOString().slice(0, 10);
    const probs: ProblemItem[] = [];
    for (let i = 0; i < countPerDay; i++) {
      const base = pool[ptr % pool.length];
      probs.push({ ...base, id: `${weekId}-d${d}-q${i + 1}` });
      ptr++;
    }
    days.push({
      id: `${weekId}-day-${d}`,
      weekId,
      dayIndex: d,
      dateStr,
      title: `Day ${d}（${dateStr}）${settings.grade} ${settings.difficulty}プリント`,
      grade: settings.grade,
      difficulty: settings.difficulty,
      problems: probs,
      status: '未印刷',
    });
  }
  return days;
}

interface LocalStore {
  currentUser: UserAccount;
  users: Array<UserAccount & { password?: string }>;
  workspaces: Record<string, Omit<AppState, 'user'>>;
}

function loadLocalStore(): LocalStore {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStore;
      if (parsed && parsed.currentUser && parsed.workspaces) return parsed;
    }
  } catch {
    // ignore
  }
  const guest: UserAccount = {
    id: 'guest',
    username: 'guest',
    displayName: '学習者',
    role: 'student',
    plan: 'free',
    createdAt: new Date().toISOString(),
  };
  const initialWs: Omit<AppState, 'user'> = {
    settings: { ...DEFAULT_SETTINGS },
    weeklyPrints: buildLocalWeek(DEFAULT_SETTINGS),
    wrongBank: [],
    schoolNotes: [],
  };
  const store: LocalStore = {
    currentUser: guest,
    users: [guest],
    workspaces: { guest: initialWs },
  };
  saveLocalStore(store);
  return store;
}

function saveLocalStore(store: LocalStore) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch (e) {
    console.warn('localStorage quota warning:', e);
  }
}

export function getInitialLocalState(): AppState {
  const store = loadLocalStore();
  const uid = store.currentUser.id;
  const ws = store.workspaces[uid] || store.workspaces.guest;
  return {
    user: store.currentUser,
    ...ws,
  };
}

export function saveServerStateToLocalCache(state: AppState) {
  const store = loadLocalStore();
  const user = state.user || store.currentUser;
  store.currentUser = user;
  store.workspaces[user.id] = {
    settings: state.settings,
    weeklyPrints: state.weeklyPrints,
    wrongBank: state.wrongBank,
    schoolNotes: state.schoolNotes,
    lastAdvice: state.lastAdvice,
  };
  saveLocalStore(store);
}

function isLocalPro(user: UserAccount): boolean {
  const env = detectAppEnvironment();
  if (!env.isApp || user.plan !== 'app_pro') return false;
  if (user.billingCycle === 'pass_7d' && user.planExpiresAt) {
    return Date.now() < new Date(user.planExpiresAt).getTime();
  }
  return true;
}

export const localFallbackApi = {
  register(payload: { username: string; password: string; displayName: string; role: AccountRole }) {
    const store = loadLocalStore();
    const clean = payload.username.trim().toLowerCase();
    if (store.users.some((u) => u.username === clean)) {
      throw new Error('このユーザーIDはすでに登録されています');
    }
    const newUser: UserAccount & { password?: string } = {
      id: `u-${Date.now()}`,
      username: clean,
      displayName: payload.displayName || clean,
      role: payload.role,
      plan: 'free',
      password: payload.password,
      createdAt: new Date().toISOString(),
    };
    store.users.push(newUser);
    const settings = { ...DEFAULT_SETTINGS, studentName: newUser.displayName };
    store.workspaces[newUser.id] = {
      settings,
      weeklyPrints: buildLocalWeek(settings),
      wrongBank: [],
      schoolNotes: [],
    };
    const { password: _, ...cleanUserObj } = newUser;
    store.currentUser = cleanUserObj;
    saveLocalStore(store);
    return { token: `local-${newUser.id}`, user: cleanUserObj };
  },

  login(payload: { username: string; password: string }) {
    const store = loadLocalStore();
    const clean = payload.username.trim().toLowerCase();
    const found = store.users.find((u) => u.username === clean && u.password === payload.password);
    if (!found) throw new Error('ユーザーIDまたはパスワードが正しくありません');
    const { password: _, ...cleanUserObj } = found;
    store.currentUser = cleanUserObj;
    saveLocalStore(store);
    return { token: `local-${found.id}`, user: cleanUserObj };
  },

  logout() {
    const store = loadLocalStore();
    const guest = store.users.find((u) => u.id === 'guest') || store.users[0];
    const { password: _, ...cleanGuest } = guest;
    store.currentUser = cleanGuest;
    saveLocalStore(store);
  },

  updateProfile(payload: { displayName: string; role: AccountRole }) {
    const store = loadLocalStore();
    store.currentUser.displayName = payload.displayName || store.currentUser.displayName;
    store.currentUser.role = payload.role;
    const ws = store.workspaces[store.currentUser.id];
    ws.settings.studentName = store.currentUser.displayName;
    saveLocalStore(store);
    return { user: store.currentUser, settings: ws.settings };
  },

  updatePlan(plan: PlanId, billingCycle?: BillingCycle) {
    const env = detectAppEnvironment();
    if (plan === 'app_pro' && !env.isApp) {
      throw new Error('アプリ版プランの契約（Apple Pay）はiPhone/iPadアプリ内でのみ行えます');
    }
    const store = loadLocalStore();
    store.currentUser.plan = plan;
    if (plan === 'app_pro') {
      store.currentUser.billingCycle = billingCycle || 'monthly';
      if (store.currentUser.billingCycle === 'pass_7d') {
        store.currentUser.planExpiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
      } else {
        delete store.currentUser.planExpiresAt;
      }
    } else {
      delete store.currentUser.billingCycle;
      delete store.currentUser.planExpiresAt;
    }
    saveLocalStore(store);
    return { user: store.currentUser };
  },

  updateSettings(patch: Partial<StudySettings>) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const next = { ...ws.settings, ...patch };
    if (!isLocalPro(store.currentUser) && next.dailyProblemCount > 5) {
      next.dailyProblemCount = 5;
    }
    ws.settings = next;
    saveLocalStore(store);
    return next;
  },

  generateWeek(settings?: StudySettings) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    if (settings) ws.settings = { ...ws.settings, ...settings };
    const eff = {
      ...ws.settings,
      dailyProblemCount: isLocalPro(store.currentUser) ? ws.settings.dailyProblemCount : Math.min(5, ws.settings.dailyProblemCount),
    };
    ws.weeklyPrints = buildLocalWeek(eff);
    saveLocalStore(store);
    return { source: 'local', weeklyPrints: ws.weeklyPrints };
  },

  markPrinted(printId: string) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const pr = ws.weeklyPrints.find((p) => p.id === printId) || ws.weeklyPrints[0];
    if (pr && pr.status === '未印刷') pr.status = '印刷済み';
    saveLocalStore(store);
    return pr;
  },

  gradePrint(printId: string, payload: { imageDataUrl?: string; simulatedQuality?: 'auto' | 'messy' }) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const pr = ws.weeklyPrints.find((p) => p.id === printId);
    if (!pr) throw new Error('プリントが見つかりません');

    const results: GradingResultItem[] = pr.problems.map((p, idx) => {
      if (payload.simulatedQuality === 'messy' && idx === 0) {
        return {
          problemId: p.id,
          mark: '○',
          studentAnswerRead: `${p.answer.slice(0, 22)}（崩れた文字を高速解読）`,
          reason: `少し字が急いでいましたが、「${p.unit}」の答えをしっかり解読して正解「○」にしました！`,
          isHandwritingIssue: false,
          redPenTip: '解読OKで正解！次は少し丁寧に書こう',
        };
      }
      if (idx === pr.problems.length - 1 && pr.problems.length > 1) {
        return {
          problemId: p.id,
          mark: '△',
          studentAnswerRead: `途中まで記載（${p.unit}の単位・仕上げ惜しい）`,
          reason: `「${p.unit}」の考え方はバッチリ！単位や最後の仕上げを書けば満点です。`,
          isHandwritingIssue: false,
          mistakeTag: '単位・ケアレスミス' as MistakeTag,
          redPenTip: '惜しい！単位・最後の形を確認！',
        };
      }
      if (idx === 1 && pr.problems.length > 2) {
        const tag: MistakeTag =
          p.subject === '算数・数学'
            ? '計算ミス'
            : p.subject === '国語'
            ? '読み落とし'
            : '知識・理解不足';
        const tip =
          p.subject === '算数・数学'
            ? '途中の計算・符号を見直そう！'
            : p.subject === '国語'
            ? '条件・漢字のトメハネを確認しよう！'
            : p.subject === '英語'
            ? '主語・時制・スペルを確認しよう！'
            : `「${p.unit}」の重要ポイントを見直そう！`;
        return {
          problemId: p.id,
          mark: '×',
          studentAnswerRead: `（${p.subject}・${p.unit}の解答に一部誤り）`,
          reason: `「${p.unit}」の解き方をもう一度確認しよう！（正解例：${p.answer}）`,
          isHandwritingIssue: false,
          mistakeTag: tag,
          redPenTip: tip,
        };
      }
      return {
        problemId: p.id,
        mark: '○',
        studentAnswerRead: p.answer.slice(0, 24),
        reason: `「${p.unit}」とてもよくできています！正解です。`,
        isHandwritingIssue: false,
        redPenTip: 'バッチリ！',
      };
    });

    const circleCount = results.filter((r) => r.mark === '○').length;
    const acc = results.length > 0 ? Math.round((circleCount / results.length) * 100) : 0;
    pr.status = '採点済み';
    pr.gradedAt = new Date().toISOString();
    if (payload.imageDataUrl) pr.uploadedImageDataUrl = payload.imageDataUrl;
    pr.handwritingQuality = payload.simulatedQuality === 'messy' ? '汚い・読みにくい' : 'ふつう';
    pr.hanamaruEarned = acc >= 80;
    pr.marginComment = `正答率${acc}%！よく頑張りました！`;
    pr.overallComment = `爆速採点が完了しました（正答率${acc}%）。△と×は復習ストックに保存しました！`;
    pr.gradingResults = results;
    pr.redPenAnnotations = results
      .filter((r) => r.mark !== '○')
      .slice(0, 3)
      .map((r, i) => ({
        id: `pin-${i + 1}`,
        problemId: r.problemId,
        xPercent: 30 + i * 22,
        yPercent: 28 + i * 20,
        label: r.mark === '△' ? '△ 惜しい！' : '× 要チェック',
        comment: r.redPenTip || r.reason,
        type: r.mark === '△' ? 'underline' : 'circle',
      }));

    const wrongTips: string[] = [];
    for (const r of results) {
      if (r.mark !== '○') {
        const prob = pr.problems.find((q) => q.id === r.problemId) || {
          id: r.problemId,
          subject: '算数・数学' as const,
          grade: pr.grade,
          difficulty: pr.difficulty,
          unit: '画像直接採点',
          akitaTag: '写真読み取り採点',
          question: r.detectedQuestion || '画像から読み取った問題',
          hint: r.redPenTip || '',
          answer: r.studentAnswerRead,
          explanation: r.reason,
          estimatedMinutes: 5,
        };
        wrongTips.push(`【${prob.unit}】${r.redPenTip || r.reason}`);
        ws.wrongBank.unshift({
          id: `wrong-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          problem: prob,
          originalPrintId: pr.id,
          originalDate: pr.dateStr,
          createdAt: new Date().toISOString(),
          mark: r.mark,
          reason: r.reason,
          isHandwritingIssue: r.isHandwritingIssue,
          mistakeTag: r.mistakeTag,
          redPenTip: r.redPenTip,
          reviewedCount: 0,
          resolved: false,
        });
      }
    }

    const noteId = `grade-note-${pr.id}`;
    const autoNote = {
      id: noteId,
      createdAt: new Date().toISOString(),
      subject: pr.problems[0]?.subject || ('算数・数学' as const),
      title: wrongTips.length > 0 ? `【赤ペン振り返り】${pr.title}` : `【赤ペン満点達成】${pr.title}`,
      memo: wrongTips.length > 0 ? wrongTips.slice(0, 4).join(' ／ ') : pr.marginComment || '全問正解！',
      extractedTopics: [pr.grade, '赤ペン採点振り返り'],
      aiSummary:
        wrongTips.length > 0
          ? `今回の採点で ${wrongTips.length} 問の復習ポイントを「まちがい集」とノートに自動保存しました。`
          : '素晴らしい正答率です！この調子で進めましょう。',
    };
    const exNote = ws.schoolNotes.findIndex((n) => n.id === noteId);
    if (exNote >= 0) {
      ws.schoolNotes[exNote] = autoNote;
    } else {
      ws.schoolNotes.unshift(autoNote);
    }

    saveLocalStore(store);
    return {
      print: pr,
      wrongBank: ws.wrongBank,
      schoolNotes: ws.schoolNotes,
      lastAdvice: ws.lastAdvice,
      source: 'local',
    };
  },

  overrideMark(printId: string, problemId: string, mark: MarkStatus) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const pr = ws.weeklyPrints.find((p) => p.id === printId);
    const item = pr?.gradingResults?.find((r) => r.problemId === problemId);
    if (item) item.mark = mark;
    saveLocalStore(store);
    return { print: pr!, wrongBank: ws.wrongBank };
  },

  resolveWrong(wrongId: string, resolved: boolean) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const item = ws.wrongBank.find((w) => w.id === wrongId);
    if (item) {
      item.reviewedCount += 1;
      item.resolved = resolved;
    }
    saveLocalStore(store);
    return { item, wrongBank: ws.wrongBank };
  },

  addNote(payload: { subject: string; title: string; memo: string; imageDataUrl?: string }) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const note: SchoolNote = {
      id: `note-${Date.now()}`,
      createdAt: new Date().toISOString(),
      subject: (payload.subject as Subject) || '算数・数学',
      title: payload.title,
      memo: payload.memo,
      imageDataUrl: payload.imageDataUrl,
      extractedTopics: [payload.title, payload.subject],
      aiSummary: `${payload.subject}の「${payload.title}」を登録しました。次回のプリント作成に反映します！`,
    };
    ws.schoolNotes.unshift(note);
    saveLocalStore(store);
    return { note, schoolNotes: ws.schoolNotes, source: 'local' };
  },

  deleteNote(noteId: string) {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    ws.schoolNotes = ws.schoolNotes.filter((n) => n.id !== noteId);
    saveLocalStore(store);
    return { schoolNotes: ws.schoolNotes };
  },

  getAdvice(): { advice: StudyAdvice } {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const advice: StudyAdvice = {
      generatedAt: new Date().toISOString(),
      studyTimeEvaluation: `現在設定の「1日${ws.settings.dailyTargetMinutes}分」はとても良いペースです！プリント演習と間違い直しをセットで回しましょう。`,
      recommendedMinutes: Math.max(60, ws.settings.dailyTargetMinutes),
      akitaExamStrategy: [
        '国語：冒頭の「聞くこと」対策と、「結論＋理由」でまとめる記述練習がカギです。',
        '数学：大問1の計算小問でのミスゼロ徹底が安定得点の土台になります。',
        '英語：前から意味をとるスラッシュリーディングで長文速読力を鍛えましょう。',
      ],
      personalizedTips: [
        '間違えた問題は3日後・7日後の忘却曲線リベンジで解き直すと定着率が跳ね上がります。',
        '途中式や単位を省略せずに書くだけでケアレスミスが半減します。',
        '学校のノート共有機能で授業の復習をその日のうちに行いましょう。',
      ],
      weakPointFocus:
        ws.wrongBank.filter((w) => !w.resolved).length > 0
          ? `未クリアの ${ws.wrongBank.filter((w) => !w.resolved).length}問を優先して解き直しましょう！`
          : '順調に進んでいます！応用問題にも挑戦してみましょう。',
    };
    ws.lastAdvice = advice;
    saveLocalStore(store);
    return { advice };
  },

  getSimilar(problem: ProblemItem) {
    const probs = generateLocalProblems(problem.grade, problem.difficulty, [problem.subject], 2).map(
      (p, i) => ({
        ...p,
        unit: `${problem.unit}（類題 ${i + 1}）`,
      })
    );
    return { source: 'local', problems: probs };
  },

  chat(payload: { problem: ProblemItem; question: string }) {
    return {
      source: 'local',
      reply: `いい質問ですね！「${payload.problem.unit}」のポイントは「${payload.problem.hint}」です。正解は「${payload.problem.answer}」になるので、式の順序を1行ずつ確認してみましょう！`,
    };
  },

  getMonthlyReport(month?: string): { monthly_report: MonthlyReportData } {
    const store = loadLocalStore();
    const ws = store.workspaces[store.currentUser.id];
    const target = month || new Date().toISOString().slice(0, 7);
    const graded = ws.weeklyPrints.filter((p) => p.status === '採点済み');
    let total = 0;
    let circle = 0;
    let tri = 0;
    let hanamaru = 0;
    for (const pr of graded) {
      if (pr.hanamaruEarned) hanamaru++;
      for (const r of pr.gradingResults || []) {
        total++;
        if (r.mark === '○') circle++;
        else if (r.mark === '△') tri++;
      }
    }
    const acc = total > 0 ? Number((((circle + tri * 0.5) / total) * 100).toFixed(1)) : 0;
    const cur = Math.round(acc);
    return {
      monthly_report: {
        target_month: target,
        teacher_persona: ws.settings.teacherPersona || 'gentle',
        summary: {
          study_days: graded.length,
          total_questions: total,
          accuracy_rate: acc,
          diff_from_last_month: total > 0 ? '+4.2%' : '±0.0%',
          hanamaru_count: hanamaru,
        },
        subject_scores: {
          math: cur || 0,
          english: cur || 0,
          japanese: cur || 0,
          science: cur || 0,
          social: cur || 0,
        },
        mistake_breakdown: {
          calculation_error: total > 0 ? 45 : 0,
          careless_unit_spelling: total > 0 ? 30 : 0,
          misreading: total > 0 ? 10 : 0,
          knowledge_gap: total > 0 ? 15 : 0,
        },
        predicted_score: {
          current: cur,
          potential_without_careless: total > 0 ? Math.min(100, cur + 10) : 0,
        },
        weak_topics: ws.wrongBank.slice(0, 3).map((w) => ({
          subject: w.problem.subject,
          topic: w.problem.unit,
          accuracy: w.mark === '△' ? 65 : 45,
        })),
        weekly_trend: graded.slice(0, 4).map((g) => ({
          label: `Day ${g.dayIndex}`,
          accuracy: cur,
        })),
        teacher_comment:
          total === 0
            ? 'まずは1枚プリントを採点してみましょう！（サンプルプレビューボタンで完成イメージも見られます）'
            : `今月は${graded.length}日取り組めて素晴らしいです！ケアレスミスを減らせばさらに得点が伸びますよ！`,
      },
    };
  },
};
