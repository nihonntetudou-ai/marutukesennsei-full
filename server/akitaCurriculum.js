import { generateProblemsFromTemplates } from './problemGenerator.js';

// 秋田県公立高校入試・秋田県統一模試の過去問傾向をベースにした逆算カリキュラム問題バンク
// 小4〜小6（基礎・応用＋基礎英語）および 中1〜中3（秋田県模試・過去問レベル）

export const AKITA_EXAM_TENDENCIES = {
  国語: {
    summary: '冒頭の「聞くこと」検査、漢字・語句の基礎、長文の論理的読解、条件付き記述（結論＋理由）が合否を分けます。',
    elementaryBridge: '小学生のうちに主語・述語の対応、接続語、漢字の正確な読み書き、「なぜなら〜だから」の型を固めます。',
  },
  '算数・数学': {
    summary: '大問1の計算・小問集合での取りこぼしゼロが必須。後半の関数・図形証明では条件を図に整理する力が問われます。',
    elementaryBridge: '小学生のうちに小数・分数の四則計算、割合、速さ、図形の面積・角度の根拠を言葉で説明する力を養います。',
  },
  英語: {
    summary: '総語数1,000語規模の長文読解（スラッシュリーディングによる速読）と、「意見＋理由」の英作文が重視されます。',
    elementaryBridge: '小学生のうちは身近な英単語・あいさつ・アルファベット・基本表現（I like / Do you〜?）に親しみ英語耳と語彙の土台を作ります。',
  },
  理科: {
    summary: '物理・化学・生物・地学から均等に出題。実験・観察の結果から「なぜそうなるか」を記述させる問題が頻出です。',
    elementaryBridge: '小学生の実験（てこ・水溶液・植物・天気・星）で「予想→結果→理由」をセットで覚える習慣をつけます。',
  },
  社会: {
    summary: '地理・歴史・公民がバランスよく出題。統計グラフや資料から特徴を読み取り、背景と結びつける記述力がカギです。',
    elementaryBridge: '小学生のうちに都道府県・日本の産業・日本の歴史の流れ・憲法の基本を資料とセットで理解します。',
  },
};

export const PROBLEM_BANK = [
  // ================= 小4 =================
  {
    id: 'e4-kokugo-1',
    subject: '国語',
    grade: '小4',
    difficulty: '基礎',
    unit: '漢字と主語・述語',
    akitaTag: '秋田県入試・漢字基礎＆文構造の土台',
    question: '次の文の（　）にあてはまる漢字を書き、また「主語」と「述語」をそれぞれ答えなさい。\n「あたたかい（はる）の風が、やさしくふく。」',
    hint: '「なにが」「どうする」に注目しよう。',
    answer: '漢字：春 ／ 主語：風が（あたたかい春の風が） ／ 述語：ふく',
    explanation: '秋田県入試の記述問題では、主語と述語がねじれない正確な文を書く力が求められます。',
    estimatedMinutes: 5,
  },
  {
    id: 'e4-kokugo-2',
    subject: '国語',
    grade: '小4',
    difficulty: '応用',
    unit: '理由を説明する文',
    akitaTag: '秋田県入試・論理的記述（結論＋理由）の型',
    question: 'あなたが好きな季節を1つ選び、「わたしが一番好きな季節は〜です。なぜなら、〜だからです。」の形で40字程度で書きなさい。',
    hint: '最初に結論、次に「なぜなら」で理由をつなげよう。',
    answer: '（例）わたしが一番好きな季節は秋です。なぜなら、すずしくて読書や運動がしやすいからです。',
    explanation: '「結論＋理由」の型は、秋田県公立高校入試の国語記述・英作文の両方でそのまま使える最強の型です。',
    estimatedMinutes: 8,
  },
  {
    id: 'e4-math-1',
    subject: '算数・数学',
    grade: '小4',
    difficulty: '基礎',
    unit: '大きな数とわり算の筆算',
    akitaTag: '秋田県入試・大問1 計算小問の土台',
    question: '次の計算をしなさい。\n(1) 432 ÷ 18\n(2) 2.4 + 1.85',
    hint: '小数のたし算は「小数点の位置」をたてにそろえよう。',
    answer: '(1) 24　(2) 4.25',
    explanation: '小数の位そろえと2けたのわり算は中学の計算問題の基礎になります。途中式もていねいに書こう。',
    estimatedMinutes: 6,
  },
  {
    id: 'e4-math-2',
    subject: '算数・数学',
    grade: '小4',
    difficulty: '応用',
    unit: '面積のくふう',
    akitaTag: '秋田県入試・図形分割思考の土台',
    question: 'たて6cm、横10cmの長方形から、たて2cm、横4cmの小さな長方形をすみから1つ切り取りました。残りの面積は何cm²ですか。',
    hint: '大きな長方形の面積から、切り取った面積をひこう。',
    answer: '52 cm²（式：6×10 − 2×4 = 60 − 8 = 52）',
    explanation: '図形を「全体−部分」で見る考え方は、高校入試の複雑な図形問題でもよく使います。',
    estimatedMinutes: 8,
  },
  {
    id: 'e4-eng-1',
    subject: '英語',
    grade: '小4',
    difficulty: '基礎',
    unit: 'あいさつとアルファベット',
    akitaTag: '小学基礎英語・英語の音と文字に慣れる',
    question: '次の日本語にあう英語を書き（または声に出して読み）なさい。\n(1) おはようございます：Good (　　　　).\n(2) りんご：a (　　　) p l e',
    hint: 'morning と apple のスペルを確認しよう。',
    answer: '(1) morning　(2) p',
    explanation: '小学生のうちは、身近な単語を声に出しながらスペルと音を結びつけることが大切です。',
    estimatedMinutes: 5,
  },
  {
    id: 'e4-sci-1',
    subject: '理科',
    grade: '小4',
    difficulty: '基礎',
    unit: '空気と水の性質',
    akitaTag: '秋田県入試・実験結果と理由の説明',
    question: '閉じ込めた空気をおすと体積は小さくなりますが、閉じ込めた水をおすと体積はどうなりますか。また、その性質を利用したおもちゃの例を1つ書きなさい。',
    hint: '空気でっぽうや水でっぽうを思い出してみよう。',
    answer: '体積はほとんど変わらない（縮まない）。例：水でっぽう',
    explanation: '実験の結果から「なぜそうなるか・どう利用されるか」をセットで覚えるのが秋田県入試理科のコツです。',
    estimatedMinutes: 6,
  },
  {
    id: 'e4-soc-1',
    subject: '社会',
    grade: '小4',
    difficulty: '基礎',
    unit: '都道府県と秋田県の位置',
    akitaTag: '秋田県入試・地理資料の土台',
    question: '秋田県がある地方の名前と、秋田県の西側に面している海の名前をそれぞれ答えなさい。',
    hint: '日本海側と太平洋側のどちらかな？',
    answer: '地方：東北地方 ／ 海：日本海',
    explanation: '地域の位置や海・山脈の名前は、気候や農業の特色（資料読み取り問題）につながります。',
    estimatedMinutes: 5,
  },

  // ================= 小5 =================
  {
    id: 'e5-kokugo-1',
    subject: '国語',
    grade: '小5',
    difficulty: '基礎',
    unit: '同音異義語と敬語',
    akitaTag: '秋田県入試・語句知識の基礎',
    question: '次の（　）のカタカナを正しい漢字になおしなさい。\n(1) テストの（セイセキ）が上がる。\n(2) 友だちの（イケン）を聞く。',
    hint: '(1)は「成」と「積」ではないよ、「糸へん」に注意！',
    answer: '(1) 成績　(2) 意見',
    explanation: '「成績」の「績」はミスしやすい漢字です。止め・はねもていねいに書きましょう。',
    estimatedMinutes: 5,
  },
  {
    id: 'e5-kokugo-2',
    subject: '国語',
    grade: '小5',
    difficulty: '応用',
    unit: '要旨のまとめ',
    akitaTag: '秋田県入試・長文要約力の土台',
    question: '「毎日10分でも本を読むことで、知らない言葉が増え、人の気持ちを考える力も育つ。だから読書は毎日の習慣にすることが大切だ。」\nこの文章で筆者が一番伝えたいこと（要旨）を25字以内で書きなさい。',
    hint: '「だから〜」の後ろに注目しよう。',
    answer: '読書を毎日の習慣にすることが大切だ。',
    explanation: '接続語「だから」「つまり」の後ろに筆者の主張が来やすいのは高校入試の長文でも同じです。',
    estimatedMinutes: 7,
  },
  {
    id: 'e5-math-1',
    subject: '算数・数学',
    grade: '小5',
    difficulty: '基礎',
    unit: '小数のかけ算・わり算',
    akitaTag: '秋田県入試・計算の正確性',
    question: '次の計算をしなさい。\n(1) 3.6 × 2.5\n(2) 7.2 ÷ 0.8',
    hint: '(2)はわる数とわられる数をどちらも10倍して考えよう。',
    answer: '(1) 9　(2) 9',
    explanation: '小数点の移動ミスは中学生になっても減点の原因になります。必ず見直しをしよう。',
    estimatedMinutes: 6,
  },
  {
    id: 'e5-math-2',
    subject: '算数・数学',
    grade: '小5',
    difficulty: '応用',
    unit: '割合（百分率）',
    akitaTag: '秋田県模試・資料と割合の応用基礎',
    question: '定価1,500円のノートが、20％引きで売られています。代金はいくらですか。',
    hint: '20％引きということは、定価の「80％（0.8倍）」の値段だね。',
    answer: '1,200円（式：1500 × (1 − 0.2) = 1200）',
    explanation: '割合は高校入試の連立方程式・資料の活用でも毎年のように出題される超重要単元です。',
    estimatedMinutes: 8,
  },
  {
    id: 'e5-eng-1',
    subject: '英語',
    grade: '小5',
    difficulty: '基礎',
    unit: 'できること・好きなこと（I can / I like）',
    akitaTag: '小学基礎英語・基本文型の定着',
    question: '次の英語を日本語にしなさい。\n(1) I can play soccer.\n(2) Do you like music?',
    hint: 'can は「〜できる」、Do you like 〜? は「〜が好きですか？」。',
    answer: '(1) わたしはサッカーをすることができます。　(2) あなたは音楽が好きですか。',
    explanation: '主語＋動詞の語順を頭から理解するクセをつけると、中学の長文速読がとても楽になります。',
    estimatedMinutes: 6,
  },
  {
    id: 'e5-sci-1',
    subject: '理科',
    grade: '小5',
    difficulty: '標準',
    unit: 'もののとけ方・ふりこ',
    akitaTag: '秋田県入試・実験条件の比較（対照実験）',
    question: 'ふりこが1往復する時間を短くするには、「おもりの重さ」「ふりこの長さ」「ふれはば」のうち、どれをどう変えればよいですか。',
    hint: '1往復する時間に関係があるのは1つだけだよ！',
    answer: 'ふりこの長さを短くする。（おもりの重さやふれはばを変えても時間は変わらない）',
    explanation: '「1つの条件だけを変えて比べる（対照実験）」考え方は、秋田県入試理科で必須です。',
    estimatedMinutes: 6,
  },
  {
    id: 'e5-soc-1',
    subject: '社会',
    grade: '小5',
    difficulty: '標準',
    unit: '日本の米づくりと秋田県',
    akitaTag: '秋田県入試・農業統計の読み取り',
    question: '秋田県や新潟県など東北・北陸地方で米づくりがさかんな理由を、「気候」と「地形（水）」の言葉を使って簡単に説明しなさい。',
    hint: '冬の雪どけ水や夏の気温・日照時間を考えよう。',
    answer: '冬の雪どけ水など豊かな水があり、広い平野と夏の日照時間にめぐまれているから。',
    explanation: '「なぜその地域でその産業がさかんなのか」を理由づけできると入試の記述問題に強くなります。',
    estimatedMinutes: 8,
  },

  // ================= 小6 =================
  {
    id: 'e6-kokugo-1',
    subject: '国語',
    grade: '小6',
    difficulty: '標準',
    unit: '熟語の構成と漢字',
    akitaTag: '秋田県入試・語彙問題',
    question: '次の熟語と同じ組み立て方（反対の意味の組み合わせ）のものを1つ選びなさい。\n【例：高低】\nア 登山　　イ 大小　　ウ 森林　　エ 読書',
    hint: '「高」と「低」は反対の意味だね。',
    answer: 'イ（大小）',
    explanation: 'ア「山に登る」、ウ「似た意味」、エ「書を読む」。熟語の構成は中学国語でもよく出ます。',
    estimatedMinutes: 5,
  },
  {
    id: 'e6-math-1',
    subject: '算数・数学',
    grade: '小6',
    difficulty: '基礎',
    unit: '分数のかけ算・わり算',
    akitaTag: '秋田県入試・大問1の計算基盤',
    question: '次の計算をしなさい。\n(1) 3/4 × 8/9\n(2) 5/6 ÷ 2/3',
    hint: 'わり算は「わる数の逆数（上下をひっくり返した数）」をかけるよ。',
    answer: '(1) 2/3　(2) 5/4（または 1と1/4）',
    explanation: '約分を先にしてからかけるとミスが減ります。中学の「文字式の計算」に直結します。',
    estimatedMinutes: 7,
  },
  {
    id: 'e6-math-2',
    subject: '算数・数学',
    grade: '小6',
    difficulty: '応用',
    unit: '比例と反比例・速さ',
    akitaTag: '秋田県入試・関数問題の土台',
    question: '分速80mで歩くと15分かかる道のりを、自転車で分速200mで進むと何分かかりますか。',
    hint: 'まず全体の道のり（速さ×時間）を求めよう。',
    answer: '6分（式：80 × 15 = 1200m、1200 ÷ 200 = 6分）',
    explanation: '「道のり＝速さ×時間」と反比例の関係は、中1・中2の関数・連立方程式でそのまま出題されます。',
    estimatedMinutes: 8,
  },
  {
    id: 'e6-eng-1',
    subject: '英語',
    grade: '小6',
    difficulty: '標準',
    unit: '日常の会話と過去・未来の基礎',
    akitaTag: '小学基礎英語・中学英語への架け橋',
    question: '次の英語を日本語にし、自分の答えを英語1文で書きなさい。\n"What subject do you like?"',
    hint: 'subject は「教科」という意味だよ。',
    answer: '訳：あなたはどの教科が好きですか。 ／ 例：I like math.（英語・国語などでも可）',
    explanation: '疑問詞（What / Where / When）を使った質問に自分の言葉で答える練習は入試の英作文の基礎です。',
    estimatedMinutes: 7,
  },
  {
    id: 'e6-sci-1',
    subject: '理科',
    grade: '小6',
    difficulty: '応用',
    unit: '水溶液の性質',
    akitaTag: '秋田県入試・実験考察記述の土台',
    question: '食塩水・うすい塩酸・アンモニア水の3つの水溶液を区別するために、リトマス紙を使うとそれぞれ何色になりますか。また、鉄を溶かすのはどれですか。',
    hint: '酸性・中性・アルカリ性を思い出そう。',
    answer: '食塩水（中性）：変化なし ／ うすい塩酸（酸性）：青→赤 ／ アンモニア水（アルカリ性）：赤→青 ／ 鉄を溶かす：うすい塩酸',
    explanation: '中1〜中3の「酸・アルカリとイオン」にそのままつながる最重要単元です。',
    estimatedMinutes: 8,
  },
  {
    id: 'e6-soc-1',
    subject: '社会',
    grade: '小6',
    difficulty: '標準',
    unit: '日本国憲法と歴史の流れ',
    akitaTag: '秋田県入試・公民＆歴史の土台',
    question: '日本国憲法の3つの基本原則をすべて書きなさい。',
    hint: '「国民〜」「基本的人権の〜」「〜主義」の3つだよ。',
    answer: '国民主権、基本的人権の尊重、平和主義',
    explanation: '漢字で正確に書けるようにしておくと、中学の公民・高校入試で確実に得点源になります。',
    estimatedMinutes: 6,
  },

  // ================= 中1 =================
  {
    id: 'j1-kokugo-1',
    subject: '国語',
    grade: '中1',
    difficulty: '標準',
    unit: '文節と品詞・漢字',
    akitaTag: '秋田県模試・文法＆漢字小問',
    question: '次の文を文節に区切り、自立語と付属語に注意して「ね」で区切れる数を答えなさい。\n「きょうは図書館で本を借ります。」',
    hint: '「きょうは（ね）／図書館で（ね）／…」と区切ってみよう。',
    answer: '5文節（きょうは／図書館で／本を／借り／ます → 「借ります」は1文節なので4文節：きょうは／図書館で／本を／借ります）',
    explanation: '注意！「借ります」は動詞＋助動詞で1文節です。合計4文節になります。',
    estimatedMinutes: 6,
  },
  {
    id: 'j1-math-1',
    subject: '算数・数学',
    grade: '中1',
    difficulty: '基礎',
    unit: '正負の数と文字式・一次方程式',
    akitaTag: '秋田県入試・大問1 必答計算',
    question: '次の方程式を解きなさい。\n(1) 5x − 7 = 2x + 8\n(2) (−3)² − 4 × (−2)',
    hint: '(2)の (−3)² は (−3)×(−3) だよ。符号に注意！',
    answer: '(1) x = 5　(2) 17（9 + 8）',
    explanation: '秋田県高校入試の大問1では計算の符号ミスを防ぐだけで15〜20点が安定します。',
    estimatedMinutes: 8,
  },
  {
    id: 'j1-math-2',
    subject: '算数・数学',
    grade: '中1',
    difficulty: '応用',
    unit: '比例・反比例のグラフ',
    akitaTag: '秋田県模試・関数の基本問題',
    question: 'y は x に反比例し、x = 3 のとき y = −4 です。x = −6 のときの y の値を求めなさい。',
    hint: '反比例は y = a/x（つまり xy = a が一定）だね。',
    answer: 'y = 2（a = 3 × (−4) = −12 より、y = −12 / (−6) = 2）',
    explanation: '座標や表から比例定数 a をすばやく求める練習は、中2の一次関数・中3の二次関数につながります。',
    estimatedMinutes: 8,
  },
  {
    id: 'j1-eng-1',
    subject: '英語',
    grade: '中1',
    difficulty: '標準',
    unit: '三人称単数現在と過去形',
    akitaTag: '秋田県入試・英作文＆文法基礎',
    question: '次の日本文を英語にしなさい。\n(1) ケンは毎日テニスをします。\n(2) わたしは昨日、秋田へ行きませんでした。',
    hint: '(1)主語が Ken なので動詞に s がつくよ。(2)過去形の否定は didn\'t + 原形！',
    answer: '(1) Ken plays tennis every day.\n(2) I did not (didn\'t) go to Akita yesterday.',
    explanation: '三単現の s と過去形の動詞変化は、英作文での減点を防ぐ最重要ポイントです。',
    estimatedMinutes: 8,
  },
  {
    id: 'j1-sci-1',
    subject: '理科',
    grade: '中1',
    difficulty: '標準',
    unit: '光の反射と凸レンズ',
    akitaTag: '秋田県入試・作図＆実験考察',
    question: '凸レンズの焦点距離の2倍の位置にろうそくを置いたとき、スクリーンにうつる実像の大きさは、もとのろうそくと比べてどうなりますか。',
    hint: '2倍の位置に置くと、像も同じ2倍の位置にできるよ。',
    answer: 'もとのろうそくと同じ大きさ（上下左右が逆さまの実像）。',
    explanation: '焦点距離の2倍より近いと大きく、遠いと小さくなります。図を描いて覚えるのが秋田県入試対策に有効です。',
    estimatedMinutes: 7,
  },
  {
    id: 'j1-soc-1',
    subject: '社会',
    grade: '中1',
    difficulty: '標準',
    unit: '世界の気候と日本の歴史（古代）',
    akitaTag: '秋田県入試・雨温図の読み取り',
    question: '赤道付近の熱帯雨林気候の特徴を、「気温」と「降水量」の面から説明しなさい。',
    hint: '雨温図を思い浮かべてみよう。',
    answer: '1年を通して気温が高く（年較差が小さく）、降水量も多い。',
    explanation: '秋田県入試では雨温図を見て気候帯を判別する問題が頻出です。',
    estimatedMinutes: 7,
  },

  // ================= 中2 =================
  {
    id: 'j2-kokugo-1',
    subject: '国語',
    grade: '中2',
    difficulty: '標準',
    unit: '古典（竹取物語・枕草子）と敬語',
    akitaTag: '秋田県入試・古文＆言葉のきまり',
    question: '「春はあけぼの。やうやう白くなりゆく山際、少しあかりて、紫だちたる雲の細くたなびきたる。」\n(1) 作品名と作者を答えなさい。\n(2) 「やうやう」の意味を答えなさい。',
    hint: '清少納言の随筆だよ。「やうやう」＝だんだん〜。',
    answer: '(1) 枕草子 ／ 清少納言　(2) だんだん、しだいに',
    explanation: '古文の現代仮名遣いと基本古語は秋田県入試で確実に問われます。音読してリズムで覚えよう。',
    estimatedMinutes: 8,
  },
  {
    id: 'j2-math-1',
    subject: '算数・数学',
    grade: '中2',
    difficulty: '標準',
    unit: '連立方程式と一次関数',
    akitaTag: '秋田県模試・連立方程式＆一次関数',
    question: '2点 (1, 3) と (3, 7) を通る一次関数の式を求めなさい。',
    hint: '傾き a = (yの増加量) / (xの増加量) から求めよう。',
    answer: 'y = 2x + 1（傾き a = (7−3)/(3−1) = 2、3 = 2(1)+b より b = 1）',
    explanation: '一次関数の式を素早く求める力は、大問4・5のグラフ融合問題で必須です。',
    estimatedMinutes: 8,
  },
  {
    id: 'j2-math-2',
    subject: '算数・数学',
    grade: '中2',
    difficulty: '応用',
    unit: '三角形の合同の証明',
    akitaTag: '秋田県入試・証明記述問題',
    question: '三角形の合同条件を3つすべて書きなさい。',
    hint: '「3組の辺」「2組の辺とその間の角」「1組の辺と〜」',
    answer: '①3組の辺がそれぞれ等しい\n②2組の辺とその間の角がそれぞれ等しい\n③1組の辺とその両端の角がそれぞれ等しい',
    explanation: '「それぞれ」を書き忘れると減点されます！一言一句正確に書けるように練習しよう。',
    estimatedMinutes: 8,
  },
  {
    id: 'j2-eng-1',
    subject: '英語',
    grade: '中2',
    difficulty: '標準',
    unit: '不定詞・動名詞と比較',
    akitaTag: '秋田県入試・長文読解＆英作文',
    question: '次の日本文を英語にしなさい。\n「わたしは将来、英語の先生になるために一生懸命勉強しています。」',
    hint: '「〜するために」は to + 動詞の原形（不定詞の副詞的用法）を使うよ。',
    answer: 'I study hard to become (be) an English teacher in the future.',
    explanation: '秋田県入試の自由英作文で「将来の夢や理由」を書くときに非常に役立つ表現です。',
    estimatedMinutes: 9,
  },
  {
    id: 'j2-sci-1',
    subject: '理科',
    grade: '中2',
    difficulty: '応用',
    unit: '化学変化と質量保存・オームの法則',
    akitaTag: '秋田県入試・計算＆グラフ問題',
    question: '6Ωの抵抗に 1.5A の電流を流したとき、この抵抗にかかる電圧は何Vですか。また、このときの消費電力は何Wですか。',
    hint: '電圧 V = R × I、電力 W = V × I だよ。',
    answer: '電圧：9V（6 × 1.5） ／ 消費電力：13.5W（9 × 1.5）',
    explanation: '電気回路の計算問題は秋田県入試の理科で定番です。単位（V, A, Ω, W）もセットで確認しよう。',
    estimatedMinutes: 8,
  },
  {
    id: 'j2-soc-1',
    subject: '社会',
    grade: '中2',
    difficulty: '標準',
    unit: '江戸時代の鎖国と開国・日本の気候',
    akitaTag: '秋田県入試・歴史記述問題',
    question: '江戸幕府が「参勤交代」の制度を定めた主な目的を、大名と幕府の関係に注目して簡単に説明しなさい。',
    hint: '大名のお金を使わせて力を弱めるためだね。',
    answer: '大名に江戸と領地を往復させ多額の費用を使わせることで、大名の経済力を弱め幕府への反乱を防ぐため。',
    explanation: '「何のために行ったか（目的・背景）」を1文で説明できると歴史の記述問題で満点が取れます。',
    estimatedMinutes: 8,
  },

  // ================= 中3（秋田県高校入試・模試本番レベル） =================
  {
    id: 'j3-kokugo-1',
    subject: '国語',
    grade: '中3',
    difficulty: '応用',
    unit: '説明文の論理記述（秋田県入試型）',
    akitaTag: '秋田県高校入試・記述表現の型',
    question: '【秋田県入試想定】「AIが進化しても、人間には『問いを立てる力』と『他者に共感して伝える力』が不可欠だ。」という主張に対し、あなたが学校生活で身につけたい力を40〜50字で述べなさい。',
    hint: '「主張（結論）＋具体的な理由や行動」の形でまとめよう。',
    answer: '（例）わたしは他者に共感して伝える力を身につけたい。相手の立場を考えて対話することで協力できるからだ。',
    explanation: '秋田県入試の国語では、資料や文章を踏まえた自分の意見記述が必ず出題されます。字数制限（±10％以内など）を意識しましょう。',
    estimatedMinutes: 10,
  },
  {
    id: 'j3-math-1',
    subject: '算数・数学',
    grade: '中3',
    difficulty: '標準',
    unit: '二次方程式と因数分解',
    akitaTag: '秋田県高校入試・大問1〜2 小問集合',
    question: '次の方程式を解きなさい。\n(1) x² − 5x − 24 = 0\n(2) 2x² − 6x + 1 = 0（解の公式を使いなさい）',
    hint: '(1)かけて−24、たして−5になる2数は？ (2) x = (−b ± √(b²−4ac)) / 2a',
    answer: '(1) x = 8, −3　(2) x = (3 ± √7) / 2',
    explanation: '約分し忘れに注意！ (6 ± √28)/4 = (6 ± 2√7)/4 = (3 ± √7)/2 です。',
    estimatedMinutes: 10,
  },
  {
    id: 'j3-math-2',
    subject: '算数・数学',
    grade: '中3',
    difficulty: '応用',
    unit: '二次関数と図形・三平方の定理',
    akitaTag: '秋田県高校入試・大問4〜5 応用',
    question: '関数 y = 1/2 x² について、x の値が 2 から 6 まで増加するときの変化の割合を求めなさい。',
    hint: '変化の割合 = a(p + q) の公式でも確認できるよ！',
    answer: '4（計算：1/2 × (2 + 6) = 4）',
    explanation: '変化の割合は秋田県模試・入試の小問や関数大問1問目で非常に高確率で出題されます。',
    estimatedMinutes: 8,
  },
  {
    id: 'j3-eng-1',
    subject: '英語',
    grade: '中3',
    difficulty: '応用',
    unit: '関係代名詞と自由英作文',
    akitaTag: '秋田県高校入試・英作文（意見＋理由）',
    question: '【秋田県入試想定】「中学生は毎日ニュースを見るべきか」について、あなたの意見（I think 〜 / I don\'t think 〜）とその理由を、英語2〜3文（15〜25語程度）で書きなさい。',
    hint: 'Because we can learn many things about the world. などのシンプルな理由でOK！',
    answer: '（例）I think junior high school students should watch the news every day. Because we can learn many important things about our society.',
    explanation: '難しい単語を使おうとしてスペルミスをするより、確実に書ける中学1〜2年の文法で正確に書くのが高得点のコツです。',
    estimatedMinutes: 10,
  },
  {
    id: 'j3-sci-1',
    subject: '理科',
    grade: '中3',
    difficulty: '応用',
    unit: 'イオンと中和・運動とエネルギー',
    akitaTag: '秋田県高校入試・中和実験の考察',
    question: 'うすい塩酸にうすい水酸化ナトリウム水溶液を少しずつ加えていくとき、ちょうど中性になった瞬間の水溶液を熱して水を蒸発させると、何という白い固体が残りますか。化学式でも答えなさい。',
    hint: 'HCl + NaOH → ？ + H₂O',
    answer: '塩化ナトリウム（化学式：NaCl）',
    explanation: '中和反応のイオンの動き（H⁺ と OH⁻ が結びついて水になる）と合わせて説明できるようにしておこう。',
    estimatedMinutes: 8,
  },
  {
    id: 'j3-soc-1',
    subject: '社会',
    grade: '中3',
    difficulty: '応用',
    unit: '公民（需要と供給・三権分立）',
    akitaTag: '秋田県高校入試・公民資料問題',
    question: '市場経済において、ある商品の「需要」が増え、「供給」が減ったとき、その商品の価格（均衡価格）はどのように変化しますか。理由とともに説明しなさい。',
    hint: '買いたい人が多くて、品物が少ないときの値段の動きを考えよう。',
    answer: '価格は上がる。買いたい人（需要）に対して商品（供給）が少ないため、高い値段でも買う人が現れるから。',
    explanation: '需要曲線・供給曲線のグラフ問題とセットで秋田県入試・模試によく出題されます。',
    estimatedMinutes: 9,
  },
];

export function buildWeeklyProblems({
  grade,
  difficulty,
  subjects,
  dailyProblemCount,
  includeElementaryEnglish,
  subjectBalance = 'even',
  mathStyle = 'balanced',
  schoolNotes = [],
  wrongBank = [],
}) {
  const activeSubjects = subjects.filter((s) => {
    if (s === '英語' && ['小4', '小5', '小6'].includes(grade) && !includeElementaryEnglish) {
      return false;
    }
    return true;
  });

  // 対象学年の問題を優先しつつ、足りなければ隣接学年・難易度から補充
  const gradeOrder = ['小4', '小5', '小6', '中1', '中2', '中3'];
  const currentIdx = gradeOrder.indexOf(grade);

  const candidatePool = PROBLEM_BANK.filter((p) => activeSubjects.includes(p.subject)).sort((a, b) => {
    const distA = Math.abs(gradeOrder.indexOf(a.grade) - currentIdx);
    const distB = Math.abs(gradeOrder.indexOf(b.grade) - currentIdx);
    if (distA !== distB) return distA - distB;
    const diffMatchA = a.difficulty === difficulty ? 0 : 1;
    const diffMatchB = b.difficulty === difficulty ? 0 : 1;
    return diffMatchA - diffMatchB;
  });

  // 学校ノートに基づくカスタム問題を先頭に生成
  const noteProblems = schoolNotes.slice(0, 3).map((note, idx) => ({
    id: `note-prob-${note.id}-${idx}`,
    subject: note.subject,
    grade,
    difficulty,
    unit: `【学校の授業連動】${note.title}`,
    akitaTag: '学校のノート/プリント連動・秋田県入試基礎接続',
    question: `学校で学習中の「${note.title}」（${note.extractedTopics.join('・') || note.subject}）の確認問題です。\nノートのポイント（${note.memo || note.aiSummary}）を思い出しながら、大事な用語や解き方の手順を自分の言葉でまとめ、例題を1つ解いてみましょう。`,
    hint: `学校で撮ったノート「${note.title}」を見直してみよう。`,
    answer: `ノート記録と一致した解き方・ポイントが書けていればOK（先生・保護者確認用）`,
    explanation: `学校の授業で習ったその日のうちに確認することで記憶の定着率が大きく上がります。`,
    estimatedMinutes: 8,
    sourceNoteId: note.id,
  }));

  // 未解決の間違え問題から類題リトライを追加
  const retryProblems = wrongBank
    .filter((w) => !w.resolved)
    .slice(0, 3)
    .map((w, idx) => ({
      ...w.problem,
      id: `retry-${w.id}-${idx}`,
      unit: `【前回まちがい再挑戦】${w.problem.unit}`,
    }));

  const clampedDaily = Math.min(Math.max(Number(dailyProblemCount) || 5, 1), 1000);
  const totalNeeded = Math.min(clampedDaily * 7, 1000);
  const generatedPool = generateProblemsFromTemplates({
    grade,
    difficulty,
    subjects: activeSubjects,
    count: totalNeeded,
    subjectBalance,
    mathStyle,
  });

  const combinedPool = [...noteProblems, ...retryProblems, ...generatedPool, ...candidatePool];
  const days = [];
  const today = new Date();
  const weekId = `week-${today.toISOString().slice(0, 10)}`;

  let pointer = 0;
  for (let d = 1; d <= 7; d++) {
    const date = new Date(today);
    date.setDate(today.getDate() + (d - 1));
    const dateStr = date.toISOString().slice(0, 10);

    const dayProblems = [];
    const targetForDay = Math.min(clampedDaily, 1000);
    for (let i = 0; i < targetForDay; i++) {
      if (combinedPool.length === 0) break;
      const base = combinedPool[pointer % combinedPool.length];
      dayProblems.push({
        ...base,
        id: `${weekId}-d${d}-q${i + 1}-${base.id}`,
      });
      pointer++;
    }

    days.push({
      id: `${weekId}-day-${d}`,
      weekId,
      dayIndex: d,
      dateStr,
      title: `Day ${d}（${dateStr}）${grade} ${difficulty}プリント`,
      grade,
      difficulty,
      problems: dayProblems,
      status: '未印刷',
    });
  }

  return days;
}
