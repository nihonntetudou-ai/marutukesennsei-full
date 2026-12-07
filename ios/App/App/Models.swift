import Foundation
import SwiftUI

enum GradeLevel: String, Codable, CaseIterable, Identifiable {
    case e1 = "小1"
    case e2 = "小2"
    case e3 = "小3"
    case e4 = "小4"
    case e5 = "小5"
    case e6 = "小6"
    case j1 = "中1"
    case j2 = "中2"
    case j3 = "中3"
    var id: String { rawValue }
    var isElementary: Bool { self == .e1 || self == .e2 || self == .e3 || self == .e4 || self == .e5 || self == .e6 }
    var isLowerElementary: Bool { self == .e1 || self == .e2 }
}

enum Difficulty: String, Codable, CaseIterable, Identifiable {
    case basic = "基礎"
    case standard = "標準"
    case advanced = "応用"
    var id: String { rawValue }
}

enum Subject: String, Codable, CaseIterable, Identifiable {
    case japanese = "国語"
    case math = "算数・数学"
    case english = "英語"
    case science = "理科"
    case social = "社会"
    var id: String { rawValue }
}

enum MarkStatus: String, Codable, CaseIterable, Identifiable {
    case circle = "○"
    case triangle = "△"
    case cross = "×"
    var id: String { rawValue }
}

enum PaperSize: String, Codable, CaseIterable, Identifiable {
    case a4 = "A4"
    case b5 = "B5"
    case b4 = "B4"
    var id: String { rawValue }

    var pageRect: CGRect {
        switch self {
        case .a4: return CGRect(x: 0, y: 0, width: 595.2, height: 841.8)
        case .b5: return CGRect(x: 0, y: 0, width: 515.9, height: 728.5)
        case .b4: return CGRect(x: 0, y: 0, width: 728.5, height: 1031.8)
        }
    }
}

enum TeacherPersona: String, Codable, CaseIterable, Identifiable {
    case gentle = "gentle"
    case cool = "cool"
    case passionate = "passionate"
    var id: String { rawValue }

    var label: String {
        switch self {
        case .gentle: return "褒めて伸ばす優しい先生"
        case .cool: return "簡潔で論理的なクール先生"
        case .passionate: return "熱血応援タイプの先生"
        }
    }

    var sample: String {
        switch self {
        case .gentle: return "「よく頑張りました！次はここだけ直そうね」"
        case .cool: return "「原因は移項の符号ミス。1行ずつ整理しよう」"
        case .passionate: return "「いいぞ！その気合いだ！次は絶対満点だ！」"
        }
    }
}

enum MistakeTag: String, Codable, CaseIterable, Identifiable {
    case calculation = "計算ミス"
    case careless = "単位・ケアレスミス"
    case misreading = "読み落とし"
    case knowledge = "知識・理解不足"
    var id: String { rawValue }
}

enum BillingCycle: String, Codable, CaseIterable, Identifiable {
    case pass7d = "pass_7d"
    case advance = "advance"
    case monthly = "monthly"
    case yearly = "yearly"
    var id: String { rawValue }

    var title: String {
        switch self {
        case .pass7d: return "7日短期パス"
        case .advance: return "アドバンスプラン"
        case .monthly: return "プレミアム月額"
        case .yearly: return "プレミアム年額（2ヶ月お得）"
        }
    }

    var priceLabel: String {
        switch self {
        case .pass7d: return "¥250（7日間・非更新型）"
        case .advance: return "¥480 / 月（1日30問・丸つけ15回）"
        case .monthly: return "¥780 / 月（無制限）"
        case .yearly: return "¥7,800 / 年（無制限）"
        }
    }

    var decimalAmount: NSDecimalNumber {
        switch self {
        case .pass7d: return NSDecimalNumber(string: "250")
        case .advance: return NSDecimalNumber(string: "480")
        case .monthly: return NSDecimalNumber(string: "780")
        case .yearly: return NSDecimalNumber(string: "7800")
        }
    }

    var productID: String {
        switch self {
        case .pass7d: return "jp.marutsuke.sensei.pass7d"
        case .advance: return "jp.marutsuke.sensei.advance.monthly"
        case .monthly: return "jp.marutsuke.sensei.pro.monthly"
        case .yearly: return "jp.marutsuke.sensei.pro.yearly"
        }
    }
}

enum AccountRole: String, Codable, CaseIterable, Identifiable {
    case student = "生徒"
    case parent = "保護者"
    case teacher = "個人塾の講師"
    var id: String { rawValue }
}

struct AiGaugeUsage: Codable, Equatable {
    var usedPoints: Int = 0
    var resetAt: Date = Calendar.current.date(byAdding: .day, value: 7, to: Date()) ?? Date()
}

struct UserAccount: Codable, Identifiable, Equatable {
    var id: String
    var username: String
    var displayName: String
    var role: AccountRole
    var isPro: Bool
    var billingCycle: BillingCycle?
    var planExpiresAt: Date?
    var promoUnlocked: Bool? = nil
    var passwordHash: String
    var familyLinkCode: String? = nil
    var linkedStudentId: String? = nil
    var guardianCheerMessage: String? = nil

    var hasActivePro: Bool {
        guard isPro else { return false }
        if billingCycle == .pass7d {
            guard let exp = planExpiresAt else { return false }
            return Date() < exp
        }
        if let exp = planExpiresAt {
            return Date() < exp
        }
        return true
    }
}

struct ProblemItem: Codable, Identifiable, Equatable {
    var id: String
    var subject: Subject
    var grade: GradeLevel
    var difficulty: Difficulty
    var unit: String
    var akitaTag: String
    var question: String
    var hint: String
    var answer: String
    var explanation: String
    var estimatedMinutes: Int
}

struct RedPenAnnotation: Codable, Identifiable, Equatable {
    var id: String
    var problemId: String
    var xRatio: Double
    var yRatio: Double
    var label: String
    var comment: String
}

struct GradingResultItem: Codable, Identifiable, Equatable {
    var id: String { problemId }
    var problemId: String
    var detectedQuestion: String? = nil
    var mark: MarkStatus
    var studentAnswerRead: String
    var reason: String
    var isHandwritingIssue: Bool
    var mistakeTag: MistakeTag?
    var redPenTip: String

    var extractedProblemNumber: Int? {
        Self.extractProblemNumber(from: detectedQuestion)
    }

    static func extractProblemNumber(from raw: String?) -> Int? {
        guard let raw else { return nil }
        let half = (raw.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? raw)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard !half.isEmpty else { return nil }
        let circled: [Character: Int] = [
            "①": 1, "②": 2, "③": 3, "④": 4, "⑤": 5, "⑥": 6, "⑦": 7, "⑧": 8, "⑨": 9, "⑩": 10,
            "⑪": 11, "⑫": 12, "⑬": 13, "⑭": 14, "⑮": 15, "⑯": 16, "⑰": 17, "⑱": 18, "⑲": 19, "⑳": 20
        ]
        if let first = half.first, let cNum = circled[first] {
            return cNum
        }
        let pattern = #"^(?:問題|問|Q|q)?\s*[\(\[]?(\d{1,2})[\)\]\.．:：番]?(?:\s|$|：|:|\)|\]|番)"#
        if let regex = try? NSRegularExpression(pattern: pattern),
           let m = regex.firstMatch(in: half, range: NSRange(location: 0, length: (half as NSString).length)),
           m.range(at: 1).location != NSNotFound
        {
            return Int((half as NSString).substring(with: m.range(at: 1)))
        }
        return nil
    }
}

struct DailyPrint: Codable, Identifiable, Equatable {
    var id: String
    var dayIndex: Int
    var dateStr: String
    var title: String
    var grade: GradeLevel
    var difficulty: Difficulty
    var problems: [ProblemItem]
    var status: String // "未印刷" | "印刷済み" | "採点済み"
    var gradedAt: Date?
    var imageJPEGData: Data?
    var extraImageJPEGDatas: [Data]? = nil
    var gradingResults: [GradingResultItem]?
    var marginComment: String?
    var hanamaruEarned: Bool?
    var redPenAnnotations: [RedPenAnnotation]?

    var allImageJPEGDatas: [Data] {
        ([imageJPEGData].compactMap { $0 }) + (extraImageJPEGDatas ?? [])
    }
}

struct WrongProblemRecord: Codable, Identifiable, Equatable {
    var id: String
    var problem: ProblemItem
    var originalPrintId: String
    var createdAt: Date
    var mark: MarkStatus
    var reason: String
    var mistakeTag: MistakeTag
    var redPenTip: String
    var reviewedCount: Int
    var resolved: Bool

    var daysSinceCreated: Int {
        max(0, Calendar.current.dateComponents([.day], from: createdAt, to: Date()).day ?? 0)
    }

    var isDueForRevenge: Bool {
        guard !resolved else { return false }
        if daysSinceCreated >= 7 && reviewedCount < 2 { return true }
        if daysSinceCreated >= 3 && reviewedCount < 1 { return true }
        return false
    }

    var forgettingBadgeText: String {
        if daysSinceCreated >= 7 && reviewedCount < 2 { return "忘却曲線：7日後リベンジ！" }
        if daysSinceCreated >= 3 && reviewedCount < 1 { return "忘却曲線：3日後リベンジ！" }
        return "\(daysSinceCreated)日前（3日後・7日後に再出題）"
    }
}

struct SchoolNote: Codable, Identifiable, Equatable {
    var id: String
    var createdAt: Date
    var subject: Subject
    var title: String
    var memo: String
    var imageJPEGData: Data?
    var extractedTopics: [String]
    var aiSummary: String
}

enum SubjectBalanceMode: String, Codable, CaseIterable, Identifiable {
    case even = "5教科均等"
    case mathFocus = "算数・数学少し多め"
    case languageFocus = "国語・英語少し多め"
    case sciSocFocus = "理科・社会少し多め"
    var id: String { rawValue }
}

enum MathStyleMode: String, Codable, CaseIterable, Identifiable {
    case balanced = "バランス"
    case calcFocus = "計算中心"
    case wordFocus = "文章題・応用"
    var id: String { rawValue }
}

enum ExamTargetRegion: String, Codable, CaseIterable, Identifiable {
    case national = "全国標準（高校・中学入試共通）"
    case juniorHighExam = "中学受験（私立・国立・公立中高一貫）"
    case regularTest = "定期テスト・実力テスト対策"
    case hokkaido = "北海道 高校入試"
    case aomori = "青森県 高校入試"
    case iwate = "岩手県 高校入試"
    case miyagi = "宮城県 高校入試"
    case akita = "秋田県 高校入試"
    case yamagata = "山形県 高校入試"
    case fukushima = "福島県 高校入試"
    case ibaraki = "茨城県 高校入試"
    case tochigi = "栃木県 高校入試"
    case gunma = "群馬県 高校入試"
    case saitama = "埼玉県 高校入試"
    case chiba = "千葉県 高校入試"
    case tokyo = "東京都 都立・私立高校入試"
    case kanagawa = "神奈川県 高校入試"
    case niigata = "新潟県 高校入試"
    case toyama = "富山県 高校入試"
    case ishikawa = "石川県 高校入試"
    case fukui = "福井県 高校入試"
    case yamanashi = "山梨県 高校入試"
    case nagano = "長野県 高校入試"
    case gifu = "岐阜県 高校入試"
    case shizuoka = "静岡県 高校入試"
    case aichi = "愛知県 高校入試"
    case mie = "三重県 高校入試"
    case shiga = "滋賀県 高校入試"
    case kyoto = "京都府 高校入試"
    case osaka = "大阪府 高校入試"
    case hyogo = "兵庫県 高校入試"
    case nara = "奈良県 高校入試"
    case wakayama = "和歌山県 高校入試"
    case tottori = "鳥取県 高校入試"
    case shimane = "島根県 高校入試"
    case okayama = "岡山県 高校入試"
    case hiroshima = "広島県 高校入試"
    case yamaguchi = "山口県 高校入試"
    case tokushima = "徳島県 高校入試"
    case kagawa = "香川県 高校入試"
    case ehime = "愛媛県 高校入試"
    case kochi = "高知県 高校入試"
    case fukuoka = "福岡県 高校入試"
    case saga = "佐賀県 高校入試"
    case nagasaki = "長崎県 高校入試"
    case kumamoto = "熊本県 高校入試"
    case oita = "大分県 高校入試"
    case miyazaki = "宮崎県 高校入試"
    case kagoshima = "鹿児島県 高校入試"
    case okinawa = "沖縄県 高校入試"

    var id: String { rawValue }

    var examTitle: String {
        switch self {
        case .national: return "全国標準 入試対策"
        case .juniorHighExam: return "中学受験対策"
        case .regularTest: return "定期テスト対策"
        default: return rawValue
        }
    }

    var mockTitle: String {
        switch self {
        case .national: return "全国標準模試"
        case .juniorHighExam: return "中学受験模試"
        case .regularTest: return "実力テスト"
        default:
            let pref = rawValue.components(separatedBy: " ").first ?? rawValue
            return "\(pref)模試"
        }
    }

    var tagPrefix: String {
        switch self {
        case .national: return "全国入試"
        case .juniorHighExam: return "中学受験"
        case .regularTest: return "定期テスト"
        default:
            let pref = rawValue.components(separatedBy: " ").first ?? rawValue
            return "\(pref)入試"
        }
    }
}

struct StudySettings: Codable, Equatable {
    var studentName: String = "学習者"
    var grade: GradeLevel = .e5
    var difficulty: Difficulty = .basic
    var dailyTargetMinutes: Int = 60
    var dailyProblemCount: Int = 5
    var includeElementaryEnglish: Bool = true
    var subjects: [Subject] = Subject.allCases
    var subjectBalance: SubjectBalanceMode = .even
    var mathStyle: MathStyleMode = .balanced
    var reminderEnabled: Bool = true
    var reminderHour: Int = 17
    var reminderMinute: Int = 0
    var paperSize: PaperSize = .a4
    var schoolName: String = ""
    var className: String = ""
    var teacherPersona: TeacherPersona = .gentle
    var externalAiConsentGranted: Bool = false
    var targetExam: ExamTargetRegion = .national

    init() {}

    init(
        studentName: String = "学習者",
        grade: GradeLevel = .e5,
        difficulty: Difficulty = .basic,
        dailyTargetMinutes: Int = 60,
        dailyProblemCount: Int = 5,
        includeElementaryEnglish: Bool = true,
        subjects: [Subject] = Subject.allCases,
        subjectBalance: SubjectBalanceMode = .even,
        mathStyle: MathStyleMode = .balanced,
        reminderEnabled: Bool = true,
        reminderHour: Int = 17,
        reminderMinute: Int = 0,
        paperSize: PaperSize = .a4,
        schoolName: String = "",
        className: String = "",
        teacherPersona: TeacherPersona = .gentle,
        externalAiConsentGranted: Bool = false,
        targetExam: ExamTargetRegion = .national
    ) {
        self.studentName = studentName
        self.grade = grade
        self.difficulty = difficulty
        self.dailyTargetMinutes = dailyTargetMinutes
        self.dailyProblemCount = dailyProblemCount
        self.includeElementaryEnglish = includeElementaryEnglish
        self.subjects = subjects
        self.subjectBalance = subjectBalance
        self.mathStyle = mathStyle
        self.reminderEnabled = reminderEnabled
        self.reminderHour = reminderHour
        self.reminderMinute = reminderMinute
        self.paperSize = paperSize
        self.schoolName = schoolName
        self.className = className
        self.teacherPersona = teacherPersona
        self.externalAiConsentGranted = externalAiConsentGranted
        self.targetExam = targetExam
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        studentName = try c.decodeIfPresent(String.self, forKey: .studentName) ?? "学習者"
        grade = try c.decodeIfPresent(GradeLevel.self, forKey: .grade) ?? .e5
        difficulty = try c.decodeIfPresent(Difficulty.self, forKey: .difficulty) ?? .basic
        dailyTargetMinutes = try c.decodeIfPresent(Int.self, forKey: .dailyTargetMinutes) ?? 60
        dailyProblemCount = try c.decodeIfPresent(Int.self, forKey: .dailyProblemCount) ?? 5
        includeElementaryEnglish = try c.decodeIfPresent(Bool.self, forKey: .includeElementaryEnglish) ?? true
        subjects = try c.decodeIfPresent([Subject].self, forKey: .subjects) ?? Subject.allCases
        subjectBalance = try c.decodeIfPresent(SubjectBalanceMode.self, forKey: .subjectBalance) ?? .even
        mathStyle = try c.decodeIfPresent(MathStyleMode.self, forKey: .mathStyle) ?? .balanced
        reminderEnabled = try c.decodeIfPresent(Bool.self, forKey: .reminderEnabled) ?? true
        reminderHour = try c.decodeIfPresent(Int.self, forKey: .reminderHour) ?? 17
        reminderMinute = try c.decodeIfPresent(Int.self, forKey: .reminderMinute) ?? 0
        paperSize = try c.decodeIfPresent(PaperSize.self, forKey: .paperSize) ?? .a4
        schoolName = try c.decodeIfPresent(String.self, forKey: .schoolName) ?? ""
        className = try c.decodeIfPresent(String.self, forKey: .className) ?? ""
        teacherPersona = try c.decodeIfPresent(TeacherPersona.self, forKey: .teacherPersona) ?? .gentle
        externalAiConsentGranted = try c.decodeIfPresent(Bool.self, forKey: .externalAiConsentGranted) ?? false
        targetExam = try c.decodeIfPresent(ExamTargetRegion.self, forKey: .targetExam) ?? .national
    }
}

struct ChatMessageItem: Identifiable, Equatable {
    let id = UUID()
    let isUser: Bool
    let text: String
}

enum ConfidenceLevel: String, Codable, CaseIterable, Identifiable {
    case confident = "わかってる！"
    case unsure = "ちょっと不安"
    case unknown = "わからない"
    var id: String { rawValue }
}

struct StepFeedbackItem: Identifiable, Equatable {
    let id = UUID()
    let lineNumber: Int
    let line: String
    let ok: Bool
    let comment: String
}

struct StepTestResultItem: Identifiable, Equatable {
    var id: String { problemId }
    let problemId: String
    let mark: MarkStatus
    let studentAnswerRead: String
    let stepsAnalyzed: [StepFeedbackItem]
    let mistakeTag: MistakeTag?
    let redPenTip: String
    let reason: String
    let understandingDiagnosis: String
}
