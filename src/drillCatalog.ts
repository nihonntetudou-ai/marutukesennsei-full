import { GradeLevel, Subject } from './types';

export interface DrillQuestion {
  id: string;
  question: string;
  answer: string;
  acceptedAnswers?: string[];
  hint: string;
  explanation: string;
}

export interface TextbookSummary {
  lead: string; // やさしい導入・単元のねらい
  points: { title: string; body: string }[]; // 要点・公式カード
  example: { question: string; steps: string[]; answer: string }; // 例題と解き方
}

export interface DrillBook {
  id: string;
  subject: Subject;
  gradeRange: GradeLevel[];
  unitOrder: number;
  publisherOrders?: Record<string, number>; // 教科書会社ごとの単元順
  term: '1学期' | '2学期' | '3学期';
  title: string;
  hiraganaTitle?: string;
  subtitle: string;
  hiraganaSubtitle?: string;
  summary: TextbookSummary;
  hiraganaSummary?: TextbookSummary;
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
  // ===== 小1〜小2 =====
  {
    id: 'drill-e12-math-1',
    subject: '算数・数学',
    gradeRange: ['小1', '小2'],
    unitOrder: 1,
    publisherOrders: { 東京書籍: 1, 啓林館: 1, 学校図書: 1, 教育出版: 1 },
    term: '1学期',
    title: 'たしざん・ひきざん（10のまとまり）',
    hiraganaTitle: 'たしざん・ひきざん',
    subtitle: 'あわせていくつ・のこりはいくつ',
    hiraganaSubtitle: '10のまとまりを つくろう',
    summary: {
      lead: '10を こえる たしざん・ひきざんは「10のまとまり」を つくると かんたんに けいさん できます。',
      points: [
        { title: 'さくらんぼ けいさん（たしざん）', body: '7 + 5 なら、7に 3を たして 10に するため、5を「3と2」に わけます。10 + 2 = 12！' },
        { title: '10から ひく（ひきざん）', body: '14 - 6 なら、14を「10と4」に わけて、10 - 6 = 4、のこりの 4 + 4 = 8 と けいさん します。' },
      ],
      example: {
        question: '8 + 6 を さくらんぼけいさんで とこう。',
        steps: ['① 8は あと 2で 10に なる。', '② 6を「2と 4」に わける。', '③ 8 + 2 = 10、10 + 4 = 14！'],
        answer: '14',
      },
    },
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
    publisherOrders: { 東京書籍: 2, 啓林館: 3, 学校図書: 2, 教育出版: 2 },
    term: '2学期',
    title: 'かけざん九九 と とけい',
    hiraganaTitle: '九九と とけい',
    subtitle: '1あたりの数 × いくつ分・時こく',
    hiraganaSubtitle: 'とけいと 九九の れんしゅう',
    summary: {
      lead: 'かけざんは「1つ分の数 × いくつ分」で もとめます。とけいは 60分で 1時間 くりあがります。',
      points: [
        { title: 'かけざんの いみ', body: '1ふくろに 4こ 入った みかんが 6ふくろ あるとき、4 × 6 = 24こ に なります。' },
        { title: 'とけいの ルール', body: '1時間 ＝ 60分。長い はりが 1めもり 進むと 1分、1しゅう すると 1時間 です。' },
      ],
      example: {
        question: '1はこに 6本入りの えんぴつが 4はこ あります。ぜんぶで なん本？',
        steps: ['① 1はこ分は 6本。', '② それが 4はこ分 ある。', '③ 6 × 4 = 24！'],
        answer: '24本',
      },
    },
    questions: [
      { id: 'q1', question: '4 × 6 = ？', answer: '24', hint: '「しろく」の 九九だよ！', explanation: '4 × 6 = 24 です。' },
      { id: 'q2', question: '8 × 7 = ？', answer: '56', hint: '「はちしち」を おもいだそう。', explanation: '8 × 7 = 56 です。' },
      { id: 'q3', question: '1時間は なん分ですか？（数字だけでこたえてね）', answer: '60', acceptedAnswers: ['60', '60分'], hint: 'とけいの ながい はりが 1しゅう する時間だよ。', explanation: '1時間 = 60分 です。' },
    ],
  },
  {
    id: 'drill-e12-math-3',
    subject: '算数・数学',
    gradeRange: ['小1', '小2'],
    unitOrder: 3,
    publisherOrders: { 東京書籍: 3, 啓林館: 2, 学校図書: 3, 教育出版: 3 },
    term: '3学期',
    title: 'ながさ と はこの かたち',
    hiraganaTitle: 'ながさと かたち',
    subtitle: 'cm・mm・m と ちょうほうけい',
    hiraganaSubtitle: 'ものさしと かたち',
    summary: {
      lead: 'ながさの たんいは「1cm ＝ 10mm」「1m ＝ 100cm」。はこの かたちは めんが 6つ あります。',
      points: [
        { title: 'ながさの たんい', body: '1cm ＝ 10mm、1m ＝ 100cm。まざった ときは たんいを そろえて くらべます。' },
        { title: 'はこの かたち', body: 'さいころや ティッシュの はこには、めんが 6つ、へんが 12本、ちょうてんが 8つ あります。' },
      ],
      example: {
        question: '3cm 5mm は なんmm ですか。',
        steps: ['① 1cm ＝ 10mm なので、3cm ＝ 30mm。', '② 30mm ＋ 5mm ＝ 35mm！'],
        answer: '35mm',
      },
    },
    questions: [
      { id: 'q1', question: '1cm は なんmm ですか？（数字のみ）', answer: '10', acceptedAnswers: ['10', '10mm'], hint: 'ものさしの 小さい 1めもりが 1mm だよ。', explanation: '1cm = 10mm です。' },
      { id: 'q2', question: '1m は なんcm ですか？（数字のみ）', answer: '100', acceptedAnswers: ['100', '100cm'], hint: '「メートル」は 100cm の ことだよ。', explanation: '1m = 100cm です。' },
      { id: 'q3', question: 'はこの かたちには「めん」が いくつ ありますか？（数字のみ）', answer: '6', acceptedAnswers: ['6', '6つ'], hint: 'うえ・した・まえ・うしろ・ひだり・みぎ を かぞえよう。', explanation: 'ぜんぶで 6つ あります。' },
    ],
  },
  {
    id: 'drill-e12-kokugo-1',
    subject: '国語',
    gradeRange: ['小1', '小2'],
    unitOrder: 1,
    publisherOrders: { 光村図書: 1, 東京書籍: 1, 教育出版: 1 },
    term: '1学期',
    title: 'ひらがな・ことばの きほん',
    hiraganaTitle: 'ことばの きほん',
    subtitle: 'のばすおと・ちいさい「っ」・はんたいことば',
    hiraganaSubtitle: 'たのしい ことばあそび',
    summary: {
      lead: 'ことばには「はんたいの いみの ことば」や、「を・は・へ」の つかいかたの ルールが あります。',
      points: [
        { title: 'くっつきの「は・を・へ」', body: '「わたし は」「ほん を」「がっこう へ」のように、文をつなぐときは「わ・お・え」ではなく「は・を・へ」とかきます。' },
        { title: 'はんたいことば', body: 'おおきい↔ちいさい、ながい↔みじかい、あつい↔さむい など ペアで おぼえよう。' },
      ],
      example: {
        question: '（ ）に「は・わ」の どちらが はいるかな？「きょう（ ） いい てんきだ。」',
        steps: ['①「きょう」の あとに つづく くっつきことば。', '② 文をつなぐときは「は」を つかう！'],
        answer: 'は',
      },
    },
    questions: [
      { id: 'q1', question: '「おおきい」の はんたいの ことばは？', answer: 'ちいさい', acceptedAnswers: ['ちいさい', '小さい'], hint: '「ち」から はじまるよ。', explanation: '「おおきい」↔「ちいさい」です。' },
      { id: 'q2', question: '「あつい」の はんたいの ことばは？', answer: 'さむい', acceptedAnswers: ['さむい', '寒い', 'つめたい', '冷たい'], hint: 'ふゆに かんじる ことばだよ。', explanation: 'きおんは「さむい」、ものなら「つめたい」も 正解です！' },
      { id: 'q3', question: '「やま」を かん字で かくと？', answer: '山', hint: '3かいて かく かん字だよ。', explanation: '「やま」は「山」です。' },
    ],
  },
  {
    id: 'drill-e12-kokugo-2',
    subject: '国語',
    gradeRange: ['小1', '小2'],
    unitOrder: 2,
    publisherOrders: { 光村図書: 2, 東京書籍: 2, 教育出版: 2 },
    term: '2学期',
    title: 'しゅごと じゅつご・かん字',
    hiraganaTitle: 'しゅごと かん字',
    subtitle: '「なにが」「どうする」を 見つけよう',
    hiraganaSubtitle: '文の くみたて',
    summary: {
      lead: '文は「なにが（しゅご）」と「どうする・どんなだ（じゅつご）」が そろうと 分かりやすくなります。',
      points: [
        { title: 'しゅご（だれが・なにが）', body: '「いぬが ほえる。」では「いぬが」が しゅご です。' },
        { title: 'じゅつご（どうする・なにだ）', body: '文の さいごに くる「ほえる」「あおい」「うさぎだ」などが じゅつご です。' },
      ],
      example: {
        question: '「ことりが そらを とぶ。」の しゅごは どれ？',
        steps: ['①「なにが」にあたる 部分を さがす。', '②「ことりが」が しゅご、「とぶ」が じゅつご！'],
        answer: 'ことりが',
      },
    },
    questions: [
      { id: 'q1', question: '「うさぎが はねる。」の しゅごは どれ？', answer: 'うさぎが', acceptedAnswers: ['うさぎが', 'うさぎ'], hint: '「なにが」に あたる ことばだよ。', explanation: '「うさぎが」が しゅご です。' },
      { id: 'q2', question: '「そらが あおい。」の じゅつごは どれ？', answer: 'あおい', acceptedAnswers: ['あおい', '青い'], hint: '「どんなだ」を あらわす ことばだよ。', explanation: '「あおい」が じゅつご です。' },
      { id: 'q3', question: '「かわ」を かん字で かくと？', answer: '川', hint: '3本の せんを たてに かくよ。', explanation: '「川」です。' },
    ],
  },

  // ===== 小3〜小6 =====
  {
    id: 'drill-e36-math-1',
    subject: '算数・数学',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    publisherOrders: { 東京書籍: 1, 啓林館: 1, 学校図書: 1, 教育出版: 1 },
    term: '1学期',
    title: 'わり算・小数・計算のきまり',
    subtitle: '筆算と計算のくふう（結合・分配）',
    summary: {
      lead: '大きな数のわり算や小数の計算では、「小数点の位置」と「計算の順序（×÷が先）」がカギです。',
      points: [
        { title: '計算の順序', body: '（　）の中 → × と ÷ → ＋ と － の順で計算します。' },
        { title: '小数のかけ算', body: '1.5 × 4 は、整数と同じように 15 × 4 = 60 を計算し、小数点以下のけた数（1けた）だけ左へ動かして 6.0 ＝ 6 にします。' },
      ],
      example: {
        question: '25 × 12 を工夫して暗算しよう。',
        steps: ['① 12 を「4 × 3」に分ける。', '② 25 × 4 ＝ 100 を先に作る！', '③ 100 × 3 ＝ 300！'],
        answer: '300',
      },
    },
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
    publisherOrders: { 東京書籍: 2, 啓林館: 3, 学校図書: 2, 教育出版: 2 },
    term: '2学期',
    title: '割合・比・図形の面積',
    subtitle: '百分率・三角形・円の面積公式',
    summary: {
      lead: '割合は「くらべる量 ÷ もとにする量」、図形は「高さは必ず底辺と垂直」が鉄則です。',
      points: [
        { title: '割合と％（百分率）', body: '20%引き ＝ もとの 100% − 20% ＝ 80%（0.8倍）。「の」の前後を「×」にすると速く解けます。' },
        { title: '面積の公式', body: '三角形＝底辺×高さ÷2 ／ 平行四辺形＝底辺×高さ ／ 円＝半径×半径×3.14。' },
      ],
      example: {
        question: '2,000円の 30%引き の代金はいくら？',
        steps: ['① 100% − 30% ＝ 70%（0.7）を払う。', '② 2000 × 0.7 ＝ 1,400円！'],
        answer: '1,400円',
      },
    },
    questions: [
      { id: 'q1', question: '1,000円の 20%引きは いくらですか？（数字のみ）', answer: '800', acceptedAnswers: ['800', '800円'], hint: '100% - 20% = 80%（0.8倍）だよ。', explanation: '1000 × 0.8 = 800円 です。' },
      { id: 'q2', question: '底辺 8cm、高さ 5cm の三角形の面積は何cm²？（数字のみ）', answer: '20', acceptedAnswers: ['20', '20cm2'], hint: '底辺 × 高さ ÷ 2。', explanation: '8 × 5 ÷ 2 = 20cm² です。' },
      { id: 'q3', question: '6 : 9 を最も簡単な整数比にすると？（例 1:2）', answer: '2:3', acceptedAnswers: ['2:3', '2：3'], hint: '両方を 3 でわってみよう。', explanation: '6÷3 : 9÷3 = 2 : 3 です。' },
    ],
  },
  {
    id: 'drill-e36-math-3',
    subject: '算数・数学',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 3,
    publisherOrders: { 東京書籍: 3, 啓林館: 2, 学校図書: 3, 教育出版: 3 },
    term: '3学期',
    title: '分数のたし算・かけ算・速さ',
    subtitle: '通分・約分 と みはじ（道のり・速さ・時間）',
    summary: {
      lead: '分数のたし算・ひき算は「通分」、かけ算は「分子どうし・分母どうし（途中で約分！）」で計算します。',
      points: [
        { title: '通分と約分', body: '分母が違うたし算は最小公倍数で分母をそろえます。答えが約分できるときは必ず最後まで約分します。' },
        { title: '速さの3公式', body: '道のり ＝ 速さ × 時間 ／ 速さ ＝ 道のり ÷ 時間 ／ 時間 ＝ 道のり ÷ 速さ。単位（分・時間）をそろえて計算！' },
      ],
      example: {
        question: '1/2 + 1/3 を計算しよう。',
        steps: ['① 分母 2 と 3 の最小公倍数は 6。', '② 3/6 + 2/6 ＝ 5/6！'],
        answer: '5/6',
      },
    },
    questions: [
      { id: 'q1', question: '1/2 + 1/4 = ？（例 3/4）', answer: '3/4', acceptedAnswers: ['3/4'], hint: '分母を 4 にそろえよう（1/2 = 2/4）。', explanation: '2/4 + 1/4 = 3/4 です。' },
      { id: 'q2', question: '時速 60km で走る車は、2時間で 何km 進みますか？（数字のみ）', answer: '120', acceptedAnswers: ['120', '120km'], hint: '道のり ＝ 速さ × 時間。', explanation: '60 × 2 = 120km です。' },
      { id: 'q3', question: '12と18の最大公約数はいくつ？', answer: '6', hint: '両方をわれる一番大きい数だよ。', explanation: '12も18も 6 でわれます。' },
    ],
  },
  {
    id: 'drill-e36-kokugo-1',
    subject: '国語',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    publisherOrders: { 光村図書: 1, 東京書籍: 1, 教育出版: 1 },
    term: '1学期',
    title: '文の組み立て・漢字・ことわざ',
    subtitle: '主語と述語・修飾語・慣用句',
    summary: {
      lead: '長い文でも「何が・どうする」の骨組み（主語・述語）を先に見抜くと、文章の意味がすっきり分かります。',
      points: [
        { title: '修飾語（くわしくする言葉）', body: '「とても きれいな 花が さく。」の「とても」「きれいな」は、後ろの言葉をくわしくする修飾語です。' },
        { title: '指示語（こそあど言葉）', body: '「これ・それ・あれ」が出たら、必ずすぐ前の文から指している内容を探します。' },
      ],
      example: {
        question: '「きのう、兄が公園で速く走った。」の主語と述語は？',
        steps: ['① だれが？ → 兄が（主語）', '② どうした？ → 走った（述語）'],
        answer: '主語：兄が ／ 述語：走った',
      },
    },
    questions: [
      { id: 'q1', question: '「犬も歩けば（　）に当たる」の（　）に入る漢字1字またはひらがなは？', answer: '棒', acceptedAnswers: ['棒', 'ぼう'], hint: '「ぼう」だよ。', explanation: '「犬も歩けば棒に当たる」です。' },
      { id: 'q2', question: '「妹が学校へ走る。」の述語はどれ？', answer: '走る', acceptedAnswers: ['走る', 'はしる'], hint: '「どうする」を表す言葉だよ。', explanation: '主語が「妹が」、述語が「走る」です。' },
      { id: 'q3', question: '「きょうりょく（力を合わせる）」を漢字2文字で書くと？', answer: '協力', hint: '「協」と「力」の組み合わせ。', explanation: '「協力」です。' },
    ],
  },
  {
    id: 'drill-e36-science-1',
    subject: '理科',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    publisherOrders: { 東京書籍: 1, 啓林館: 1, 大日本図書: 1 },
    term: '1学期',
    title: '植物のつくり・光合成・気体',
    subtitle: '葉のはたらきと酸素・二酸化炭素',
    summary: {
      lead: '理科は「実験の目的 → 結果 → 理由」の3点セットで覚えると、記述問題もスラスラ書けます。',
      points: [
        { title: '光合成と呼吸', body: '日光が当たると葉は二酸化炭素を取り入れ、デンプンと酸素を作ります（光合成）。夜は酸素を吸って二酸化炭素を出します（呼吸）。' },
        { title: '気体の性質', body: '酸素＝ものを燃やすはたらき ／ 二酸化炭素＝石灰水を白くにごらせる ／ 水素＝火を近づけると音を立てて燃える。' },
      ],
      example: {
        question: '葉にアルミはくをかぶせて日光に当てたあとヨウ素液をつけると何色になる？',
        steps: ['① 光が当たらないので光合成できない。', '② デンプンが作られないので青むらさき色に変化しない。'],
        answer: '変化しない（うすい茶色のまま）',
      },
    },
    questions: [
      { id: 'q1', question: '植物が日光を受けて葉でデンプンを作るはたらきを何という？（漢字3文字）', answer: '光合成', hint: '光を使って「合成」するよ。', explanation: '「光合成」といいます。' },
      { id: 'q2', question: '酸素や二酸化炭素のうち、ものを燃やすはたらきがある気体は？', answer: '酸素', acceptedAnswers: ['酸素', 'さんそ'], hint: '空気中に約21%ふくまれる気体だよ。', explanation: 'ものを燃やすはたらき（助燃性）があるのは酸素です。' },
      { id: 'q3', question: 'てこが水平につり合うとき、支点からの距離と重さの積はどうなる？（漢字2文字）', answer: '同じ', acceptedAnswers: ['同じ', '等しい'], hint: '左と右の「距離×重さ」を比べよう。', explanation: '左右の「支点からの距離 × 重さ」が同じときつり合います。' },
    ],
  },
  {
    id: 'drill-e36-social-1',
    subject: '社会',
    gradeRange: ['小3', '小4', '小5', '小6'],
    unitOrder: 1,
    publisherOrders: { 東京書籍: 1, 帝国書院: 1, 教育出版: 1 },
    term: '1学期',
    title: '日本の国土・都道府県・憲法・歴史',
    subtitle: '日本の地形・政治・時代の流れ',
    summary: {
      lead: '社会は「場所（地図）・出来事（いつ・だれが）・理由（なぜ）」をつなげて理解します。',
      points: [
        { title: '日本国憲法の三大原則', body: '① 国民主権（国の主役は国民） ② 基本的人権の尊重 ③ 平和主義（戦争をしない）。' },
        { title: '日本の主な時代順', body: '縄文 → 弥生 → 古墳 → 飛鳥 → 奈良 → 平安 → 鎌倉 → 室町 → 安土桃山 → 江戸 → 明治 → 大正 → 昭和 → 平成 → 令和。' },
      ],
      example: {
        question: '食料自給率や工業生産では、どんなグラフを読むとよい？',
        steps: ['① 割合を比べるときは「帯グラフ・円グラフ」。', '② 年ごとの変化を見るときは「折れ線グラフ」。'],
        answer: '帯グラフ・折れ線グラフを使い分ける',
      },
    },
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
    publisherOrders: { '東京書籍（NEW HORIZON）': 1, '開隆堂（SUNSHINE）': 1, '三省堂（NEW CROWN）': 1 },
    term: '1学期',
    title: 'あいさつ・好きなもの・曜日',
    subtitle: '声に出して覚える小学校英語',
    summary: {
      lead: '英語は「主語（だれが）＋ 動詞（どうする）」の語順が基本です！',
      points: [
        { title: '好きなものを伝える', body: 'I like 〜.（私は〜が好きです） ／ I play 〜.（私は〜をします）の型を使います。' },
        { title: '曜日のスペル', body: 'Sunday（日）, Monday（月）, Tuesday（火）, Wednesday（水）, Thursday（木）, Friday（金）, Saturday（土）※最初は大文字！' },
      ],
      example: {
        question: '「私は英語が好きです」を英語で言うと？',
        steps: ['①「私は」＝ I', '②「好きです」＝ like', '③「英語」＝ English → I like English.'],
        answer: 'I like English.',
      },
    },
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
    publisherOrders: { 東京書籍: 1, 啓林館: 1, 学校図書: 1, 教育出版: 1 },
    term: '1学期',
    title: '正負の数・文字式・方程式',
    subtitle: '符号ルールと移項・乗法公式の整理',
    summary: {
      lead: '中学数学の計算ミスを防ぐ最大のコツは「符号（＋/−）を先に決める」「移項したら符号を逆にする」ことです。',
      points: [
        { title: '乗法・除法の符号', body: 'マイナスが偶数個なら（＋）、奇数個なら（−）。例：(-3) × (-4) ＝ +12。' },
        { title: '移項と展開公式', body: 'ax + b = c → ax = c - b（符号反転）。(a+b)(a-b) = a² - b² は超頻出！' },
      ],
      example: {
        question: '方程式 5x - 7 = 2x + 8 を解こう。',
        steps: ['① 文字は左辺、数は右辺へ移項（符号を変える）。', '② 5x - 2x = 8 + 7 → 3x = 15', '③ 両辺を 3 で割って x = 5！'],
        answer: 'x = 5',
      },
    },
    questions: [
      { id: 'q1', question: '(-3) × (-4) + 2 = ？', answer: '14', hint: 'マイナス×マイナスはプラス！', explanation: '12 + 2 = 14 です。' },
      { id: 'q2', question: '方程式 3x - 5 = 10 の解 x = ？', answer: '5', acceptedAnswers: ['5', 'x=5'], hint: '-5 を右辺に移項すると +5 になるよ。', explanation: '3x = 15 より x = 5 です。' },
      { id: 'q3', question: '(x + 3)(x - 3) を展開すると x² - (　) になる。（　）の数字は？', answer: '9', hint: '和と差の積 (a+b)(a-b) = a² - b²。', explanation: 'x² - 3² = x² - 9 です。' },
    ],
  },
  {
    id: 'drill-j13-math-2',
    subject: '算数・数学',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 2,
    publisherOrders: { 東京書籍: 2, 啓林館: 2, 学校図書: 2, 教育出版: 2 },
    term: '2学期',
    title: '比例・一次関数・二次関数',
    subtitle: '傾き（変化の割合）と切片の読み取り',
    summary: {
      lead: '一次関数 y = ax + b では「a＝変化の割合（傾き）」「b＝切片（x=0のときのy）」を押さえればグラフと式が繋がります。',
      points: [
        { title: '変化の割合', body: '変化の割合 ＝ (yの増加量) ÷ (xの増加量)。一次関数では常に a と等しくなります。' },
        { title: '直線と交点', body: '2つの直線の交点の座標は、2つの式を「連立方程式」として解くと求まります。' },
      ],
      example: {
        question: '傾きが 2 で、点 (1, 5) を通る一次関数の式は？',
        steps: ['① y = 2x + b とおく。', '② (1, 5) を代入 → 5 = 2×1 + b → b = 3。', '③ 式は y = 2x + 3！'],
        answer: 'y = 2x + 3',
      },
    },
    questions: [
      { id: 'q1', question: '一次関数 y = 3x - 2 の「傾き」はいくつ？', answer: '3', hint: 'y = ax + b の a の部分だよ。', explanation: '傾き（変化の割合）は 3 です。' },
      { id: 'q2', question: '一次関数 y = -2x + 5 で、x = 3 のとき y = ？', answer: '-1', hint: 'x に 3 を代入しよう（-2×3 + 5）。', explanation: '-6 + 5 = -1 です。' },
      { id: 'q3', question: '反比例 y = 12/x で、x = 4 のとき y = ？', answer: '3', hint: '12 ÷ 4 を計算しよう。', explanation: '12 ÷ 4 = 3 です。' },
    ],
  },
  {
    id: 'drill-j13-english-1',
    subject: '英語',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 1,
    publisherOrders: { '東京書籍（NEW HORIZON）': 1, '開隆堂（SUNSHINE）': 1, '三省堂（NEW CROWN）': 1 },
    term: '1学期',
    title: '時制（過去・未来）と不定詞・受動態',
    subtitle: '定期テスト必出の動詞の形ルール',
    summary: {
      lead: '英文法は「いつの話か（現在・過去・未来）」と「誰がするか／されるか（受動態）」を見分けることが重要です。',
      points: [
        { title: '過去形・未来表現', body: 'yesterday / last week → 過去形（-ed や不規則動詞）。tomorrow → will ＋ 原形 / be going to ＋ 原形。' },
        { title: '受動態（〜される）', body: '「be動詞 ＋ 過去分詞 (by 〜)」の形で「〜によって…される」を表します。' },
      ],
      example: {
        question: '「この部屋は毎日掃除されます」を英語にすると？',
        steps: ['①「掃除される」→ 受動態 is cleaned。', '② This room is cleaned every day.'],
        answer: 'This room is cleaned every day.',
      },
    },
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
    publisherOrders: { 光村図書: 1, 東京書籍: 1, 教育出版: 1 },
    term: '1学期',
    title: '品詞分類・古文の基礎・故事成語',
    subtitle: '動詞の見分け方と古典仮名遣い',
    summary: {
      lead: '文法は「活用するか」「言い切りの最後の音（ウ段・イ・ダ）」で一発で見分けられます。古文は歴史的仮名遣いを現代仮名遣いに直して読みます。',
      points: [
        { title: '自立語の見分け方', body: '活用があり、言い切りが「ウ段」＝動詞 ／ 「い」＝形容詞 ／ 「だ・です」＝形容動詞。' },
        { title: '古文の頻出語', body: 'いと＝とても ／ をかし＝趣がある・おもしろい ／ あはれ＝しみじみと美しい。' },
      ],
      example: {
        question: '「美しい」「静かだ」「走る」の品詞をそれぞれ答えよう。',
        steps: ['①「美しい」→ 言い切り「い」→ 形容詞', '②「静かだ」→ 言い切り「だ」→ 形容動詞', '③「走る」→ 言い切りウ段「る」→ 動詞'],
        answer: '形容詞・形容動詞・動詞',
      },
    },
    questions: [
      { id: 'q1', question: '古文で「いと」は現代語でどういう意味？（ひらがな3文字で「とても」など）', answer: 'とても', acceptedAnswers: ['とても', 'たいへん'], hint: '「いとをかし」＝「とても趣がある」だよ。', explanation: '「いと」は「とても・たいへん」という意味です。' },
      { id: 'q2', question: '活用があり、単独で述語になれて、言い切りの形がウ段で終わる品詞は？', answer: '動詞', hint: '「走る・書く・読む」などの品詞だよ。', explanation: '「動詞」です。' },
      { id: 'q3', question: '「矛盾」とは前後のつじつまが（合う / 合わない）こと？', answer: '合わない', hint: 'どんな盾も突き通す矛と、どんな矛も防ぐ盾の話から来ているよ。', explanation: '前後のつじつまが「合わない」ことです。' },
    ],
  },
  {
    id: 'drill-j13-science-1',
    subject: '理科',
    gradeRange: ['中1', '中2', '中3'],
    unitOrder: 1,
    publisherOrders: { 東京書籍: 1, 啓林館: 1, 大日本図書: 1 },
    term: '2学期',
    title: 'オームの法則・電気分解・イオン',
    subtitle: '電圧・電流・抵抗と化学式',
    summary: {
      lead: '物理の計算は公式をそのまま暗記するより「V＝R×I（オームの法則）」1本から変形するのがミスゼロの近道です。',
      points: [
        { title: 'オームの法則', body: '電圧(V) ＝ 抵抗(Ω) × 電流(A)。直列回路は電流がどこも同じ、並列回路は電圧がどこも同じ！' },
        { title: '水の電気分解とイオン', body: '陽極(＋)＝酸素、陰極(−)＝水素（体積比 1:2）。酸性＝H⁺（水素イオン）、アルカリ性＝OH⁻（水酸化物イオン）。' },
      ],
      example: {
        question: '10Ωの抵抗に 0.5A の電流を流したときの電圧は？',
        steps: ['① V ＝ R × I に当てはめる。', '② 10 × 0.5 ＝ 5V！'],
        answer: '5V',
      },
    },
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
    publisherOrders: { 東京書籍: 1, 帝国書院: 1, 教育出版: 1 },
    term: '2学期',
    title: '歴史（幕府〜開国）・三権分立',
    subtitle: '鎌倉〜江戸の政治と公民の基礎',
    summary: {
      lead: '歴史は「なぜ起きたか（原因）→ 結果どう変わったか」、公民は「国会・内閣・裁判所の役割」を整理します。',
      points: [
        { title: '幕末の開国', body: '1853年ペリー来航 → 1854年「日米和親条約」（下田・函館を開港）→ 1858年「日米修好通商条約」（不平等条約）。' },
        { title: '三権分立', body: '立法＝国会（法律を作る・予算議決）／ 行政＝内閣（法律にもとづき政治を行う）／ 司法＝裁判所（法で裁く）。' },
      ],
      example: {
        question: '不平等条約と呼ばれた日米修好通商条約の2つの内容は？',
        steps: ['① 領事裁判権を認めたこと。', '② 日本に関税自主権がなかったこと。'],
        answer: '領事裁判権・関税自主権の欠如',
      },
    },
    questions: [
      { id: 'q1', question: '源頼朝が開いた幕府は「（　）幕府」？', answer: '鎌倉', acceptedAnswers: ['鎌倉', 'かまくら'], hint: '神奈川県の地名だよ。', explanation: '鎌倉幕府です。' },
      { id: 'q2', question: '日本の三権分立において、予算を議決し法律を作る「国権の最高機関」は？', answer: '国会', hint: '衆議院と参議院からなるよ。', explanation: '国会（立法権）です。' },
      { id: 'q3', question: '日本とアメリカが1854年に結んだ、下田・函館の開港を決めた条約は「日米（　）条約」？', answer: '和親', hint: 'ペリーが再来航して結んだよ。', explanation: '日米和親条約です。' },
    ],
  },
];
