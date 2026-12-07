import SwiftUI

// MARK: - 小学1〜6年生 5教科カリキュラム マスタデータ（現行学習指導要領・主要教科書準拠）

enum TextbookDiagramKind: String, Codable, CaseIterable {
    case sakuranboCalc     // さくらんぼ計算（10のまとまり）
    case clockFace         // とけい（何時何分・角度）
    case triangleAngles    // 三角形・平行線・外角
    case fractionBar       // 分数の大きさ・通分
    case solidBox          // 直方体・立方体・箱の形
    case leverBalance      // てこのつり合い（支点・力点・作用点）
    case electromagnet     // 電磁石と回路
    case moonPhases        // 月の満ち欠けと太陽
    case plantStructure    // 植物のつくり・花から実へ
    case mapSymbols        // 地図記号
    case japanRegions      // 日本の地形と海流
    case englishWeather    // 英語の天気・時刻
}

struct ElementaryCurriculumUnit: Identifiable, Hashable {
    let id: String
    let grade: GradeLevel
    let subject: Subject
    let unitName: String
    let keywords: [String]
    let representativeTexts: [String]
    let diagramKind: TextbookDiagramKind?
    let summaryPoints: [String]
}

enum CurriculumMasterCatalog {
    static func units(for grade: GradeLevel, subject: Subject) -> [ElementaryCurriculumUnit] {
        let exact = allUnits.filter { $0.grade == grade && $0.subject == subject }
        if !exact.isEmpty { return exact }
        return fallbackMiddleSchoolUnits(grade: grade, subject: subject)
    }

    static func gradeScopeRule(for grade: GradeLevel) -> String {
        switch grade {
        case .e1: return "小学1年生（既習漢字80字のみ・ひらがな中心、くり上がり/くり下がりのある20までの加減と100までの数、時計、形あそび。かけ算・わり算・小数・分数は使用禁止）"
        case .e2: return "小学2年生（既習漢字240字まで、2〜3桁の筆算、九九1〜9の段、長さcm/mm/m・かさL/dL/mL、1/2・1/3等の簡単な分数。わり算・小数は使用禁止）"
        case .e3: return "小学3年生（既習漢字440字まで、わり算・あまりのあるわり算、2〜3桁×1〜2桁筆算、1/10の位の小数、同分母分数、円と球、重さg/kg/t。小数×小数・異分母分数は使用禁止）"
        case .e4: return "小学4年生（既習漢字642字まで、がい数・四則混合・かっこ、小数×÷整数、真分数・仮分数・帯分数、角の大きさ°、垂直平行と四角形、面積。小数×小数・割合・英語過去形は使用禁止）"
        case .e5: return "小学5年生（既習漢字835字まで、小数×÷小数、倍数・約数、約分・通分・異分母分数、多角形の角、円周3.14、体積、速さ・割合％・歩合。分数×÷分数・英語過去形は使用禁止）"
        case .e6: return "小学6年生（小学校既習漢字1,026字、文字と式x/y、分数×÷分数、比、対称・拡大縮図、円の面積、比例・反比例、場合の数、歴史全時代、英語過去形まで）"
        case .j1: return "中学1年生（正負の数、文字式、一次方程式、比例反比例、平面・空間図形、基本英文法）"
        case .j2: return "中学2年生（式の計算、連立方程式、一次関数、合同と証明、確率、不定詞・動名詞・比較）"
        case .j3: return "中学3年生（展開・因数分解、平方根、二次方程式、y=ax²、相似・三平方の定理、関係代名詞・受動態）"
        }
    }

    static func buildCurriculumPrompt(grade: GradeLevel, subject: Subject, unit: ElementaryCurriculumUnit?) -> String {
        let unitText = unit.map { "選択単元:「\($0.unitName)」(重要キーワード: \($0.keywords.joined(separator: "・")))" } ?? "単元: \(grade.rawValue) \(subject.rawValue) 総合"
        return """
        【現行学習指導要領・厳守ルール】
        1. 対象学年と既習範囲: \(gradeScopeRule(for: grade))
        2. \(unitText)
        3. 指定学年より上の漢字・計算・公式・文法は絶対に使わないでください。
        4. 教科書会社による作品名差に依存しない汎用的な読解・知識・計算問題にし、小学生にも分かりやすい漢字・言葉遣いで出力してください。
        """
    }

    // 小学1〜6年生 5教科 基準カリキュラム一覧
    static let allUnits: [ElementaryCurriculumUnit] = [
        // MARK: 1年生 国語（漢字80字）
        ElementaryCurriculumUnit(id: "e1-jp-1", grade: .e1, subject: .japanese, unitName: "ひらがな・カタカナ・とくべつなおん", keywords: ["ひらがな", "カタカナ", "のばすおん", "つまるおん「っ」", "ねじれるおん「ゃゅょ」", "だくおん"], representativeTexts: ["『あいうえおのうた』『あめですよ』"], diagramKind: nil, summaryPoints: ["ひらがな46もじと カタカナを ただしく よみかきする。", "「っ」「ゃ・ゅ・ょ」「゛」「゜」の つきかたに きをつける。"]),
        ElementaryCurriculumUnit(id: "e1-jp-2", grade: .e1, subject: .japanese, unitName: "くっつきことば（は・を・へ）と ぶんのきまり", keywords: ["は・を・へ", "句読点（、。）", "かぎかっこ（「」）", "主語と述語の基礎"], representativeTexts: ["『はなのみち』『おむすびころりん』『やくそく』"], diagramKind: nil, summaryPoints: ["「わたし は」「ほん を」「がっこう へ」のように つかいわける。", "ぶんの おわりに「。」、会話には「『　』」を つける。"]),
        ElementaryCurriculumUnit(id: "e1-jp-3", grade: .e1, subject: .japanese, unitName: "ものがたり・せつめいぶん・反対のことば", keywords: ["おおきなかぶ", "くじらぐも", "じどう車くらべ", "どうぶつの赤ちゃん", "反対ことば"], representativeTexts: ["『おおきなかぶ』『くじらぐも』『じどう車くらべ』『どうぶつの赤ちゃん』"], diagramKind: nil, summaryPoints: ["「だれが」「なにを」「どうした」を おさえながら よむ。", "「おおきい↔ちいさい」「うえ↔した」など はんたいのことばを おぼえる。"]),
        ElementaryCurriculumUnit(id: "e1-jp-4", grade: .e1, subject: .japanese, unitName: "1年生のかん字 80字（書き取り・読み）", keywords: ["一〜十", "山・川・木", "日・月・火・水・木・金・土", "人・目・耳・口・手・足"], representativeTexts: ["小学1年生 配当漢字80字"], diagramKind: nil, summaryPoints: ["とめ・はね・はらい、かきじゅんに きをつけて ていねいに 書く。"]),

        // MARK: 1年生 算数
        ElementaryCurriculumUnit(id: "e1-ma-1", grade: .e1, subject: .math, unitName: "1〜10のかず・いくつといくつ・なんばんめ", keywords: ["合成・分解", "順序数", "集合数", "まえから・うしろから"], representativeTexts: [], diagramKind: .sakuranboCalc, summaryPoints: ["10は「1と9」「2と8」「3と7」「4と6」「5と5」に わけられる。", "「まえから3ばんめ」と「まえから3にん」の ちがいを つかむ。"]),
        ElementaryCurriculumUnit(id: "e1-ma-2", grade: .e1, subject: .math, unitName: "くりあがりのあるたしざん（さくらんぼ計算）", keywords: ["あわせていくつ", "ふえるといくつ", "10のまとまり", "さくらんぼ計算"], representativeTexts: [], diagramKind: .sakuranboCalc, summaryPoints: ["8+5は 5を「2と3」に わけて、8+2=10、10+3=13 に する。"]),
        ElementaryCurriculumUnit(id: "e1-ma-3", grade: .e1, subject: .math, unitName: "くりさがりのあるひきざん・3つの数の計算", keywords: ["のこりはいくつ", "ちがいはいくつ", "減加法", "10からひく"], representativeTexts: [], diagramKind: .sakuranboCalc, summaryPoints: ["13-6は 13を「10と3」に わけて、10-6=4、4+3=7 に する。"]),
        ElementaryCurriculumUnit(id: "e1-ma-4", grade: .e1, subject: .math, unitName: "とけい（なんじ・なんじはん・なんじなんぷん）", keywords: ["みじかいはり", "ながいはり", "なんじなんぷん"], representativeTexts: [], diagramKind: .clockFace, summaryPoints: ["みじかいはりが「じ」、ながいはりが 12で ぴったり・6で「はん（30ぷん）」。"]),
        ElementaryCurriculumUnit(id: "e1-ma-5", grade: .e1, subject: .math, unitName: "かたちあそび・おおきさくらべ・100までのかず", keywords: ["箱・筒・球", "ながさ・かさ・ひろさ比べ", "10のたば", "何十±何十"], representativeTexts: [], diagramKind: .solidBox, summaryPoints: ["10のたばが いくつと バラが いくつかで 100までの かずを あらわす。"]),

        // MARK: 1・2年生 生活科（自然・社会）
        ElementaryCurriculumUnit(id: "e1-sc-1", grade: .e1, subject: .science, unitName: "せいかつか（しょくぶつ・いきもの・きせつ）", keywords: ["アサガオ", "ミニトマト", "こんちゅう", "かぜ・ゴム・じしゃく"], representativeTexts: [], diagramKind: .plantStructure, summaryPoints: ["たねから めが でて はな・みが できるまでの ようすを かんさつする。"]),
        ElementaryCurriculumUnit(id: "e1-so-1", grade: .e1, subject: .social, unitName: "せいかつか（がっこう・まちたんけん・ルール）", keywords: ["がっこうたんけん", "まちではたらく人", "きせつのぎょうじ", "マナー"], representativeTexts: [], diagramKind: .mapSymbols, summaryPoints: ["まちのお店や しせつ、はたらいている 人の くふうを しらべる。"]),

        // MARK: 2年生
        ElementaryCurriculumUnit(id: "e2-jp-1", grade: .e2, subject: .japanese, unitName: "主語と述語・修飾語・2年生の漢字160字", keywords: ["主語と述語", "修飾語", "順序を表す言葉", "漢字160字"], representativeTexts: ["『スイミー』『お手紙』『たんぽぽのちえ』『かさこじぞう』"], diagramKind: nil, summaryPoints: ["「だれが（なにが）〜する（だ）」と ようすを くわしくする ことばを つかむ。"]),
        ElementaryCurriculumUnit(id: "e2-ma-1", grade: .e2, subject: .math, unitName: "たし算・ひき算の筆算と10000までの数", keywords: ["2桁・3桁の筆算", "くり上がり・くり下がり", "不等号", "テープ図"], representativeTexts: [], diagramKind: .sakuranboCalc, summaryPoints: ["くらいを たてに そろえて、一のくらいから 順番に 計算する。"]),
        ElementaryCurriculumUnit(id: "e2-ma-2", grade: .e2, subject: .math, unitName: "かけ算九九（1〜9の段）と 簡単な分数", keywords: ["九九", "何倍", "1/2・1/3・1/4", "同じ大きさに分ける"], representativeTexts: [], diagramKind: .fractionBar, summaryPoints: ["「1つ分の数 × いくつ分 ＝ ぜんぶの数」。同じ大きさに2つに分けた1つが1/2。"]),
        ElementaryCurriculumUnit(id: "e2-ma-3", grade: .e2, subject: .math, unitName: "長さ・かさ・時刻と時間・三角形と四角形", keywords: ["cm・mm・m", "L・dL・mL", "午前・午後", "直角・正方形・長方形・箱の形"], representativeTexts: [], diagramKind: .solidBox, summaryPoints: ["1cm=10mm、1m=100cm、1L=10dL=1000mL、箱は面6・辺12・頂点8。"]),

        // MARK: 3年生
        ElementaryCurriculumUnit(id: "e3-jp-1", grade: .e3, subject: .japanese, unitName: "ローマ字・国語辞典・部首・音訓・漢字200字", keywords: ["訓令式・ヘボン式", "部首", "音読み・訓読み", "送り仮名", "接続語"], representativeTexts: ["『ちいちゃんのかげおくり』『モチモチの木』『すがたをかえる大豆』"], diagramKind: nil, summaryPoints: ["段落のまとまりや 接続語の働きに 注目して 要点を とらえる。"]),
        ElementaryCurriculumUnit(id: "e3-ma-1", grade: .e3, subject: .math, unitName: "わり算（あまりのあるわり算）・かけ算筆算", keywords: ["等分除・包含除", "あまりの処理", "確かめ算", "2桁×2桁筆算", "□の式"], representativeTexts: [], diagramKind: nil, summaryPoints: ["「わる数 × 商 ＋ あまり ＝ わられる数」。あまりは必ず わる数より 小さい。"]),
        ElementaryCurriculumUnit(id: "e3-ma-2", grade: .e3, subject: .math, unitName: "小数・分数・円と球・二等辺三角形と正三角形", keywords: ["1/10の位", "同分母分数", "半径・直径", "二等辺三角形・正三角形", "km・g・kg・t"], representativeTexts: [], diagramKind: .triangleAngles, summaryPoints: ["直径＝半径×2。二等辺三角形は2つの辺と2つの角が等しい。"]),
        ElementaryCurriculumUnit(id: "e3-sc-1", grade: .e3, subject: .science, unitName: "植物・昆虫の育ち・風とゴム・日光・電気・磁石・重さ", keywords: ["ルーペ", "完全変態", "太陽とかげ", "豆電球回路", "N極・S極", "電子てんびん"], representativeTexts: [], diagramKind: .plantStructure, summaryPoints: ["モンシロチョウは「卵→幼虫→さなぎ→成虫」。磁石は異極が引き合う。"]),
        ElementaryCurriculumUnit(id: "e3-so-1", grade: .e3, subject: .social, unitName: "地図記号・市区町村のようす・働く人と安全", keywords: ["方位", "地図記号", "スーパーマーケット", "消防119番", "警察110番", "昔の道具"], representativeTexts: [], diagramKind: .mapSymbols, summaryPoints: ["地図記号（学校・市役所・郵便局・消防署・病院など）で 土地の使われ方を読む。"]),
        ElementaryCurriculumUnit(id: "e3-en-1", grade: .e3, subject: .english, unitName: "アルファベット大文字・数1〜20・あいさつ・好き嫌い", keywords: ["A〜Z", "Hello / How are you?", "I like ~", "What's this?"], representativeTexts: [], diagramKind: .englishWeather, summaryPoints: ["Hello! / My name is ~. / Do you like ~? — Yes, I do. を楽しく使う。"]),

        // MARK: 4年生
        ElementaryCurriculumUnit(id: "e4-jp-1", grade: .e4, subject: .japanese, unitName: "漢字辞典・熟語の構成・慣用句・漢字202字", keywords: ["漢字辞典", "熟語の構成", "つなぎ言葉", "修飾語と被修飾語", "要約"], representativeTexts: ["『ごんぎつね』『一つの花』『白いぼうし』『世界にほこる和紙』"], diagramKind: nil, summaryPoints: ["会話文と地の文を区別し、登場人物の気持ちや説明文の要点をまとめる。"]),
        ElementaryCurriculumUnit(id: "e4-ma-1", grade: .e4, subject: .math, unitName: "わり算筆算・がい数・計算のきまり・小数と分数", keywords: ["四捨五入", "以上・以下・未満", "分配法則", "真分数・仮分数・帯分数"], representativeTexts: [], diagramKind: .fractionBar, summaryPoints: ["（　）の中や ×・÷ を ＋・− より先に計算する。仮分数は分子≧分母。"]),
        ElementaryCurriculumUnit(id: "e4-ma-2", grade: .e4, subject: .math, unitName: "角の大きさ・垂直平行と四角形・面積・直方体と立方体", keywords: ["分度器", "三角定規", "台形・平行四辺形・ひし形", "cm²・m²・a・ha・km²", "見取図・展開図"], representativeTexts: [], diagramKind: .triangleAngles, summaryPoints: ["一直線は180°、1回転は360°。長方形の面積＝たて×横。"]),
        ElementaryCurriculumUnit(id: "e4-sc-1", grade: .e4, subject: .science, unitName: "体のつくり・月と星・直列並列回路・水のすがたと温度", keywords: ["骨と筋肉", "星座早見盤", "検流計", "対流と伝導", "100℃沸騰・0℃氷"], representativeTexts: [], diagramKind: .moonPhases, summaryPoints: ["水は100℃で沸騰し水蒸気に、0℃で氷になり体積が増える。"]),
        ElementaryCurriculumUnit(id: "e4-so-1", grade: .e4, subject: .social, unitName: "47都道府県・水とごみのしくみ・自然災害と防災", keywords: ["都道府県と県庁所在地", "浄水場・下水処理場", "3R", "ハザードマップ", "自助・共助・公助"], representativeTexts: [], diagramKind: .japanRegions, summaryPoints: ["47都道府県と8地方区分を覚え、くらしを支える上下水道・ごみ処理・防災を学ぶ。"]),
        ElementaryCurriculumUnit(id: "e4-en-1", grade: .e4, subject: .english, unitName: "アルファベット小文字・数1〜60・天気・曜日・道案内", keywords: ["a〜z", "How's the weather?", "What day / time is it?", "Go straight / Turn right"], representativeTexts: [], diagramKind: .englishWeather, summaryPoints: ["What time is it? — It's ~. / Go straight. Turn left. などの表現を使う。"]),

        // MARK: 5年生
        ElementaryCurriculumUnit(id: "e5-jp-1", grade: .e5, subject: .japanese, unitName: "敬語の基礎・古典・文の成分・漢字193字", keywords: ["丁寧語・尊敬語・謙譲語", "和語・漢語・外来語", "複合語", "主語・述語・修飾語"], representativeTexts: ["『大造じいさんとガン』『注文の多い料理店』『竹取物語』『平家物語』"], diagramKind: nil, summaryPoints: ["尊敬語（おっしゃる）と謙譲語（申し上げる）の違い、文の成分の関係をつかむ。"]),
        ElementaryCurriculumUnit(id: "e5-ma-1", grade: .e5, subject: .math, unitName: "小数×÷小数・倍数と約数・通分約分と異分母分数", keywords: ["小数点移動", "最小公倍数・最大公約数", "素数", "通分・約分", "時間と分数"], representativeTexts: [], diagramKind: .fractionBar, summaryPoints: ["異分母分数の加減は最小公倍数で通分し、答えは必ず約分する。"]),
        ElementaryCurriculumUnit(id: "e5-ma-2", grade: .e5, subject: .math, unitName: "図形の角・面積・円周3.14・体積・速さ・割合（％・歩合）", keywords: ["三角形180°・四角形360°", "円周＝直径×3.14", "1L=1000cm³", "速さ", "百分率・割分厘"], representativeTexts: [], diagramKind: .triangleAngles, summaryPoints: ["n角形の内角の和＝180°×(n-2)。くらべる量＝もとにする量×割合。"]),
        ElementaryCurriculumUnit(id: "e5-sc-1", grade: .e5, subject: .science, unitName: "植物の発芽と受粉・流水の働き・物のとけ方・ふりこ・電磁石", keywords: ["対照実験・ヨウ素液", "浸食・運搬・堆積", "再結晶・ろ過", "ふりこの長さ", "電磁石"], representativeTexts: [], diagramKind: .electromagnet, summaryPoints: ["ふりこの1往復の時間は「長さ」だけで決まる。電磁石は電流の向きで極が入れ替わる。"]),
        ElementaryCurriculumUnit(id: "e5-so-1", grade: .e5, subject: .social, unitName: "日本の国土と気候・農業・水産業・工業・情報と環境", keywords: ["領土とEEZ", "扇状地・三角州", "食料自給率", "潮目（黒潮・親潮）", "四大工業地帯", "四大公害病"], representativeTexts: [], diagramKind: .japanRegions, summaryPoints: ["6つの気候区分、米づくり・水産業・自動車工業の工夫、公害と環境保全を学ぶ。"]),
        ElementaryCurriculumUnit(id: "e5-en-1", grade: .e5, subject: .english, unitName: "月・序数・できること（Can）・道案内・注文と値段", keywords: ["January〜December", "1st〜31st", "Can you ~?", "Where is the ~?", "How much is it?"], representativeTexts: [], diagramKind: .englishWeather, summaryPoints: ["When is your birthday? / What do you want to be? / He・She likes ~. を使う。"]),

        // MARK: 6年生
        ElementaryCurriculumUnit(id: "e6-jp-1", grade: .e6, subject: .japanese, unitName: "敬語の使い分け・熟語と漢字の成り立ち・古典・漢字191字", keywords: ["象形・指事・会意・形声", "ことわざ・慣用句・故事成語", "方言と共通語", "意見文"], representativeTexts: ["『海の命』『やまなし』『「鳥獣戯画」を読む』『柿山伏』『春暁』"], diagramKind: nil, summaryPoints: ["漢字の4つの成り立ちや、根拠を示した論理的な意見文の構成を身につける。"]),
        ElementaryCurriculumUnit(id: "e6-ma-1", grade: .e6, subject: .math, unitName: "文字と式・分数×÷分数・比と比例配分", keywords: ["x・yの式", "逆数", "帯分数乗除", "a:bと比の値", "比例配分"], representativeTexts: [], diagramKind: .fractionBar, summaryPoints: ["分数のわり算は「わる数の逆数」をかける。比a:bの比の値は a÷b。"]),
        ElementaryCurriculumUnit(id: "e6-ma-2", grade: .e6, subject: .math, unitName: "対称な図形・円の面積・角柱円柱の体積・比例反比例・場合の数", keywords: ["線対称・点対称", "半径×半径×3.14", "底面積×高さ", "反比例", "並べ方・組み合わせ"], representativeTexts: [], diagramKind: .solidBox, summaryPoints: ["角柱・円柱の体積＝底面積×高さ。平均値・中央値・最頻値や樹形図を使う。"]),
        ElementaryCurriculumUnit(id: "e6-sc-1", grade: .e6, subject: .science, unitName: "人の体と植物・月と太陽・地層・燃焼・水溶液・てこ・電気", keywords: ["だ液とヨウ素液", "気孔・道管", "窒素78%・酸素21%", "リトマス紙・BTB", "支点・力点・作用点", "発電と蓄電"], representativeTexts: [], diagramKind: .leverBalance, summaryPoints: ["「おもりの重さ×支点からの距離」でつり合う。塩酸は鉄やアルミニウムを溶かす。"]),
        ElementaryCurriculumUnit(id: "e6-so-1", grade: .e6, subject: .social, unitName: "日本国憲法と三権分立・国際社会・日本の歴史（縄文〜現代）", keywords: ["国民主権・基本的人権・平和主義", "国会・内閣・裁判所", "国連・SDGs", "縄文〜明治〜現代"], representativeTexts: [], diagramKind: .japanRegions, summaryPoints: ["日本国憲法の3原則・三権分立と、縄文・弥生から戦後現代までの日本の歴史を通史で学ぶ。"]),
        ElementaryCurriculumUnit(id: "e6-en-1", grade: .e6, subject: .english, unitName: "頻度の副詞・過去形（went/ate/saw）・将来の夢と英作文", keywords: ["always / usually / sometimes", "went / ate / saw / enjoyed", "What did you do?", "I want to be ~ because ~"], representativeTexts: [], diagramKind: .englishWeather, summaryPoints: ["文頭の大文字・ピリオド・語間スペースを意識して過去の思い出や将来の夢を書く。"]),
    ]

    private static func fallbackMiddleSchoolUnits(grade: GradeLevel, subject: Subject) -> [ElementaryCurriculumUnit] {
        [
            ElementaryCurriculumUnit(
                id: "\(grade.rawValue)-\(subject.rawValue)-core",
                grade: grade,
                subject: subject,
                unitName: "\(grade.rawValue) \(subject.rawValue) 重要単元まとめ",
                keywords: ["基本公式", "重要用語", "入試頻出パターン"],
                representativeTexts: [],
                diagramKind: subject == .math ? .triangleAngles : nil,
                summaryPoints: ["\(grade.rawValue) \(subject.rawValue) の基本事項と頻出解法を確認しましょう。"]
            )
        ]
    }
}

// MARK: - 教科書・問題用ビジュアル図解ビュー（オフライン100%描画）

struct TextbookDiagramView: View {
    let kind: TextbookDiagramKind
    var accent: Color = .blue

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Label(titleForKind, systemImage: "photo.artframe")
                    .font(.caption2.weight(.black))
                    .foregroundStyle(accent)
                Spacer()
                Text("教科書図解")
                    .font(.system(size: 10, weight: .bold))
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(accent.opacity(0.12), in: Capsule())
                    .foregroundStyle(accent)
            }

            diagramCanvas
                .frame(maxWidth: .infinity)
                .frame(height: 128)
                .background(Color.white, in: RoundedRectangle(cornerRadius: 10))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(accent.opacity(0.25), lineWidth: 1))
        }
    }

    private var titleForKind: String {
        switch kind {
        case .sakuranboCalc: return "図解：さくらんぼ計算（10のまとまり）"
        case .clockFace: return "図解：とけいの読み方（長いはり・短いはり）"
        case .triangleAngles: return "図解：三角形の内角の和（180°）と平行線"
        case .fractionBar: return "図解：分数の大きさ（1/2 = 2/4）"
        case .solidBox: return "図解：直方体・箱の形（面・辺・頂点）"
        case .leverBalance: return "図解：てこの3点とつり合い"
        case .electromagnet: return "図解：電磁石と乾電池の回路"
        case .moonPhases: return "図解：月の満ち欠けと太陽"
        case .plantStructure: return "図解：植物のつくり（花・葉・根）"
        case .mapSymbols: return "図解：おもな地図記号"
        case .japanRegions: return "図解：日本の地形と海流（黒潮・親潮）"
        case .englishWeather: return "図解：天気と時刻の英語表現"
        }
    }

    @ViewBuilder
    private var diagramCanvas: some View {
        switch kind {
        case .sakuranboCalc:
            VStack(spacing: 6) {
                Text("8  ＋  5  ＝  13")
                    .font(.headline.weight(.black))
                HStack(spacing: 18) {
                    Text("8 ＋ 2 ＝ 10")
                        .font(.caption.bold())
                        .padding(.horizontal, 8).padding(.vertical, 4)
                        .background(Color.orange.opacity(0.18), in: Capsule())
                    Text("5 を「2」と「3」にわける")
                        .font(.caption2.bold())
                        .foregroundStyle(.secondary)
                }
                Text("10 ＋ 3 ＝ 13")
                    .font(.caption.weight(.black))
                    .foregroundStyle(Color.redPen)
            }
        case .clockFace:
            HStack(spacing: 18) {
                ZStack {
                    Circle().stroke(accent, lineWidth: 2).frame(width: 82, height: 82)
                    Text("12").font(.caption2.bold()).offset(y: -31)
                    Text("3").font(.caption2.bold()).offset(x: 31)
                    Text("6").font(.caption2.bold()).offset(y: 31)
                    Text("9").font(.caption2.bold()).offset(x: -31)
                    Rectangle().fill(Color.redPen).frame(width: 3, height: 22).offset(y: -11).rotationEffect(.degrees(90))
                    Rectangle().fill(Color.primary).frame(width: 2, height: 32).offset(y: -16)
                    Circle().fill(accent).frame(width: 6, height: 6)
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text("3時ちょうど（90°）").font(.caption.bold())
                    Text("短い針＝時 / 長い針＝分").font(.caption2).foregroundStyle(.secondary)
                }
            }
        case .triangleAngles:
            HStack(spacing: 16) {
                Canvas { ctx, size in
                    var p = Path()
                    p.move(to: CGPoint(x: 16, y: 95))
                    p.addLine(to: CGPoint(x: 115, y: 95))
                    p.addLine(to: CGPoint(x: 56, y: 20))
                    p.closeSubpath()
                    ctx.stroke(p, with: .color(accent), lineWidth: 2.2)
                }.frame(width: 130, height: 110)
                VStack(alignment: .leading, spacing: 4) {
                    Text("あ＋い＋う ＝ 180°").font(.caption.weight(.black)).foregroundStyle(Color.redPen)
                    Text("外角 ＝ となり合わない2つの内角の和").font(.caption2).foregroundStyle(.secondary)
                }
            }
        case .fractionBar:
            VStack(spacing: 8) {
                HStack(spacing: 2) {
                    Rectangle().fill(accent.opacity(0.65)).frame(width: 110, height: 26)
                    Rectangle().fill(Color.gray.opacity(0.18)).frame(width: 110, height: 26)
                }
                HStack(spacing: 2) {
                    Rectangle().fill(Color.orange.opacity(0.75)).frame(width: 54, height: 26)
                    Rectangle().fill(Color.orange.opacity(0.75)).frame(width: 54, height: 26)
                    Rectangle().fill(Color.gray.opacity(0.18)).frame(width: 54, height: 26)
                    Rectangle().fill(Color.gray.opacity(0.18)).frame(width: 54, height: 26)
                }
                Text("1/2 ＝ 2/4 （大きさは同じ！通分・約分の基本）").font(.caption2.bold())
            }
        case .solidBox:
            HStack(spacing: 14) {
                Canvas { ctx, _ in
                    var front = Path(CGRect(x: 18, y: 36, width: 68, height: 48))
                    var back = Path()
                    back.move(to: CGPoint(x: 18, y: 36)); back.addLine(to: CGPoint(x: 38, y: 18))
                    back.addLine(to: CGPoint(x: 106, y: 18)); back.addLine(to: CGPoint(x: 86, y: 36))
                    back.move(to: CGPoint(x: 106, y: 18)); back.addLine(to: CGPoint(x: 106, y: 66))
                    back.addLine(to: CGPoint(x: 86, y: 84))
                    ctx.stroke(front, with: .color(accent), lineWidth: 2)
                    ctx.stroke(back, with: .color(accent), lineWidth: 2)
                }.frame(width: 120, height: 102)
                VStack(alignment: .leading, spacing: 3) {
                    Text("面：6つ / 辺：12本 / 頂点：8つ").font(.caption2.bold())
                    Text("体積 ＝ たて × 横 × 高さ").font(.caption2.weight(.black)).foregroundStyle(Color.redPen)
                }
            }
        case .leverBalance:
            VStack(spacing: 8) {
                HStack {
                    Text("力点（おす）").font(.caption2.bold()).foregroundStyle(.blue)
                    Spacer()
                    Text("支点（ささえる）").font(.caption2.bold()).foregroundStyle(.orange)
                    Spacer()
                    Text("作用点（もち上げる）").font(.caption2.bold()).foregroundStyle(Color.redPen)
                }.padding(.horizontal, 12)
                Rectangle().fill(accent).frame(width: 220, height: 5)
                Image(systemName: "arrowtriangle.up.fill").foregroundStyle(.orange)
                Text("重さ × 支点からの距離 ＝ 左右で等しいときつり合う").font(.caption2.bold())
            }
        case .electromagnet:
            HStack(spacing: 14) {
                VStack(spacing: 4) {
                    HStack(spacing: 4) {
                        Text("＋").font(.caption.bold()).foregroundStyle(.red)
                        RoundedRectangle(cornerRadius: 4).stroke(accent, lineWidth: 2).frame(width: 52, height: 22)
                            .overlay(Text("乾電池").font(.system(size: 10, weight: .bold)))
                        Text("−").font(.caption.bold()).foregroundStyle(.blue)
                    }
                    Text("コイル巻き数↑・電流↑ ⇒ 磁力↑").font(.caption2.bold())
                    Text("電流の向きを逆にすると N極・S極が入れ替わる").font(.system(size: 10)).foregroundStyle(.secondary)
                }
            }
        case .moonPhases:
            HStack(spacing: 14) {
                VStack(spacing: 4) {
                    HStack(spacing: 14) {
                        Image(systemName: "moonphase.new.moon").font(.title3)
                        Image(systemName: "moonphase.waxing.crescent").font(.title3)
                        Image(systemName: "moonphase.first.quarter").font(.title3)
                        Image(systemName: "moonphase.full.moon").font(.title3).foregroundStyle(.orange)
                        Image(systemName: "sun.max.fill").font(.title2).foregroundStyle(.red)
                    }
                    Text("新月 → 三日月 → 上弦 → 満月（太陽の光で光る）").font(.caption2.bold())
                }
            }
        case .plantStructure:
            HStack(spacing: 16) {
                Image(systemName: "leaf.fill").font(.system(size: 38)).foregroundStyle(.green)
                VStack(alignment: .leading, spacing: 3) {
                    Text("花（おしべ・めしべ・がく・花びら）").font(.caption2.bold())
                    Text("葉（光合成ででんぷん・裏の気孔から蒸散）").font(.caption2)
                    Text("根・茎（道管を通って水を運ぶ）").font(.caption2)
                }
            }
        case .mapSymbols:
            VStack(spacing: 6) {
                HStack(spacing: 14) {
                    Text("文 学校").font(.caption2.bold())
                    Text("◎ 市役所").font(.caption2.bold())
                    Text("〒 郵便局").font(.caption2.bold())
                    Text("⛨ 病院").font(.caption2.bold())
                }
                HStack(spacing: 14) {
                    Text("Y 消防署").font(.caption2.bold())
                    Text("× 交番").font(.caption2.bold())
                    Text("‖ 田").font(.caption2.bold())
                    Text("⛩ 神社").font(.caption2.bold())
                }
            }
        case .japanRegions:
            VStack(spacing: 4) {
                Text("🇯🇵 日本の海流と地形").font(.caption.weight(.black)).foregroundStyle(accent)
                Text("南から暖流「黒潮」・北から寒流「親潮」→ 潮目は好漁場").font(.caption2.bold())
                Text("扇状地（山あいの出口）・三角州（河口）・リアス海岸").font(.caption2).foregroundStyle(.secondary)
            }
        case .englishWeather:
            HStack(spacing: 16) {
                VStack { Image(systemName: "sun.max.fill").foregroundStyle(.orange); Text("sunny").font(.caption2.bold()) }
                VStack { Image(systemName: "cloud.rain.fill").foregroundStyle(.blue); Text("rainy").font(.caption2.bold()) }
                VStack { Image(systemName: "cloud.fill").foregroundStyle(.gray); Text("cloudy").font(.caption2.bold()) }
                VStack { Image(systemName: "snowflake").foregroundStyle(.cyan); Text("snowy").font(.caption2.bold()) }
            }
        }
    }
}
