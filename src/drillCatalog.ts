import { GradeLevel, Subject } from './types';

export interface DrillQuestion {
  id: string;
  question: string;
  answer: string;
  acceptedAnswers?: string[];
  hint: string;
  explanation: string;
}

export interface DrillBook {
  id: string;
  subject: Subject;
  gradeRange: GradeLevel[];
  unitOrder: number;
  title: string;
  hiraganaTitle?: string; // 小1〜小2向け
  subtitle: string;
  hiraganaSubtitle?: string;
  questions: DrillQuestion[];
}

export const SUBJECT_THEME: Record<
  Subject,
  {
    label: string;
    hiraganaLabel: string;
    coverGradient: string;
    coverGradientSoft: string;
    spineColor: string;
    badgeBg: string;
    badgeText: string;
    accentColor: string;
    iconEmoji: string;
  }
> = {
  '算数・数学': {
    label: '算数・数学',
    hiraganaLabel: 'さんすう',
    coverGradient: 'from-sky-500 via-blue-600 to-indigo-700',
    coverGradientSoft: 'from-sky-300 via-blue-400 to-blue-500',
    spineColor: 'bg-blue-900',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-blue-800',
    accentColor: '#2563EB',
    iconEmoji: '📐',
  },
  国語: {
    label: '国語',
    hiraganaLabel: 'こくご',
    coverGradient: 'from-rose-500 via-pink-600 to-red-600',
    coverGradientSoft: 'from-rose-300 via-pink-400 to-rose-500',
    spineColor: 'bg-rose-900',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-800',
    accentColor: '#E63946',
    iconEmoji: '📖',
  },
  英語: {
    label: '英語',
    hiraganaLabel: 'えいご',
    coverGradient: 'from-violet-500 via-purple-600 to-indigo-700',
    coverGradientSoft: 'from-violet-300 via-purple-400 to-indigo-400',
    spineColor: 'bg-purple-900',
    badgeBg: 'bg-purple-100',
    badgeText: 'text-purple-800',
    accentColor: '#7C3AED',
    iconEmoji: '🌎',
  },
  理科: {
    label: '理科',
    hiraganaLabel: 'りか',
    coverGradient: 'from-emerald-500 via-teal-600 to-green-700',
    coverGradientSoft: 'from-emerald-300 via-teal-400 to-green-500',
    spineColor: 'bg-emerald-900',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    accentColor: '#059669',
    iconEmoji: '🔬',
  },
  社会: {
    label: '社会',
    hiraganaLabel: 'しゃかい',
    coverGradient: 'from-amber-500 via-orange-500 to-amber-700',
    coverGradientSoft: 'from-amber-300 via-orange-300 to-amber-400',
    spineColor: 'bg-amber-900',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    accentColor: '#D97706',
    iconEmoji: '🗾',
  },
};

export const TEXTBOOK_PUBLISHERS: Record<Subject, string[]> = {
  '算数・数学': ['東京書籍', '啓林館', '学校図書', '教育出版'],
  国語: ['光村図書', '東京書籍', '教育出版'],
  英語: ['東京書籍（NEW HORIZON）', '開隆堂（SUNSHINE）', '三省堂（NEW CROWN）'],
  理科: ['東京書籍', '啓林館', '大日本図書'],
  社会: ['東京書籍', '帝国書院', '教育出版'],
};

export const DRILL_BOOKS: DrillBook[] = [
  // ===== 小1〜小2（やさしい・ひらがな中心） =====
  {
    id: 'drill-e12-math-1',
    subject: '算数・数学',
    gradeRange: ['小1', '小2'],
    unitOrder: 1,
    title: 'たしざん・ひきざん ドリル',
    hiraganaTitle: 'たしざん・ひきざん',
    subtitle: '10のまとまりと くりあがり',
    hiraganaSubtitle: '10のまとまりを つくろう',
    questions: [
      { id: 'q1', question: '7 + 5 = ？', answer: '12', hint: '7に 3を たすと 10に なるよ！', explanation: '5を 3と 2に わけて、7+3=10、10+2=12 だよ。' },
      { id: 'q2', question: '14 - 6 = ？', answer: '8', hint: '10から 6を ひいてみよう。', explanation: '10-6=4、4+4=8 に なるよ。' },
      { id: 'q3', question: 'りんごが 9こ あります。4こ たべると のこりは なんこ？', answer: '5', acceptedAnswers: ['5', '5こ'], hint: 'のこりを もとめるから ひきざんだよ。', explanation: '9 - 4 = 5こ です。' },
    ],
  },
  {
    id: 'drill-e12-math-2',
    subject: '算数・数学',
    gradeRange: ['小1', '小2'],
    unitOrder: 2,
    title: 'かけざん九九 と とけい',
    hiraganaTitle: '九九と とけい',
    subtitle: 'リズムで おぼえる かけざん',
    hiraganaSubtitle: 'とけいと 九九の れんしゅう',
    questions: [
      { id: 'q1', question: '4 × 6 = ？', answer: '24', hint: '「しろく」の 九九だよ！', explanation: '4 × 6 = 24 です。' },
      { id: 'q2', question: '8 × 7 = ？', answer: '56', hint: '「はちしち」を おもいだそう。', explanation: '8 × 7 = 56 です。' },
      { id: 'q3', question: '1時間は なん分ですか？（数字だけでこたえてね）', answer: '60', acceptedAnswers: ['60', '60分'], hint: 'とけいの ながい はりが 1しゅう する時間だよ。', explanation: '1時間 = 60分 です。' },
    ],
  },
  {
    id: 'drill-e12-kokugo-1',
    subject: '国語',
    gradeRange: ['小1', '小2'],
    unitOrder: 1,
    title: 'ひらがな・ことばの きほん',
    hiraganaTitle: 'ことばの きほん',
    subtitle: 'まちがえやすい かな・はんたいことば',
    hiraganaSubtitle: 'たのしい ことばあそび',
    questions: [
      { id: 'q1', question: '「おおきい」の はんたいの ことばは？', answer: 'ちいさい', acceptedAnswers: ['ちいさい', '小さい'], hint: '「ち」から はじまるよ。', explanation: '「おおきい」↔「ちいさい」です。' },
      { id: 'q2', question: '「あつい」の はんたいの ことばは？', answer: 'さむい', acceptedAnswers: ['さむい', '寒い', 'つめたい', '冷たい'], hint: 'ふゆに かんじる ことばだよ。', explanation: 'きおんは「さむい」、ものなら「つめたい」も 正解です！' },
      { id: 'q3', question: '「やま」を かん字で かくと？', answer: '山', hint: '3かいて かく かん字だよ。', explanation: '「やま」は「山」です。' },
    ],
  },
  // ===== 小3〜小6 =====
  {
    id: 'drill-e36-math-1',
    subject: '算数・数学',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    title: 'わり算・小数・分数マスター',
    subtitle: '計算のきまりと小数・分数',
    questions: [
      { id: 'q1', question: '96 ÷ 4 = ？', answer: '24', hint: '90と6（または80と16）に分けて考えよう。', explanation: '80÷4=20、16÷4=4 なので 24 です。' },
      { id: 'q2', question: '1.5 × 4 = ？', answer: '6', acceptedAnswers: ['6', '6.0'], hint: '15 × 4 = 60 から小数点を戻そう。', explanation: '1.5 × 4 = 6.0 = 6 です。' },
      { id: 'q3', question: '時速4kmで3時間歩くと何km進みますか？（数字のみ）', answer: '12', acceptedAnswers: ['12', '12km'], hint: '道のり ＝ 速さ × 時間。', explanation: '4 × 3 = 12km です。' },
    ],
  },
  {
    id: 'drill-e36-math-2',
    subject: '算数・数学',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 2,
    title: '割合と図形の面積',
    subtitle: '百分率・三角形・円の面積',
    questions: [
      { id: 'q1', question: '1,000円の 20%引きは いくらですか？（数字のみ）', answer: '800', acceptedAnswers: ['800', '800円'], hint: '100% - 20% = 80%（0.8倍）だよ。', explanation: '1000 × 0.8 = 800円 です。' },
      { id: 'q2', question: '底辺 8cm、高さ 5cm の三角形の面積は何cm²？（数字のみ）', answer: '20', acceptedAnswers: ['20', '20cm2'], hint: '底辺 × 高さ ÷ 2。', explanation: '8 × 5 ÷ 2 = 20cm² です。' },
      { id: 'q3', question: '6 : 9 を最も簡単な整数比にすると？（例 1:2）', answer: '2:3', acceptedAnswers: ['2:3', '2：3'], hint: '両方を 3 でわってみよう。', explanation: '6÷3 : 9÷3 = 2 : 3 です。' },
    ],
  },
  {
    id: 'drill-e36-kokugo-1',
    subject: '国語',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    title: '漢字・主語述語・ことわざ',
    subtitle: '読解と語彙の土台づくり',
    questions: [
      { id: 'q1', question: '「犬も歩けば（　）に当たる」の（　）に入る漢字1字またはひらがなは？', answer: '棒', acceptedAnswers: ['棒', 'ぼう'], hint: '「ぼう」だよ。', explanation: '「犬も歩けば棒に当たる」です。' },
      { id: 'q2', question: '「妹が学校へ走る。」の述語はどれ？（ひらがな/漢字）', answer: '走る', acceptedAnswers: ['走る', 'はしる'], hint: '「どうする」を表す言葉だよ。', explanation: '主語が「妹が」、述語が「走る」です。' },
      { id: 'q3', question: '「きょうりょく（力を合わせる）」を漢字2文字で書くと？', answer: '協力', hint: '「協」と「力」の組み合わせ。', explanation: '「協力」です。' },
    ],
  },
  {
    id: 'drill-e36-science-1',
    subject: '理科',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    title: '植物・昆虫・もののとけ方',
    subtitle: '観察と実験のポイント整理',
    questions: [
      { id: 'q1', question: '植物が日光を受けて葉でデンプンを作るはたらきを何という？（漢字3文字）', answer: '光合成', hint: '光を使って「合成」するよ。', explanation: '「光合成」といいます。' },
      { id: 'q2', question: '酸素や二酸化炭素のうち、ものを燃やすはたらきがある気体は？', answer: '酸素', acceptedAnswers: ['酸素', 'さんそ'], hint: '空気中に約21%ふくまれる気体だよ。', explanation: 'ものを燃やすはたらき（助燃性）があるのは酸素です。' },
      { id: 'q3', question: 'てこが水平につり合うとき、支点からの距離と重さの積はどうなる？（漢字2文字で「同じ」など）', answer: '同じ', acceptedAnswers: ['同じ', '等しい'], hint: '左と右の「距離×重さ」を比べよう。', explanation: '左右の「支点からの距離 × 重さ」が同じときつり合います。' },
    ],
  },
  {
    id: 'drill-e36-social-1',
    subject: '社会',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    title: '日本の地理・都道府県・歴史',
    subtitle: '地図記号と日本の産業・歴史',
    questions: [
      { id: 'q1', question: '日本で一番面積が大きい都道府県は？', answer: '北海道', hint: '日本の北にある大きな島だよ。', explanation: '北海道です。' },
      { id: 'q2', question: '日本国憲法の三大原則は「国民主権」「基本的人権の尊重」とあと1つは何？', answer: '平和主義', hint: '戦争をしないという考えだよ。', explanation: '「平和主義」です。' },
      { id: 'q3', question: '江戸幕府を開いた人物は誰？', answer: '徳川家康', hint: '1603年に征夷大将軍になったよ。', explanation: '徳川家康です。' },
    ],
  },
  {
    id: 'drill-e36-english-1',
    subject: '英語',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    title: '小学生の楽しい英語表現',
    subtitle: 'あいさつ・曜日・すきなもの',
    questions: [
      { id: 'q1', question: '「私はサッカーが好きです」→ I (　) soccer.（英語1語）', answer: 'like', hint: '「〜が好き」を表す動詞だよ。', explanation: 'I like soccer. です。' },
      { id: 'q2', question: '「日曜日」を英語で書くと？', answer: 'Sunday', acceptedAnswers: ['Sunday', 'sunday'], hint: 'Sun（太陽）＋ day だよ。', explanation: 'Sunday です。' },
      { id: 'q3', question: '「おはようございます」を英語で言うと？ Good (　).', answer: 'morning', acceptedAnswers: ['morning', 'Morning'], hint: '「朝」を表す単語だよ。', explanation: 'Good morning. です。' },
    ],
  },
  // ===== 中1〜中3 =====
  {
    id: 'drill-j13-math-1',
    subject: '算数・数学',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 1,
    title: '正負の数・文字式・方程式',
    subtitle: '中学数学の計算＆移項の完全攻略',
    questions: [
      { id: 'q1', question: '(-3) × (-4) + 2 = ？', answer: '14', hint: 'マイナス×マイナスはプラス！', explanation: '12 + 2 = 14 です。' },
      { id: 'q2', question: '方程式 3x - 5 = 10 の解 x = ？', answer: '5', acceptedAnswers: ['5', 'x=5'], hint: '-5 を右辺に移項すると +5 になるよ。', explanation: '3x = 15 より x = 5 です。' },
      { id: 'q3', question: '(x + 3)(x - 3) を展開すると x² - (　) になる。（　）の数字は？', answer: '9', hint: '和と差の積 (a+b)(a-b) = a² - b²。', explanation: 'x² - 3² = x² - 9 です。' },
    ],
  },
  {
    id: 'drill-j13-english-1',
    subject: '英語',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 1,
    title: '中学英語 文法＆定期テスト対策',
    subtitle: 'be動詞・一般動詞・過去形・不定詞',
    questions: [
      { id: 'q1', question: '「彼は昨日テニスをしました」→ He (　) tennis yesterday.', answer: 'played', hint: 'yesterday があるから過去形！', explanation: 'play に -ed をつけて played です。' },
      { id: 'q2', question: '「私は明日、図書館に行くつもりです」→ I am (　) to visit the library tomorrow.', answer: 'going', hint: 'be going to ＋ 動詞の原形。', explanation: 'be going to 〜 で「〜するつもり」です。' },
      { id: 'q3', question: '「この本は彼によって書かれました」→ This book was (　) by him.', answer: 'written', hint: 'write の過去分詞（受動態）だよ。', explanation: 'write - wrote - written なので written です。' },
    ],
  },
  {
    id: 'drill-j13-kokugo-1',
    subject: '国語',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 1,
    title: '中学国語 文法・古文・漢字',
    subtitle: '定期テスト＆入試頻出ポイント',
    questions: [
      { id: 'q1', question: '古文で「いと」は現代語でどういう意味？（ひらがな3文字で「とても」など）', answer: 'とても', acceptedAnswers: ['とても', 'たいへん'], hint: '「いとをかし」＝「とても趣がある」だよ。', explanation: '「いと」は「とても・たいへん」という意味です。' },
      { id: 'q2', question: '活用があり、単独で述語になれて、言い切りの形がウ段で終わる品詞は？', answer: '動詞', hint: '「走る・書く・読む」などの品詞だよ。', explanation: '「動詞」です。' },
      { id: 'q3', question: '「推敲（すいこう）」の意味として正しいのは「文章を練り直す」こと。では「矛盾」とは前後のつじつまが（合う / 合わない）こと？', answer: '合わない', hint: 'どんな盾も突き通す矛と、どんな矛も防ぐ盾の話から来ているよ。', explanation: '前後のつじつまが「合わない」ことです。' },
    ],
  },
  {
    id: 'drill-j13-science-1',
    subject: '理科',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 1,
    title: '中学理科 電気・化学・イオン',
    subtitle: 'オームの法則・化学反応式・イオン',
    questions: [
      { id: 'q1', question: '電圧 6V、抵抗 3Ω のとき流れる電流は何A？（数字のみ）', answer: '2', acceptedAnswers: ['2', '2A'], hint: '電流 ＝ 電圧 ÷ 抵抗。', explanation: '6 ÷ 3 = 2A です。' },
      { id: 'q2', question: '水が電気分解されるとき、陽極（＋極）に発生する気体は？', answer: '酸素', hint: '陰極に水素、陽極に…？', explanation: '陽極に酸素、陰極に水素が 1:2 の体積比で発生します。' },
      { id: 'q3', question: '酸性の水溶液に共通して含まれるイオンは「（　）イオン」？', answer: '水素', acceptedAnswers: ['水素', 'H+'], hint: '化学式 H⁺ で表されるよ。', explanation: '水素イオン（H⁺）です。' },
    ],
  },
  {
    id: 'drill-j13-social-1',
    subject: '社会',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 1,
    title: '中学社会 地理・歴史・公民',
    subtitle: '重要年代・条約・三権分立',
    questions: [
      { id: 'q1', question: '1192年や1185年に関連する、源頼朝が開いた幕府は「（　）幕府」？', answer: '鎌倉', acceptedAnswers: ['鎌倉', 'かまくら'], hint: '神奈川県の地名だよ。', explanation: '鎌倉幕府です。' },
      { id: 'q2', question: '日本の三権分立において、予算を議決し法律を作る「国権の最高機関」は？', answer: '国会', hint: '衆議院と参議院からなるよ。', explanation: '国会（立法権）です。' },
      { id: 'q3', question: '日本とアメリカが1854年に結んだ、下田・函館の開港を決めた条約は「日米（　）条約」？', answer: '和親', hint: 'ペリーが再来航して結んだよ。', explanation: '日米和親条約です。' },
    ],
  },
];
