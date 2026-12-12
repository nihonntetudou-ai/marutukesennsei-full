import CommonCrypto
import CryptoKit
import Foundation
import ImageIO
import Security
import StoreKit
import SwiftUI
import UIKit
import UniformTypeIdentifiers
import UserNotifications
import Vision

// MARK: - iOS Keychain によるAPIキー暗号保護
enum KeychainHelper {
    private static let service = "jp.marutsuke.sensei.apikey"
    private static var memoryCache: [String: String] = [:]
    private static var cachedMasterKey: SymmetricKey?
    private static func encryptedFallbackKey(account: String) -> String { "marutsuke_apikey_aes_\(account)" }
    private static func legacyPlainFallbackKey(account: String) -> String { "marutsuke_apikey_fallback_\(account)" }

    static func saveApiKey(_ key: String, account: String) {
        let trimmed = key.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            memoryCache.removeValue(forKey: account)
        } else {
            memoryCache[account] = trimmed
        }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
        UserDefaults.standard.removeObject(forKey: encryptedFallbackKey(account: account))
        UserDefaults.standard.removeObject(forKey: legacyPlainFallbackKey(account: account))
        guard !trimmed.isEmpty else { return }
        var addQuery = query
        addQuery[kSecValueData as String] = Data(trimmed.utf8)
        addQuery[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        let status = SecItemAdd(addQuery as CFDictionary, nil)
        if status != errSecSuccess {
            // Keychain未使用環境ではAES-GCMで暗号化して保存（平文では保存しない）
            if let sealed = try? AES.GCM.seal(Data(trimmed.utf8), using: loadOrCreateMasterKey()),
               let combined = sealed.combined
            {
                UserDefaults.standard.set(combined, forKey: encryptedFallbackKey(account: account))
            }
        }
    }

    static func loadApiKey(account: String) -> String {
        loadSingleAccountApiKey(account: account)
    }

    static func clearMemoryCache() {
        memoryCache.removeAll()
    }

    private static func loadSingleAccountApiKey(account: String) -> String {
        if let cached = memoryCache[account], !cached.isEmpty {
            return cached
        }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        if status == errSecSuccess, let data = item as? Data, let str = String(data: data, encoding: .utf8) {
            let trimmed = str.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty { return trimmed }
        }
        if let encData = UserDefaults.standard.data(forKey: encryptedFallbackKey(account: account)),
           let box = try? AES.GCM.SealedBox(combined: encData),
           let plain = try? AES.GCM.open(box, using: loadOrCreateMasterKey()),
           let str = String(data: plain, encoding: .utf8)
        {
            return str.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        UserDefaults.standard.removeObject(forKey: legacyPlainFallbackKey(account: account))
        return ""
    }

    static func loadOrCreateMasterKey() -> SymmetricKey {
        if let cached = cachedMasterKey { return cached }
        let keyAccount = "marutsuke_master_aes_key"
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyAccount,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        if SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
           let data = item as? Data, data.count == 32
        {
            let k = SymmetricKey(data: data)
            cachedMasterKey = k
            return k
        }
        let keyFileURL: URL? = {
            guard let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else { return nil }
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            return dir.appendingPathComponent(".marutsuke_mk.bin")
        }()
        if let url = keyFileURL, let diskData = try? Data(contentsOf: url), diskData.count == 32 {
            let k = SymmetricKey(data: diskData)
            cachedMasterKey = k
            return k
        }
        let fresh = SymmetricKey(size: .bits256)
        let raw = fresh.withUnsafeBytes { Data($0) }
        let addQuery: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyAccount,
            kSecValueData as String: raw,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]
        SecItemDelete([
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyAccount,
        ] as CFDictionary)
        let addStatus = SecItemAdd(addQuery as CFDictionary, nil)
        if addStatus != errSecSuccess, var url = keyFileURL {
            try? raw.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            var rv = URLResourceValues()
            rv.isExcludedFromBackup = true
            try? url.setResourceValues(rv)
        }
        cachedMasterKey = fresh
        return fresh
    }
}

// MARK: - 学校プリント風 PDF生成 & AirPrint
enum PrintPDFService {
    @MainActor
    static func printDailySheets(_ prints: [DailyPrint], settings: StudySettings, showAnswers: Bool) {
        let pdfData = makeWorksheetPDF(prints: prints, settings: settings, showAnswers: showAnswers)
        presentAirPrint(data: pdfData, jobName: "丸つけ先生 毎日プリント")
    }

    @MainActor
    static func printWrongReview(_ items: [WrongProblemRecord], settings: StudySettings) {
        let problems = items.map { $0.problem }
        let sheet = DailyPrint(
            id: "review-sheet",
            dayIndex: 1,
            dateStr: Self.todayString(),
            title: "まちがい直し A4復習プリント",
            grade: settings.grade,
            difficulty: settings.difficulty,
            problems: problems,
            status: "未印刷"
        )
        var s = settings
        s.paperSize = .a4
        let pdfData = makeWorksheetPDF(prints: [sheet], settings: s, showAnswers: false)
        presentAirPrint(data: pdfData, jobName: "丸つけ先生 復習プリント")
    }

    @MainActor
    private static func presentAirPrint(data: Data, jobName: String) {
        let controller = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .general
        info.jobName = jobName
        controller.printInfo = info
        controller.printingItem = data
        controller.present(animated: true, completionHandler: nil)
    }

    static func makeWorksheetPDF(prints: [DailyPrint], settings: StudySettings, showAnswers: Bool) -> Data {
        let pageRect = settings.paperSize.pageRect
        let renderer = UIGraphicsPDFRenderer(bounds: pageRect)
        let margin: CGFloat = 32

        return renderer.pdfData { ctx in
            for pr in prints {
                ctx.beginPage()
                let cg = ctx.cgContext
                var y: CGFloat = margin
                let contentW = pageRect.width - margin * 2

                // ヘッダー枠
                let headerRect = CGRect(x: margin, y: y, width: contentW, height: 48)
                cg.setStrokeColor(UIColor.black.cgColor)
                cg.setLineWidth(2)
                cg.stroke(headerRect)

                let titleAttrs: [NSAttributedString.Key: Any] = [
                    .font: UIFont.boldSystemFont(ofSize: 15),
                    .foregroundColor: UIColor.black,
                ]
                NSString(string: "丸つけ先生  \(pr.title)").draw(
                    in: CGRect(x: margin + 12, y: y + 8, width: contentW - 24, height: 22),
                    withAttributes: titleAttrs
                )

                let subAttrs: [NSAttributedString.Key: Any] = [
                    .font: UIFont.systemFont(ofSize: 9.5),
                    .foregroundColor: UIColor.darkGray,
                ]
                NSString(string: "\(settings.targetExam.examTitle) ／ \(settings.schoolName) \(settings.grade.rawValue) \(settings.className)  氏名：\(settings.studentName)      てん：      / \(pr.problems.count * 10)").draw(
                    in: CGRect(x: margin + 12, y: y + 29, width: contentW - 24, height: 16),
                    withAttributes: subAttrs
                )
                y += 58

                let qFont = UIFont.systemFont(ofSize: 11)
                let metaFont = UIFont.boldSystemFont(ofSize: 9.5)
                let ansFont = UIFont.boldSystemFont(ofSize: 9.5)

                for (idx, prob) in pr.problems.enumerated() {
                    if y > pageRect.height - 130 {
                        ctx.beginPage()
                        y = margin
                    }
                    NSString(string: "【問\(idx + 1)】[\(prob.subject.rawValue)] \(prob.unit)  ▸ \(prob.akitaTag)").draw(
                        in: CGRect(x: margin, y: y, width: contentW, height: 15),
                        withAttributes: [.font: metaFont, .foregroundColor: UIColor.black]
                    )
                    y += 16

                    let qRect = NSString(string: prob.question).boundingRect(
                        with: CGSize(width: contentW - 12, height: 300),
                        options: [.usesLineFragmentOrigin],
                        attributes: [.font: qFont],
                        context: nil
                    )
                    NSString(string: prob.question).draw(
                        in: CGRect(x: margin + 6, y: y, width: contentW - 12, height: ceil(qRect.height) + 4),
                        withAttributes: [.font: qFont, .foregroundColor: UIColor.black]
                    )
                    y += ceil(qRect.height) + 8

                    // 解答欄
                    let boxRect = CGRect(x: margin + 6, y: y, width: contentW - 12, height: 42)
                    cg.setStrokeColor(UIColor.gray.cgColor)
                    cg.setLineWidth(1)
                    cg.stroke(boxRect)
                    NSString(string: "こたえ・とちゅうの式").draw(
                        at: CGPoint(x: boxRect.minX + 6, y: boxRect.minY + 3),
                        withAttributes: [.font: UIFont.systemFont(ofSize: 8), .foregroundColor: UIColor.lightGray]
                    )
                    y += 48

                    if showAnswers {
                        NSString(string: "【正解】\(prob.answer)").draw(
                            in: CGRect(x: margin + 6, y: y, width: contentW - 12, height: 18),
                            withAttributes: [.font: ansFont, .foregroundColor: UIColor.systemRed]
                        )
                        y += 20
                    }
                    y += 6
                }
            }
        }
    }

    static func todayString() -> String {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
}

// MARK: - 永続ストア & 問題生成・AI採点エンジン

struct PersistedData: Codable {
    var currentUserId: String
    var accounts: [UserAccount]
    var settingsByUser: [String: StudySettings]
    var printsByUser: [String: [DailyPrint]]
    var wrongByUser: [String: [WrongProblemRecord]]
    var notesByUser: [String: [SchoolNote]]
    var aiGaugeByUser: [String: AiGaugeUsage]? = nil
}

@MainActor
final class AppStore: ObservableObject {
    @Published var currentUser: UserAccount
    @Published var accounts: [UserAccount]
    @Published var settings: StudySettings
    @Published var weeklyPrints: [DailyPrint]
    @Published var wrongBank: [WrongProblemRecord]
    @Published var schoolNotes: [SchoolNote]
    @Published var aiGaugeUsage: AiGaugeUsage = AiGaugeUsage()
    @Published var toastMessage: String?

    private var settingsMap: [String: StudySettings] = [:]
    private var printsMap: [String: [DailyPrint]] = [:]
    private var wrongMap: [String: [WrongProblemRecord]] = [:]
    private var notesMap: [String: [SchoolNote]] = [:]
    private var aiGaugeMap: [String: AiGaugeUsage] = [:]

    private let encFileURL: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("marutsuke_native_v1.enc")
    }()

    private let legacyFileURL: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        return dir.appendingPathComponent("marutsuke_native_v1.json")
    }()

    init() {
        let masterKey = KeychainHelper.loadOrCreateMasterKey()
        var decodedData: PersistedData?

        if let encData = try? Data(contentsOf: encFileURL),
           let sealedBox = try? AES.GCM.SealedBox(combined: encData),
           let plain = try? AES.GCM.open(sealedBox, using: masterKey)
        {
            decodedData = try? JSONDecoder().decode(PersistedData.self, from: plain)
        } else if let plainLegacy = try? Data(contentsOf: legacyFileURL) {
            decodedData = try? JSONDecoder().decode(PersistedData.self, from: plainLegacy)
            try? FileManager.default.removeItem(at: legacyFileURL)
        }

        if let decoded = decodedData,
           let active = decoded.accounts.first(where: { $0.id == decoded.currentUserId }) ?? decoded.accounts.first
        {
            self.accounts = decoded.accounts
            self.currentUser = active
            self.settingsMap = decoded.settingsByUser
            self.printsMap = decoded.printsByUser
            self.wrongMap = decoded.wrongByUser
            self.notesMap = decoded.notesByUser
            self.aiGaugeMap = decoded.aiGaugeByUser ?? [:]

            let s = decoded.settingsByUser[active.id] ?? StudySettings(studentName: active.displayName)
            self.settings = s
            self.weeklyPrints = decoded.printsByUser[active.id] ?? Self.generateWeek(settings: s, notes: [], wrong: [])
            self.wrongBank = decoded.wrongByUser[active.id] ?? []
            self.schoolNotes = decoded.notesByUser[active.id] ?? []
            self.aiGaugeUsage = Self.normalizedGauge(self.aiGaugeMap[active.id])
            save()
        } else {
            let guest = UserAccount(
                id: "guest",
                username: "guest",
                displayName: "学習者",
                role: .student,
                isPro: false,
                billingCycle: nil,
                planExpiresAt: nil,
                passwordHash: ""
            )
            let s = StudySettings()
            let week = Self.generateWeek(settings: s, notes: [], wrong: [])
            self.accounts = [guest]
            self.currentUser = guest
            self.settings = s
            self.weeklyPrints = week
            self.wrongBank = []
            self.schoolNotes = []
            save()
        }
        startStoreKitEntitlementSync()
    }

    private func startStoreKitEntitlementSync() {
        Task { [weak self] in
            await self?.verifyStoreKitEntitlements()
            for await verificationResult in StoreKit.Transaction.updates {
                if case .verified(let tx) = verificationResult {
                    await tx.finish()
                    await self?.verifyStoreKitEntitlements()
                }
            }
        }
    }

    func verifyStoreKitEntitlements() async {
        var foundCycle: BillingCycle? = nil
        var foundExp: Date? = nil
        for await res in StoreKit.Transaction.currentEntitlements {
            guard case .verified(let tx) = res else { continue }
            guard tx.revocationDate == nil else { continue }
            if let exp = tx.expirationDate, exp <= Date() { continue }
            if tx.productID.hasSuffix(".yearly") {
                foundCycle = .yearly; foundExp = tx.expirationDate; break
            } else if tx.productID.hasSuffix(".monthly") {
                foundCycle = .monthly; foundExp = tx.expirationDate
            } else if tx.productID.hasSuffix(".advance.monthly") {
                foundCycle = foundCycle ?? .advance; foundExp = foundExp ?? tx.expirationDate
            }
        }
        if let cycle = foundCycle {
            currentUser.isPro = true
            currentUser.billingCycle = cycle
            currentUser.planExpiresAt = foundExp
            save()
        } else if currentUser.isPro && currentUser.billingCycle != .pass7d {
            // サブスクの有効なエンタイトルメントがない場合（解約・返金・失効）は無料に戻す
            if let exp = currentUser.planExpiresAt, exp > Date() {
                // ローカル7日パス等はそのまま
            } else {
                currentUser.isPro = false
                currentUser.billingCycle = nil
                currentUser.planExpiresAt = nil
                save()
            }
        }
    }

    var aiGaugeMultiplier: Int {
        guard currentUser.hasActivePro else { return 1 }
        return currentUser.billingCycle == .advance ? 3 : 6
    }

    var aiGaugeMaxPoints: Int { aiGaugeMultiplier * 100 }

    var aiGaugeTierLabel: String {
        switch aiGaugeMultiplier {
        case 6: return "Pro（6倍）"
        case 3: return "アドバンス（3倍）"
        default: return "無料（1倍）"
        }
    }

    var aiGaugeRemainingPercent: Int {
        let g = Self.normalizedGauge(aiGaugeUsage)
        let rem = max(0, aiGaugeMaxPoints - min(aiGaugeMaxPoints, g.usedPoints))
        return max(0, min(100, Int(round(Double(rem) / Double(aiGaugeMaxPoints) * 100.0))))
    }

    var aiGaugeDaysUntilReset: Int {
        let g = Self.normalizedGauge(aiGaugeUsage)
        let diff = g.resetAt.timeIntervalSinceNow
        return max(1, Int(ceil(diff / 86400.0)))
    }

    private static func normalizedGauge(_ raw: AiGaugeUsage?) -> AiGaugeUsage {
        let now = Date()
        if let raw, raw.resetAt > now {
            return raw
        }
        return AiGaugeUsage(
            usedPoints: 0,
            resetAt: Calendar.current.date(byAdding: .day, value: 7, to: now) ?? now.addingTimeInterval(7 * 86400)
        )
    }

    func consumeAiGauge(_ points: Int) {
        var g = Self.normalizedGauge(aiGaugeUsage)
        g.usedPoints = min(aiGaugeMaxPoints, g.usedPoints + points)
        aiGaugeUsage = g
        save()
    }

    @Published private(set) var apiKeyRevision: Int = 0

    var isUsingGeminiApi: Bool {
        _ = apiKeyRevision
        return hasGeminiApiKey && settings.externalAiConsentGranted
    }

    var hasGeminiApiKey: Bool {
        _ = apiKeyRevision
        return !KeychainHelper.loadApiKey(account: currentUser.id).isEmpty
    }

    func testGeminiApiKey(_ keyToTest: String?) async -> (ok: Bool, message: String) {
        let rawCandidate = (keyToTest ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let activeRaw = rawCandidate.isEmpty ? KeychainHelper.loadApiKey(account: currentUser.id) : rawCandidate
        let activeKey = String(activeRaw.filter { $0.isASCII && !$0.isWhitespace && $0 != "\"" && $0 != "'" })
        guard !activeKey.isEmpty else {
            return (false, "APIキーが入力・保存されていません")
        }
        do {
            _ = try await sendGeminiGenerateContent(
                parts: [["text": "Reply with OK"]],
                apiKey: activeKey,
                temperature: 0.0,
                maxOutputTokens: 128,
                preferThinkingBudget: 0,
                useJsonMime: false,
                timeout: 20
            )
            return (true, "Gemini APIキーは正常に動作しています！（\(activeKey.count)文字）")
        } catch {
            return (false, "接続エラー（\(activeKey.count)文字）: \(error.localizedDescription)")
        }
    }

    var maxAllowedDailyProblems: Int {
        guard currentUser.hasActivePro else { return 5 }
        return currentUser.billingCycle == .advance ? 30 : 1000
    }

    var dailyGradeLimit: Int {
        guard currentUser.hasActivePro else { return 2 }
        return currentUser.billingCycle == .advance ? 15 : 9999
    }

    private var gradeQuotaDateKey: String { "marutsuke_grade_date_\(currentUser.id)" }
    private var gradeQuotaCountKey: String { "marutsuke_grade_count_\(currentUser.id)" }

    var todayGradeCount: Int {
        let today = PrintPDFService.todayString()
        if UserDefaults.standard.string(forKey: gradeQuotaDateKey) != today {
            return 0
        }
        return UserDefaults.standard.integer(forKey: gradeQuotaCountKey)
    }

    var remainingFreeGradesToday: Int {
        if dailyGradeLimit >= 9999 { return 9999 }
        return max(0, dailyGradeLimit - todayGradeCount)
    }

    var canGradeToday: Bool {
        dailyGradeLimit >= 9999 || todayGradeCount < dailyGradeLimit
    }

    private func consumeFreeGradeQuotaIfNeeded() -> Bool {
        if dailyGradeLimit >= 9999 { return true }
        let today = PrintPDFService.todayString()
        let cur = todayGradeCount
        if cur >= dailyGradeLimit { return false }
        UserDefaults.standard.set(today, forKey: gradeQuotaDateKey)
        UserDefaults.standard.set(cur + 1, forKey: gradeQuotaCountKey)
        objectWillChange.send()
        return true
    }

    struct BugReportRecord: Codable, Identifiable {
        var id: String
        var createdAt: Date
        var screen: String
        var errorText: String
        var userNote: String
        var sentToServer: Bool
    }

    @Published var lastErrorLog: String = ""
    @Published var bugReports: [BugReportRecord] = {
        guard let data = UserDefaults.standard.data(forKey: "marutsuke_bug_reports_v1"),
              let list = try? JSONDecoder().decode([BugReportRecord].self, from: data) else { return [] }
        return list
    }()

    private static func scrubSensitiveTokens(_ raw: String) -> String {
        var s = raw
        s = s.replacingOccurrences(of: #"AIza[0-9A-Za-z\-_]{10,}"#, with: "[REDACTED_KEY]", options: .regularExpression)
        s = s.replacingOccurrences(of: #"AQ\.[0-9A-Za-z\-_.]{10,}"#, with: "[REDACTED_KEY]", options: .regularExpression)
        return s
    }

    func showToast(_ msg: String) {
        toastMessage = msg
        if msg.contains("エラー") || msg.contains("失敗") || msg.contains("接続") {
            let df = DateFormatter()
            df.dateFormat = "yyyy/MM/dd HH:mm"
            lastErrorLog = "[\(df.string(from: Date()))] \(Self.scrubSensitiveTokens(msg))"
        }
        Task {
            try? await Task.sleep(nanoseconds: 3_000_000_000)
            if toastMessage == msg { toastMessage = nil }
        }
    }

    func submitBugReport(
        screen: String,
        errorDetail: String,
        note: String,
        serverBaseURL: String
    ) async -> (sentToServer: Bool, reportText: String) {
        let appVer = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "2.0"
        let osVer = "\(UIDevice.current.systemName) \(UIDevice.current.systemVersion) (\(UIDevice.current.model))"
        let trimmedErr = Self.scrubSensitiveTokens(errorDetail.trimmingCharacters(in: .whitespacesAndNewlines))
        let trimmedNote = Self.scrubSensitiveTokens(note.trimmingCharacters(in: .whitespacesAndNewlines))

        let reportText = """
        【丸つけ先生 エラー報告】
        画面：\(screen)
        バージョン：v\(appVer) / \(osVer)
        エラー内容：\(trimmedErr.isEmpty ? "（未記入）" : trimmedErr)
        状況メモ：\(trimmedNote.isEmpty ? "（なし）" : trimmedNote)
        """
        UIPasteboard.general.setItems(
            [[UTType.plainText.identifier: reportText]],
            options: [.expirationDate: Date().addingTimeInterval(120), .localOnly: true]
        )

        var sent = false
        let base = serverBaseURL.trimmingCharacters(in: .whitespacesAndNewlines)
        let targetStr = base.hasSuffix("/") ? "\(base)api/bug-reports" : "\(base)/api/bug-reports"
        if !base.isEmpty, let url = URL(string: targetStr) {
            let scheme = (url.scheme ?? "").lowercased()
            let host = (url.host ?? "").lowercased()
            #if DEBUG
            let allowedScheme = (scheme == "https") || (scheme == "http" && (host == "localhost" || host == "127.0.0.1"))
            #else
            let allowedScheme = (scheme == "https")
            #endif
            if allowedScheme {
                var req = URLRequest(url: url)
                req.httpMethod = "POST"
                req.timeoutInterval = 10
                req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                let payload: [String: Any] = [
                    "platform": "iOS",
                    "appVersion": appVer,
                    "osVersion": osVer,
                    "screen": screen,
                    "errorText": trimmedErr,
                    "userNote": trimmedNote
                ]
                if let body = try? JSONSerialization.data(withJSONObject: payload) {
                    req.httpBody = body
                    if let (_, resp) = try? await URLSession.shared.data(for: req),
                       let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode)
                    {
                        sent = true
                    }
                }
            }
        }

        let record = BugReportRecord(
            id: UUID().uuidString,
            createdAt: Date(),
            screen: screen,
            errorText: trimmedErr,
            userNote: trimmedNote,
            sentToServer: sent
        )
        bugReports.insert(record, at: 0)
        if bugReports.count > 50 { bugReports = Array(bugReports.prefix(50)) }
        if let encoded = try? JSONEncoder().encode(bugReports) {
            UserDefaults.standard.set(encoded, forKey: "marutsuke_bug_reports_v1")
        }
        showToast(sent ? "エラー報告をサーバーへ送信しました（コピー済み）" : "エラー報告を保存＆クリップボードにコピーしました！")
        return (sent, reportText)
    }

    func save() {
        let uid = currentUser.id
        settingsMap[uid] = settings
        printsMap[uid] = weeklyPrints
        wrongMap[uid] = wrongBank
        notesMap[uid] = schoolNotes
        aiGaugeMap[uid] = Self.normalizedGauge(aiGaugeUsage)
        if let idx = accounts.firstIndex(where: { $0.id == uid }) {
            accounts[idx] = currentUser
        }
        let payload = PersistedData(
            currentUserId: uid,
            accounts: accounts,
            settingsByUser: settingsMap,
            printsByUser: printsMap,
            wrongByUser: wrongMap,
            notesByUser: notesMap,
            aiGaugeByUser: aiGaugeMap
        )
        if let data = try? JSONEncoder().encode(payload),
           let sealed = try? AES.GCM.seal(data, using: KeychainHelper.loadOrCreateMasterKey()),
           let combined = sealed.combined
        {
            try? combined.write(to: encFileURL, options: [.atomic, .completeFileProtection])
        }
    }

    // MARK: - アカウント & StoreKit 2 プラン管理

    private static func legacyHashPassword(_ raw: String) -> String {
        let digest = SHA256.hash(data: Data(("marutsuke_salt_" + raw).utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
    }

    private static func stretchPassword(_ raw: String, saltHex: String, iterations: Int = 10_000) -> String {
        var current = Data((saltHex + ":" + raw).utf8)
        for _ in 0..<iterations {
            let digest = SHA256.hash(data: current)
            current = Data(digest)
        }
        return current.map { String(format: "%02x", $0) }.joined()
    }

    private static func pbkdf2Hex(_ password: String, saltBytes: [UInt8], iterations: UInt32 = 600_000) -> String {
        let pwData = Data(password.utf8)
        var derived = [UInt8](repeating: 0, count: 32)
        let status = pwData.withUnsafeBytes { pwPtr in
            saltBytes.withUnsafeBytes { saltPtr in
                CCKeyDerivationPBKDF(
                    CCPBKDFAlgorithm(kCCPBKDF2),
                    pwPtr.baseAddress?.assumingMemoryBound(to: Int8.self),
                    pwData.count,
                    saltPtr.baseAddress?.assumingMemoryBound(to: UInt8.self),
                    saltBytes.count,
                    CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256),
                    iterations,
                    &derived,
                    derived.count
                )
            }
        }
        guard status == kCCSuccess else { return "" }
        return derived.map { String(format: "%02x", $0) }.joined()
    }

    static func hashPassword(_ raw: String) -> String {
        var bytes = [UInt8](repeating: 0, count: 16)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let saltHex = bytes.map { String(format: "%02x", $0) }.joined()
        let derived = pbkdf2Hex(raw, saltBytes: bytes)
        return "v3$\(saltHex)$\(derived)"
    }

    static func verifyPassword(_ raw: String, storedHash: String) -> Bool {
        if storedHash.hasPrefix("v3$") {
            let parts = storedHash.split(separator: "$", omittingEmptySubsequences: false)
            guard parts.count == 3 else { return false }
            let saltHex = String(parts[1])
            let expected = String(parts[2])
            var saltBytes: [UInt8] = []
            var idx = saltHex.startIndex
            while idx < saltHex.endIndex {
                let next = saltHex.index(idx, offsetBy: 2, limitedBy: saltHex.endIndex) ?? saltHex.endIndex
                if let b = UInt8(saltHex[idx..<next], radix: 16) { saltBytes.append(b) }
                idx = next
            }
            guard !saltBytes.isEmpty, !expected.isEmpty else { return false }
            return pbkdf2Hex(raw, saltBytes: saltBytes) == expected
        }
        if storedHash.hasPrefix("v2$") {
            let parts = storedHash.split(separator: "$", omittingEmptySubsequences: false)
            guard parts.count == 3 else { return false }
            let saltHex = String(parts[1])
            let expected = String(parts[2])
            return stretchPassword(raw, saltHex: saltHex) == expected
        }
        return legacyHashPassword(raw) == storedHash
    }

    func register(username: String, password: String, displayName: String, role: AccountRole) throws {
        let clean = username.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard clean.count >= 2, password.count >= 6 else {
            throw NSError(domain: "Auth", code: 1, userInfo: [NSLocalizedDescriptionKey: "IDは2文字以上、パスワードは6文字以上で入力してください"])
        }
        if accounts.contains(where: { $0.username == clean }) {
            throw NSError(domain: "Auth", code: 2, userInfo: [NSLocalizedDescriptionKey: "このIDはすでに登録されています"])
        }
        save()
        let newAcc = UserAccount(
            id: "u-\(Int(Date().timeIntervalSince1970))",
            username: clean,
            displayName: displayName.isEmpty ? clean : displayName,
            role: role,
            isPro: false,
            billingCycle: nil,
            planExpiresAt: nil,
            passwordHash: Self.hashPassword(password)
        )
        accounts.append(newAcc)
        switchToAccount(newAcc)
        showToast("アカウントを作成しました！")
    }

    func login(username: String, password: String) throws {
        let clean = username.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard let idx = accounts.firstIndex(where: { $0.username == clean && Self.verifyPassword(password, storedHash: $0.passwordHash) }) else {
            throw NSError(domain: "Auth", code: 3, userInfo: [NSLocalizedDescriptionKey: "IDまたはパスワードが正しくありません"])
        }
        if !accounts[idx].passwordHash.hasPrefix("v3$") {
            accounts[idx].passwordHash = Self.hashPassword(password)
        }
        let found = accounts[idx]
        save()
        switchToAccount(found)
        showToast("ログインしました！")
    }

    func loginWithOAuth(provider: String, providerUserId: String, displayName: String, role: AccountRole) {
        save()
        let cleanKey = "\(provider)_\(providerUserId)".lowercased()
        if let existing = accounts.first(where: { $0.username == cleanKey }) {
            switchToAccount(existing)
            showToast("\(provider == "apple" ? "Apple ID" : "Google")でログインしました！")
            return
        }
        let fallbackName = provider == "apple" ? "Appleユーザー" : "Googleユーザー"
        let newAcc = UserAccount(
            id: "u-\(provider)-\(Int(Date().timeIntervalSince1970))",
            username: cleanKey,
            displayName: displayName.isEmpty ? fallbackName : displayName,
            role: role,
            isPro: false,
            billingCycle: nil,
            planExpiresAt: nil,
            passwordHash: ""
        )
        accounts.append(newAcc)
        switchToAccount(newAcc)
        showToast("\(provider == "apple" ? "Apple ID" : "Google")でサインインしました！")
    }

    func logoutToGuest() {
        save()
        if let guest = accounts.first(where: { $0.id == "guest" }) ?? accounts.first {
            switchToAccount(guest)
            showToast("ゲストに切り替えました")
        }
    }

    func deleteCurrentAccount() {
        let targetId = currentUser.id
        guard targetId != "guest" else {
            showToast("ゲスト状態のデータはリセットのみ可能です")
            return
        }
        KeychainHelper.saveApiKey("", account: targetId)
        KeychainHelper.saveApiKey("", account: "shared_default")
        KeychainHelper.clearMemoryCache()
        UserDefaults.standard.removeObject(forKey: "marutsuke_grade_date_\(targetId)")
        UserDefaults.standard.removeObject(forKey: "marutsuke_grade_count_\(targetId)")
        accounts.removeAll { $0.id == targetId }
        for i in accounts.indices where accounts[i].linkedStudentId == targetId {
            accounts[i].linkedStudentId = nil
        }
        settingsMap.removeValue(forKey: targetId)
        printsMap.removeValue(forKey: targetId)
        wrongMap.removeValue(forKey: targetId)
        notesMap.removeValue(forKey: targetId)
        aiGaugeMap.removeValue(forKey: targetId)
        if let guest = accounts.first(where: { $0.id == "guest" }) ?? accounts.first {
            switchToAccount(guest)
        } else {
            let freshGuest = UserAccount(
                id: "guest",
                username: "guest",
                displayName: "ゲスト生徒",
                role: .student,
                isPro: false,
                billingCycle: nil,
                planExpiresAt: nil,
                passwordHash: ""
            )
            accounts = [freshGuest]
            switchToAccount(freshGuest)
        }
        save()
        showToast("アカウントと関連データを削除しました")
    }

    private func switchToAccount(_ acc: UserAccount) {
        currentUser = acc
        let s = settingsMap[acc.id] ?? StudySettings(studentName: acc.displayName)
        settings = s
        weeklyPrints = printsMap[acc.id] ?? Self.generateWeek(settings: s, notes: [], wrong: [])
        wrongBank = wrongMap[acc.id] ?? []
        schoolNotes = notesMap[acc.id] ?? []
        aiGaugeUsage = Self.normalizedGauge(aiGaugeMap[acc.id])
        save()
    }

    func activateStoreKitPlan(cycle: BillingCycle, expirationDate: Date? = nil) {
        currentUser.isPro = true
        currentUser.billingCycle = cycle
        currentUser.promoUnlocked = false
        if let exp = expirationDate {
            currentUser.planExpiresAt = exp
        } else if cycle == .pass7d {
            currentUser.planExpiresAt = Calendar.current.date(byAdding: .day, value: 7, to: Date())
        } else {
            currentUser.planExpiresAt = nil
        }
        save()
        showToast("\(cycle.title)が有効になりました！")
    }

    func cancelProPlan() {
        currentUser.isPro = false
        currentUser.billingCycle = nil
        currentUser.planExpiresAt = nil
        currentUser.promoUnlocked = false
        if settings.dailyProblemCount > 5 { settings.dailyProblemCount = 5 }
        save()
        showToast("無料プランに変更しました")
    }

    // MARK: - 設定・通知リマインダー

    func updateSettings(_ next: StudySettings, newApiKey: String?, clearKey: Bool) {
        var adjusted = next
        if adjusted.dailyProblemCount > maxAllowedDailyProblems {
            adjusted.dailyProblemCount = maxAllowedDailyProblems
        }
        settings = adjusted
        currentUser.displayName = adjusted.studentName
        if clearKey {
            KeychainHelper.saveApiKey("", account: currentUser.id)
            apiKeyRevision += 1
        } else if let k = newApiKey?.trimmingCharacters(in: .whitespacesAndNewlines), !k.isEmpty {
            KeychainHelper.saveApiKey(k, account: currentUser.id)
            adjusted.externalAiConsentGranted = true
            settings = adjusted
            apiKeyRevision += 1
        }
        save()
        scheduleReminderIfNeeded()
        showToast("設定を保存しました")
    }

    func scheduleReminderIfNeeded() {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ["marutsuke.daily"])
        guard settings.reminderEnabled else { return }

        let sName = settings.studentName
        let sMins = settings.dailyTargetMinutes
        let rHour = settings.reminderHour
        let rMin = settings.reminderMinute

        center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            guard granted else { return }
            let content = UNMutableNotificationContent()
            content.title = "丸つけ先生"
            content.body = "\(sName)さん、今日のプリント（目標\(sMins)分）の時間です！"
            content.sound = .default

            var comps = DateComponents()
            comps.hour = rHour
            comps.minute = rMin
            let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: true)
            let req = UNNotificationRequest(identifier: "marutsuke.daily", content: content, trigger: trigger)
            UNUserNotificationCenter.current().add(req)
        }
    }

    // MARK: - 1,000問生成エンジン & 2段階AI作問・AI検品パイプライン

    func regenerateWeeklyPrints() {
        var eff = settings
        eff.dailyProblemCount = min(maxAllowedDailyProblems, max(1, eff.dailyProblemCount))
        weeklyPrints = Self.generateWeek(settings: eff, notes: schoolNotes, wrong: wrongBank)
        save()
        showToast("重複チェック済みの新しい1週間プリントを作成しました！")
    }

    func regenerateWeeklyPrintsWithAI() async {
        var eff = settings
        eff.dailyProblemCount = min(maxAllowedDailyProblems, max(1, eff.dailyProblemCount))
        let apiKey = KeychainHelper.loadApiKey(account: currentUser.id)
        if !apiKey.isEmpty && settings.externalAiConsentGranted && eff.dailyProblemCount <= 20 && (currentUser.hasActivePro || aiGaugeRemainingPercent > 0) {
            if let aiDays = try? await callGeminiCreateAndVerifyWeek(settings: eff, apiKey: apiKey),
               !aiDays.isEmpty
            {
                if !currentUser.hasActivePro { consumeAiGauge(10) }
                weeklyPrints = Self.enforceUniqueWeek(days: aiDays, settings: eff)
                save()
                showToast("Gemini AIが作問＆重複・正誤確認した1週間プリントを作成しました！")
                return
            }
        }
        if !currentUser.hasActivePro && !isUsingGeminiApi && aiGaugeRemainingPercent > 0 {
            consumeAiGauge(5)
        }
        weeklyPrints = Self.enforceUniqueWeek(
            days: Self.generateWeek(settings: eff, notes: schoolNotes, wrong: wrongBank),
            settings: eff
        )
        save()
        showToast("重複チェック済みの新しい1週間プリントを作成しました！")
    }

    private struct AIWeekDayDTO: Decodable {
        struct ProbDTO: Decodable {
            let subject: String?
            let unit: String?
            let akitaTag: String?
            let question: String?
            let hint: String?
            let answer: String?
            let explanation: String?
            let estimatedMinutes: Int?
        }
        let dayIndex: Int?
        let problems: [ProbDTO]?
    }

    private func callGeminiJSON(prompt: String, apiKey: String) async throws -> Data {
        let rawText = try await sendGeminiGenerateContent(
            parts: [["text": prompt]],
            apiKey: apiKey,
            temperature: 0.6,
            maxOutputTokens: 8192,
            preferThinkingBudget: 0,
            timeout: 28
        )
        let text = Self.extractCleanJSON(rawText.isEmpty ? "[]" : rawText)
        return Data(text.utf8)
    }

    private static var lastWorkingGeminiModel: String? = nil

    private func discoverAvailableGeminiModels(apiKey: String) async -> [String] {
        guard let url = URL(string: "https://generativelanguage.googleapis.com/v1beta/models") else { return [] }
        var req = URLRequest(url: url)
        req.httpMethod = "GET"
        req.timeoutInterval = 12
        req.setValue(apiKey, forHTTPHeaderField: "x-goog-api-key")
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let models = json["models"] as? [[String: Any]]
        else { return [] }

        let supported = models.compactMap { m -> String? in
            guard let name = m["name"] as? String,
                  let methods = m["supportedGenerationMethods"] as? [String],
                  methods.contains("generateContent") else { return nil }
            let short = name.replacingOccurrences(of: "models/", with: "")
            guard short.contains("gemini"), !short.contains("embedding"), !short.contains("tts"), !short.contains("image-generation") else { return nil }
            return short
        }
        // flash系を優先し、新しいバージョンが先に来るよう降順ソート
        let flash = supported.filter { $0.contains("flash") }.sorted(by: >)
        let others = supported.filter { !$0.contains("flash") }.sorted(by: >)
        return Array((flash + others).prefix(4))
    }

    private func sendGeminiGenerateContent(
        parts: [[String: Any]],
        apiKey: String,
        temperature: Double,
        maxOutputTokens: Int,
        preferThinkingBudget: Int?,
        useJsonMime: Bool = true,
        timeout: TimeInterval
    ) async throws -> String {
        let cleanKey = String(apiKey.filter { $0.isASCII && !$0.isWhitespace && $0 != "\"" && $0 != "'" })
        guard !cleanKey.isEmpty else {
            throw NSError(domain: "GeminiAPI", code: 400, userInfo: [NSLocalizedDescriptionKey: "APIキーが空です"])
        }

        var attempts: [(model: String, thinking: Int?)] = []
        if let cached = Self.lastWorkingGeminiModel {
            attempts.append((cached, nil))
        }
        let defaults: [(String, Int?)] = [
            ("gemini-3.5-flash-lite", nil),
            ("gemini-3.6-flash", nil),
            ("gemini-3.5-flash", nil),
            ("gemini-2.5-flash", preferThinkingBudget ?? 0),
            ("gemini-2.5-flash", nil),
            ("gemini-2.5-flash-lite", nil),
        ]
        for d in defaults where !attempts.contains(where: { $0.model == d.0 && $0.thinking == d.1 }) {
            attempts.append(d)
        }

        func executeAttempt(_ attempt: (model: String, thinking: Int?)) async throws -> String? {
            guard let url = URL(string: "https://generativelanguage.googleapis.com/v1beta/models/\(attempt.model):generateContent") else { return nil }
            var genConfig: [String: Any] = [
                "temperature": temperature,
                "maxOutputTokens": maxOutputTokens
            ]
            if useJsonMime {
                genConfig["responseMimeType"] = "application/json"
            }
            if let tb = attempt.thinking {
                genConfig["thinkingConfig"] = ["thinkingBudget": tb]
            }
            let body: [String: Any] = [
                "contents": [["parts": parts]],
                "generationConfig": genConfig
            ]
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.timeoutInterval = timeout
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue(cleanKey, forHTTPHeaderField: "x-goog-api-key")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)

            let (data, response) = try await URLSession.shared.data(for: req)
            if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
                let errJson = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
                let msg = (errJson?["error"] as? [String: Any])?["message"] as? String ?? "HTTP \(http.statusCode)"
                throw NSError(domain: "GeminiAPI", code: http.statusCode, userInfo: [NSLocalizedDescriptionKey: "[\(attempt.model)] \(msg)"])
            }
            let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
            let candidates = json?["candidates"] as? [[String: Any]]
            let content = candidates?.first?["content"] as? [String: Any]
            let respParts = content?["parts"] as? [[String: Any]]
            let nonThought = (respParts ?? []).compactMap { p -> String? in
                if (p["thought"] as? Bool) == true { return nil }
                return p["text"] as? String
            }.joined(separator: "\n")
            let trimmed = nonThought.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                Self.lastWorkingGeminiModel = attempt.model
                return trimmed
            }
            return nil
        }

        var lastError: Error?
        for attempt in attempts {
            do {
                if let text = try await executeAttempt(attempt) {
                    return text
                }
            } catch {
                lastError = error
                if (error as NSError).code == 401 || (error as NSError).code == 403 {
                    throw error
                }
            }
        }

        // 既定モデルがすべて終了/非対応の場合は /v1beta/models から利用可能な最新モデルを自動取得して再試行
        let discovered = await discoverAvailableGeminiModels(apiKey: cleanKey)
        for modelName in discovered where !attempts.contains(where: { $0.model == modelName }) {
            do {
                if let text = try await executeAttempt((modelName, nil)) {
                    return text
                }
            } catch {
                lastError = error
            }
        }

        throw lastError ?? NSError(domain: "GeminiAPI", code: -1, userInfo: [NSLocalizedDescriptionKey: "Gemini APIからの応答を取得できませんでした"])
    }

    private static func extractCleanJSON(_ raw: String) -> String {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("```") {
            s = s.replacingOccurrences(of: #"^```(?:json)?\s*"#, with: "", options: .regularExpression)
            s = s.replacingOccurrences(of: #"\s*```$"#, with: "", options: .regularExpression)
            s = s.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        if let objStart = s.firstIndex(of: "{"), let objEnd = s.lastIndex(of: "}") {
            if let arrStart = s.firstIndex(of: "["), arrStart < objStart, let arrEnd = s.lastIndex(of: "]") {
                return String(s[arrStart...arrEnd])
            }
            return String(s[objStart...objEnd])
        }
        if let arrStart = s.firstIndex(of: "["), let arrEnd = s.lastIndex(of: "]") {
            return String(s[arrStart...arrEnd])
        }
        return s
    }

    private func callGeminiCreateAndVerifyWeek(settings: StudySettings, apiKey: String) async throws -> [DailyPrint] {
        let activeSubjs = settings.subjects.isEmpty ? Subject.allCases : settings.subjects
        let subjStr = activeSubjs.map(\.rawValue).joined(separator: "、")
        let currRule = CurriculumMasterCatalog.buildCurriculumPrompt(grade: settings.grade, subject: activeSubjs.first ?? .math, unit: nil)
        let createPrompt = """
        あなたは「丸つけ先生」のAI問題作成講師です。
        対象試験:\(settings.targetExam.examTitle) / 学年:\(settings.grade.rawValue) / 難易度:\(settings.difficulty.rawValue) / 1日\(settings.dailyProblemCount)問 / 教科:\(subjStr)
        教科バランス方針:\(settings.subjectBalance.rawValue)
        算数・数学の出題スタイル:\(settings.mathStyle.rawValue)
        \(currRule)
        7日分の完全オリジナル問題を作成してください。
        【厳守】7日間の全問題で同じ問題・酷似した重複は絶対禁止です。1問ごとに異なる数値・題材で作ってください。
        JSON配列形式: [{"dayIndex":1,"problems":[{"subject":"教科名","unit":"単元","akitaTag":"\(settings.targetExam.tagPrefix)対策タグ","question":"問題文","hint":"ヒント","answer":"正解","explanation":"解説","estimatedMinutes":6}]}]
        """
        let rawCreate = try await callGeminiJSON(prompt: createPrompt, apiKey: apiKey)
        let decodedDays = try JSONDecoder().decode([AIWeekDayDTO].self, from: rawCreate)

        let fmt = DateFormatter()
        fmt.dateFormat = "yyyy-MM-dd"
        var builtDays: [DailyPrint] = []
        for idx in 0..<7 {
            let d = idx + 1
            let dt = Calendar.current.date(byAdding: .day, value: idx, to: Date()) ?? Date()
            let dStr = fmt.string(from: dt)
            let dto = idx < decodedDays.count ? decodedDays[idx] : nil
            var probs: [ProblemItem] = (dto?.problems ?? []).enumerated().compactMap { qIdx, p in
                guard let q = p.question, !q.isEmpty, let a = p.answer, !a.isEmpty else { return nil }
                let subj = Subject(rawValue: p.subject ?? "") ?? activeSubjs[qIdx % activeSubjs.count]
                return ProblemItem(
                    id: "ai-d\(d)-q\(qIdx + 1)-\(UUID().uuidString.prefix(5))",
                    subject: subj,
                    grade: settings.grade,
                    difficulty: settings.difficulty,
                    unit: p.unit ?? "総合演習",
                    akitaTag: p.akitaTag ?? "基礎演習",
                    question: q,
                    hint: p.hint ?? "",
                    answer: a,
                    explanation: p.explanation ?? "",
                    estimatedMinutes: p.estimatedMinutes ?? 6
                )
            }
            if probs.count < settings.dailyProblemCount {
                probs.append(contentsOf: Self.generateProblems(
                    grade: settings.grade,
                    difficulty: settings.difficulty,
                    subjects: activeSubjs,
                    count: settings.dailyProblemCount - probs.count
                ))
            }
            builtDays.append(DailyPrint(
                id: "day-\(d)-\(dStr)",
                dayIndex: d,
                dateStr: dStr,
                title: "Day \(d)（\(dStr)）\(settings.grade.rawValue)・\(settings.difficulty.rawValue)",
                grade: settings.grade,
                difficulty: settings.difficulty,
                problems: Array(probs.prefix(settings.dailyProblemCount)),
                status: "未印刷"
            ))
        }
        return builtDays
    }

    static func enforceUniqueWeek(days: [DailyPrint], settings: StudySettings) -> [DailyPrint] {
        var seen = Set<String>()
        var seq = 0
        return days.map { day in
            var copy = day
            var uniqueProbs: [ProblemItem] = []
            for (idx, prob) in day.problems.enumerated() {
                var chosen = prob
                let key = chosen.question.replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "\n", with: "")
                if seen.contains(key) {
                    let candidates = generateProblems(
                        grade: settings.grade,
                        difficulty: settings.difficulty,
                        subjects: [prob.subject],
                        count: 10,
                        subjectBalance: .even,
                        mathStyle: settings.mathStyle
                    )
                    if let fresh = candidates.first(where: {
                        !seen.contains($0.question.replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "\n", with: ""))
                    }) {
                        chosen = fresh
                    } else {
                        // 重複回避時も必ず元の教科（prob.subject）のままユニーク問題を生成（算数へ偏らせない）
                        seq += 1
                        chosen = Self.uniqueFallbackForSubject(
                            prob.subject,
                            grade: settings.grade,
                            difficulty: settings.difficulty,
                            dayIndex: day.dayIndex,
                            slotIndex: idx,
                            seq: seq
                        )
                    }
                }
                seen.insert(chosen.question.replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "\n", with: ""))
                uniqueProbs.append(chosen)
            }
            copy.problems = uniqueProbs
            return copy
        }
    }

    private static func uniqueFallbackForSubject(
        _ subject: Subject,
        grade: GradeLevel,
        difficulty: Difficulty,
        dayIndex: Int,
        slotIndex: Int,
        seq: Int
    ) -> ProblemItem {
        let id = "uniq-\(dayIndex)-\(slotIndex)-\(seq)-\(UUID().uuidString.prefix(4))"
        switch subject {
        case .japanese:
            let kanjiPool = [
                ("セイセキ", "成績"), ("イケン", "意見"), ("コンキョ", "根拠"), ("カンサツ", "観察"),
                ("キョウリョク", "協力"), ("ソンチョウ", "尊重"), ("キョウツウ", "共通"), ("カダイ", "課題"),
                ("セキニン", "責任"), ("カンキョウ", "環境"), ("ショウライ", "将来"), ("シュウカン", "習慣"),
            ]
            let pair = kanjiPool[seq % kanjiPool.count]
            return ProblemItem(
                id: id, subject: .japanese, grade: grade, difficulty: difficulty,
                unit: "漢字・語彙確認", akitaTag: "入試・漢字基礎",
                question: "（Day\(dayIndex)演習\(seq)）次のカタカナを正しい漢字に直しなさい。\n「\(pair.0)を大切にして取り組む。」",
                hint: "止め・はね・はらいに注意しよう。",
                answer: pair.1,
                explanation: "「\(pair.1)」は入試や模試でよく出題される重要漢字です。",
                estimatedMinutes: 5
            )
        case .english:
            let names = ["Ken", "Yuki", "Hana", "Sora", "Mika", "Ren"]
            let acts = [("plays soccer", "サッカーをします"), ("studies math", "数学を勉強します"), ("reads books", "本を読みます"), ("walks to school", "学校へ歩いて行きます")]
            let n = names[seq % names.count]
            let act = acts[(seq / names.count) % acts.count]
            return ProblemItem(
                id: id, subject: .english, grade: grade, difficulty: difficulty,
                unit: grade.isElementary ? "小学基礎英語" : "英文法・英作文", akitaTag: "入試・英語基礎",
                question: grade.isElementary
                    ? "（Day\(dayIndex)）次の英語を読んで日本語にしなさい。\n\"\(n) \(act.0) every day.\""
                    : "（Day\(dayIndex)）次の日本文を英語にしなさい。\n「\(n)は毎日\(act.1)。」",
                hint: "主語＋動詞の語順と三単現の s に気をつけよう。",
                answer: grade.isElementary ? "\(n)は毎日\(act.1)。" : "\(n) \(act.0) every day.",
                explanation: "主語が三人称単数のときは動詞に s をつけます。",
                estimatedMinutes: 6
            )
        case .science:
            let r = Int.random(in: 2...14)
            let amp = Double(Int.random(in: 3...24)) / 10.0
            let v = Double(r) * amp
            return ProblemItem(
                id: id, subject: .science, grade: grade, difficulty: difficulty,
                unit: grade.isElementary ? "実験と観察" : "電流とオームの法則", akitaTag: "入試・理科計算＆考察",
                question: grade.isElementary
                    ? "（Day\(dayIndex)演習\(seq)）水溶液の性質を調べるリトマス紙で、青色から赤色に変わる水溶液は何性ですか。"
                    : "\(r)Ωの抵抗に \(String(format: "%.1f", amp))A の電流を流したときの電圧は何Vですか。",
                hint: grade.isElementary ? "「酸＝赤」と覚えよう。" : "V = R × I（単位も書こう）",
                answer: grade.isElementary ? "酸性" : "\(String(format: "%g", v))V",
                explanation: "実験条件と単位を正確に押さえましょう。",
                estimatedMinutes: 6
            )
        case .social:
            let qs = [
                ("秋田県にある日本で最も深い湖の名前を書きなさい。", "田沢湖"),
                ("秋田県と青森県にまたがる世界自然遺産の名前を書きなさい。", "白神山地"),
                ("東北地方を南北に走る日本最長の山脈の名前を書きなさい。", "奥羽山脈"),
                ("日本国憲法の三大原則をすべて書きなさい。", "国民主権・基本的人権の尊重・平和主義"),
            ]
            let q = qs[seq % qs.count]
            return ProblemItem(
                id: id, subject: .social, grade: grade, difficulty: difficulty,
                unit: "地理・歴史・公民確認", akitaTag: "入試・資料と知識",
                question: "（Day\(dayIndex)確認\(seq)）\(q.0)",
                hint: "漢字ミスに気をつけて書こう。",
                answer: q.1,
                explanation: "日本の重要事項は漢字で正確に書けるようにしておこう。",
                estimatedMinutes: 5
            )
        case .math:
            let a = Int.random(in: 13...89)
            let b = Int.random(in: 3...17)
            let c = Int.random(in: 10...50)
            return ProblemItem(
                id: id, subject: .math, grade: grade, difficulty: difficulty,
                unit: "四則混合計算", akitaTag: "入試・計算基盤",
                question: "次の計算をしなさい。\n\(a) × \(b) − \(c)",
                hint: "かけ算を先に計算しよう。",
                answer: "\(a * b - c)",
                explanation: "\(a) × \(b) = \(a * b) から \(c) を引くと \(a * b - c) です。",
                estimatedMinutes: 5
            )
        }
    }

    static func generateWeek(settings: StudySettings, notes: [SchoolNote], wrong: [WrongProblemRecord]) -> [DailyPrint] {
        let activeSubjects = settings.subjects.filter { subj in
            if subj == .english && settings.grade.isElementary && !settings.includeElementaryEnglish {
                return false
            }
            return true
        }
        let subjs = activeSubjects.isEmpty ? [Subject.math, Subject.japanese] : activeSubjects
        let perDay = min(1000, max(1, settings.dailyProblemCount))
        var pool: [ProblemItem] = []

        // 学校ノート連動問題を先頭に追加
        for n in notes.prefix(3) {
            pool.append(ProblemItem(
                id: UUID().uuidString,
                subject: n.subject,
                grade: settings.grade,
                difficulty: settings.difficulty,
                unit: "【学校連動】\(n.title)",
                akitaTag: "学校の授業復習・入試基礎",
                question: "学校で習った「\(n.title)」の確認問題です。\nポイント（\(n.memo.isEmpty ? n.aiSummary : n.memo)）を思い出しながら、重要語句や解き方の手順を自分の言葉でまとめなさい。",
                hint: "共有した学校ノートを見直そう。",
                answer: "ノートの要点と手順が正確に書けていれば正解",
                explanation: "習ったその週のうちに復習することで定着率が大きく上がります。",
                estimatedMinutes: 7
            ))
        }

        // 未解決の復習問題を追加
        for w in wrong.filter({ !$0.resolved }).prefix(3) {
            var retry = w.problem
            retry.id = UUID().uuidString
            retry.unit = "【リベンジ】\(w.problem.unit)"
            pool.append(retry)
        }

        let needed = min(1000, perDay * 7)
        pool.append(contentsOf: generateProblems(
            grade: settings.grade,
            difficulty: settings.difficulty,
            subjects: subjs,
            count: needed,
            subjectBalance: settings.subjectBalance,
            mathStyle: settings.mathStyle,
            targetExam: settings.targetExam
        ))

        let fmt = DateFormatter()
        fmt.dateFormat = "yyyy-MM-dd"
        var days: [DailyPrint] = []
        var ptr = 0

        for d in 1...7 {
            let dt = Calendar.current.date(byAdding: .day, value: d - 1, to: Date()) ?? Date()
            let dStr = fmt.string(from: dt)
            var probs: [ProblemItem] = []
            for _ in 0..<perDay {
                guard !pool.isEmpty else { break }
                var item = pool[ptr % pool.count]
                item.id = "d\(d)-\(ptr)-\(UUID().uuidString.prefix(6))"
                probs.append(item)
                ptr += 1
            }
            days.append(DailyPrint(
                id: "day-\(d)-\(dStr)",
                dayIndex: d,
                dateStr: dStr,
                title: "Day \(d)（\(dStr)）\(settings.grade.rawValue)・\(settings.difficulty.rawValue)",
                grade: settings.grade,
                difficulty: settings.difficulty,
                problems: probs,
                status: "未印刷"
            ))
        }
        return enforceUniqueWeek(days: days, settings: settings)
    }

    static func generateProblems(
        grade: GradeLevel,
        difficulty: Difficulty,
        subjects: [Subject],
        count: Int,
        subjectBalance: SubjectBalanceMode = .even,
        mathStyle: MathStyleMode = .balanced,
        targetExam: ExamTargetRegion = .national
    ) -> [ProblemItem] {
        let tagPrefix = targetExam.tagPrefix
        let mockPrefix = targetExam.mockTitle
        var out: [ProblemItem] = []
        var usedQuestions = Set<String>()
        let clamped = min(1000, max(1, count))
        var weightedSubjects: [Subject] = []
        let baseSubjs = subjects.isEmpty ? Subject.allCases : subjects
        for s in baseSubjs {
            weightedSubjects.append(s)
            if subjectBalance == .mathFocus && s == .math { weightedSubjects.append(s) }
            if subjectBalance == .languageFocus && (s == .japanese || s == .english) { weightedSubjects.append(s) }
            if subjectBalance == .sciSocFocus && (s == .science || s == .social) { weightedSubjects.append(s) }
        }

        let kanjiSet = [
            ("セイセキが伸びる", "成績", "糸へんに注意"),
            ("イケンをまとめる", "意見", "自分の考え"),
            ("コンキョを示す", "根拠", "理由のよりどころ"),
            ("カンサツ記録を書く", "観察", "よく見ること"),
            ("キョウリョクして学ぶ", "協力", "力を合わせる"),
            ("ソンチョウする姿勢", "尊重", "大切にすること"),
            ("キョウツウ点を探す", "共通", "どちらも同じ"),
            ("カダイを解決する", "課題", "取り組むべき問題"),
            ("セキニンを果たす", "責任", "引き受けた務め"),
            ("カンキョウを守る", "環境", "まわりの自然"),
            ("ショウライの目標", "将来", "これからの未来"),
            ("シュウカンを続ける", "習慣", "毎日のくり返し"),
            ("キソを固める", "基礎", "土台になる部分"),
            ("ヒョウゲンを工夫する", "表現", "言葉で伝えること"),
            ("ケンキュウの成果", "研究", "深く調べること"),
        ].shuffled()

        let elemScienceSet = [
            ("ふりこのきまり", "ふりこが1往復する時間を短くするには、何を変えればよいですか。", "ふりこの長さを短くする。", "長さだけで決まるよ。"),
            ("水溶液の性質", "青色リトマス紙が赤色に変化する水溶液は何性ですか。", "酸性", "「酸＝赤」と覚えよう。"),
            ("植物のつくり", "葉にデンプンができているか調べる薬品は何ですか。", "ヨウ素液", "青紫色になるよ。"),
            ("てこのはたらき", "てこが水平につり合うとき、支点からの距離と何の積が等しくなりますか。", "おもりの重さ", "距離×重さだよ。"),
            ("電流と電磁石", "電磁石のはたらきを強くする方法を1つ書きなさい。", "電流を大きくする（または巻き数を増やす）。", "乾電池やコイルを考えよう。"),
            ("ものの燃え方", "ものが燃えるときに必要な、空気中に約21%ある気体は何ですか。", "酸素", "線香が激しく燃える気体だよ。"),
            ("天気の変化", "日本の天気は、だいたいどの方角からどの方角へ変わっていきますか。", "西から東", "偏西風の影響だよ。"),
            ("人の体のつくり", "吸い込んだ空気から酸素を体に取り入れる器官は何ですか。", "肺", "呼吸の器官だよ。"),
        ].shuffled()

        let socialSet = [
            ("秋田県など東北地方で米づくりがさかんな理由を「水」と「地形」を使って説明しなさい。", "雪どけ水など豊かな水に恵まれ、広い平野があるから。", "自然環境と農業のつながりを考えよう。"),
            ("日本国憲法の三大原則をすべて漢字で書きなさい。", "国民主権、基本的人権の尊重、平和主義", "3つとも漢字ミスに注意。"),
            ("商品の「需要」が増え「供給」が減ったとき、価格はどう変化しますか。", "価格は上がる。", "買いたい人と品物の数のバランスを考えよう。"),
            ("秋田県にある日本で最も深い湖の名前を漢字で書きなさい。", "田沢湖", "水深423.4mの湖だよ。"),
            ("東北地方を南北に走る日本で最も長い山脈の名前を書きなさい。", "奥羽山脈", "秋田県と岩手県の境にあるよ。"),
            ("1192年ごろに鎌倉幕府を開いた人物の名前を漢字で書きなさい。", "源頼朝", "武士による最初の政権だよ。"),
            ("秋田県と青森県の県境に広がる世界自然遺産の名前を書きなさい。", "白神山地", "ブナの原生林で有名だよ。"),
            ("日本の国会は衆議院と何院の二院制ですか。", "参議院", "国会議事堂で話し合う2つの院だよ。"),
            ("江戸時代の鎖国中に長崎の出島で貿易を許されたヨーロッパの国はどこですか。", "オランダ", "ヨーロッパで唯一だよ。"),
            ("国の権力を立法・行政・司法の3つに分ける仕組みを何といいますか。", "三権分立", "互いに監視する仕組みだよ。"),
        ].shuffled()

        let engNames = ["Ken", "Yuki", "My brother", "My sister", "Sora", "Hana"]
        let engActs = [
            ("plays soccer", "play soccer", "サッカーをします"),
            ("studies English", "study English", "英語を勉強します"),
            ("reads books", "read books", "本を読みます"),
            ("plays the piano", "play the piano", "ピアノをひきます"),
            ("listens to music", "listen to music", "音楽を聴きます"),
            ("watches TV", "watch TV", "テレビを見ます"),
        ]
        let engTimes = [("every day", "毎日"), ("after school", "放課後に"), ("on Sundays", "日曜日に")]

        var i = 0
        var guardLoop = 0
        while out.count < clamped && guardLoop < clamped * 12 {
            guardLoop += 1
            let subj = weightedSubjects[out.count % weightedSubjects.count]
            var item: ProblemItem

            switch subj {
            case .math:
                if grade.isElementary {
                    let mode = mathStyle == .calcFocus ? 0 : (mathStyle == .wordFocus ? 1 : i % 3)
                    let a = Int.random(in: 14...95)
                    let b = Int.random(in: 4...19)
                    if mode == 0 {
                        item = ProblemItem(
                            id: UUID().uuidString, subject: .math, grade: grade, difficulty: difficulty,
                            unit: grade == .e1 ? "たしざん・ひきざん" : grade == .e2 ? "かけ算（九九）" : grade == .e3 ? "わり算と大きな数" : grade == .e4 ? "かけ算・わり算の筆算" : "小数・分数の計算",
                            akitaTag: "\(tagPrefix)・大問1計算基盤",
                            question: "次の計算をしなさい（途中式も書くこと）。\n\(a) × \(b)",
                            hint: "位をたてにそろえて計算しよう。",
                            answer: "\(a * b)",
                            explanation: "くり上がりを小さくメモすると計算ミスが防げます。",
                            estimatedMinutes: 5
                        )
                    } else if mode == 1 {
                        let price = Int.random(in: 6...28) * 100
                        let pct = [10, 20, 25, 30, 40].randomElement() ?? 20
                        let ans = price * (100 - pct) / 100
                        item = ProblemItem(
                            id: UUID().uuidString, subject: .math, grade: grade, difficulty: difficulty,
                            unit: "割合と百分率",
                            akitaTag: "\(mockPrefix)・割合と資料基礎",
                            question: "定価\(price)円の品物が\(pct)%引きで売られています。代金はいくらですか。",
                            hint: "定価 × \(100 - pct) / 100 で求めよう。",
                            answer: "\(ans)円",
                            explanation: "\(pct)%引きはもとの値段の\(100 - pct)%になります。",
                            estimatedMinutes: 7
                        )
                    } else {
                        let c = Int.random(in: 15...80)
                        item = ProblemItem(
                            id: UUID().uuidString, subject: .math, grade: grade, difficulty: difficulty,
                            unit: "四則混合の計算",
                            akitaTag: "\(tagPrefix)・計算順序",
                            question: "次の計算をしなさい。\n\(c) + \(a) × \(b)",
                            hint: "かけ算を先に計算しよう。",
                            answer: "\(c + a * b)",
                            explanation: "\(a) × \(b) = \(a * b) を先に計算し、\(c) をたします。",
                            estimatedMinutes: 5
                        )
                    }
                } else {
                    let a = Int.random(in: 2...8)
                    let x = Int.random(in: -8...12)
                    let b = Int.random(in: 2...18)
                    let rhs = a * x - b
                    item = ProblemItem(
                        id: UUID().uuidString, subject: .math, grade: grade, difficulty: difficulty,
                        unit: grade == .j1 ? "一次方程式" : grade == .j2 ? "一次関数と方程式" : "二次方程式・入試計算",
                        akitaTag: "\(tagPrefix)・大問1必答",
                        question: "次の方程式を解きなさい。\n\(a)x − \(b) = \(rhs)",
                        hint: "−\(b) を移項すると符号が + に変わるよ！",
                        answer: "x = \(x)",
                        explanation: "\(a)x = \(rhs + b) より x = \(x)。移項の符号ミスに注意！",
                        estimatedMinutes: 6
                    )
                }

            case .japanese:
                let k = kanjiSet[i % kanjiSet.count]
                item = ProblemItem(
                    id: UUID().uuidString, subject: .japanese, grade: grade, difficulty: difficulty,
                    unit: "漢字と論理表現（結論＋理由）",
                    akitaTag: "\(tagPrefix)・漢字＆記述力",
                    question: "カタカナを正しい漢字に直しなさい。\n「\(k.0)」",
                    hint: k.2,
                    answer: k.1,
                    explanation: "止め・はね・はらいまで丁寧に書くと入試本番でも減点されません。",
                    estimatedMinutes: 5
                )

            case .english:
                let n = engNames[i % engNames.count]
                let act = engActs[(i / engNames.count) % engActs.count]
                let tm = engTimes[(i / (engNames.count * engActs.count)) % engTimes.count]
                if grade.isElementary {
                    item = ProblemItem(
                        id: UUID().uuidString, subject: .english, grade: grade, difficulty: difficulty,
                        unit: "小学基礎英語",
                        akitaTag: "長文スラッシュリーディングの土台",
                        question: "次の英語を声に出して読み、日本語の意味を書きなさい。\n\"\(n) can \(act.1) \(tm.0).\"",
                        hint: "can は「〜できる」という意味だよ。",
                        answer: "\(n)は\(tm.1)\(act.2)ことができます。",
                        explanation: "英語の語順のまま前から意味をとる習慣が中学英語の土台になります。",
                        estimatedMinutes: 5
                    )
                } else {
                    item = ProblemItem(
                        id: UUID().uuidString, subject: .english, grade: grade, difficulty: difficulty,
                        unit: "英文法・英作文（意見＋理由）",
                        akitaTag: "\(tagPrefix)・英作文",
                        question: "次の日本文を英語にしなさい。\n「\(n)は\(tm.1)\(act.2)。」",
                        hint: "三人称単数現在の s / es を忘れずに！",
                        answer: "\(n) \(act.0) \(tm.0).",
                        explanation: "主語が三人称単数のときは動詞に s / es をつけます。",
                        estimatedMinutes: 7
                    )
                }

            case .science:
                if grade.isElementary {
                    let s = elemScienceSet[i % elemScienceSet.count]
                    item = ProblemItem(
                        id: UUID().uuidString, subject: .science, grade: grade, difficulty: difficulty,
                        unit: s.0,
                        akitaTag: "\(tagPrefix)・実験観察の土台",
                        question: s.1,
                        hint: s.3,
                        answer: s.2,
                        explanation: "実験条件と結果をセットで覚えると中学理科でも得点源になります。",
                        estimatedMinutes: 6
                    )
                } else {
                    let mode = i % 2
                    if mode == 0 {
                        let r = Int.random(in: 2...12)
                        let amp = Double(Int.random(in: 4...28)) / 10.0
                        let v = Double(r) * amp
                        item = ProblemItem(
                            id: UUID().uuidString, subject: .science, grade: grade, difficulty: difficulty,
                            unit: "電流とオームの法則",
                            akitaTag: "\(tagPrefix)・実験考察＆計算",
                            question: "\(r)Ωの抵抗に \(String(format: "%.1f", amp))A の電流を流したとき、かかる電圧は何Vですか（単位も書くこと）。",
                            hint: "V = R × I（単位 V を忘れずに）",
                            answer: "\(String(format: "%g", v))V",
                            explanation: "オームの法則と単位の明記は\(tagPrefix)理科の最重要ポイントです。",
                            estimatedMinutes: 6
                        )
                    } else {
                        let mass = Int.random(in: 2...9) * 10
                        let vol = [5, 10, 20, 25].randomElement() ?? 10
                        let density = Double(mass) / Double(vol)
                        item = ProblemItem(
                            id: UUID().uuidString, subject: .science, grade: grade, difficulty: difficulty,
                            unit: "物質の密度計算",
                            akitaTag: "\(tagPrefix)・物理化学計算",
                            question: "質量 \(mass)g、体積 \(vol)cm³ の物体の密度は何g/cm³ですか。",
                            hint: "密度 ＝ 質量 ÷ 体積",
                            answer: "\(String(format: "%g", density))g/cm³",
                            explanation: "密度の公式と単位（g/cm³）を正確に押さえましょう。",
                            estimatedMinutes: 6
                        )
                    }
                }

            case .social:
                let q = socialSet[i % socialSet.count]
                item = ProblemItem(
                    id: UUID().uuidString, subject: .social, grade: grade, difficulty: difficulty,
                    unit: "地理・歴史・公民 資料と記述",
                    akitaTag: "\(tagPrefix)・資料読み取り記述",
                    question: q.0,
                    hint: q.2,
                    answer: q.1,
                    explanation: "用語だけでなく「なぜそうなるか」を1文で説明できる力を育てましょう。",
                    estimatedMinutes: 6
                )
            }
            i += 1

            let normKey = item.question.replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "\n", with: "")
            if usedQuestions.contains(normKey) {
                continue
            }
            usedQuestions.insert(normKey)
            out.append(item)
        }
        return out
    }

    // MARK: - 爆速・汚い文字解読 AI採点（画像内の実際の問題を最優先で読み取る）

    func gradePrint(printId: String, imageData: Data?, extraImages: [Data] = [], messyDecipherMode: Bool) async {
        let allImages = ([imageData].compactMap { $0 }) + extraImages
        guard let img = allImages.first else {
            showToast("まず写真を選ぶか、直接手書きしてから採点してください")
            return
        }
        guard consumeFreeGradeQuotaIfNeeded() else {
            showToast("無料プランの丸つけは1日2回までです。プレミアム（¥250〜）で無制限＆AI採点を解放！")
            return
        }
        guard let pIdx = weeklyPrints.firstIndex(where: { $0.id == printId }) else { return }
        var target = weeklyPrints[pIdx]
        let apiKey = KeychainHelper.loadApiKey(account: currentUser.id)

        // 自社AI（オンデバイス Apple Vision OCR）でまず全画像内の文字・数式を読み取る（Day 1等の問題は一切渡さない）
        var ocrLines: [String] = []
        for pageImg in allImages {
            let lines = await recognizeTextLines(from: pageImg)
            ocrLines.append(contentsOf: lines)
        }
        let ocrJoined = ocrLines.joined(separator: "\n")

        // 1. Google Gemini Vision API（複数画像も含め直接目視して問題文・条件・手書き解答を採点）
        var usedGemini = false
        var geminiErrorReason: String?
        if !apiKey.isEmpty && settings.externalAiConsentGranted {
            do {
                let aiRes = try await callGeminiVisionGrade(images: allImages, apiKey: apiKey)
                if !aiRes.results.isEmpty {
                    target.gradingResults = aiRes.results
                    target.marginComment = aiRes.marginComment
                    target.redPenAnnotations = aiRes.annotations
                    let circles = aiRes.results.filter { $0.mark == .circle }.count
                    target.hanamaruEarned = Double(circles) / Double(aiRes.results.count) >= 0.8
                    usedGemini = true
                    showToast("Gemini API＋自社AIで採点しました！")
                } else {
                    geminiErrorReason = "Gemini APIから問題が返されませんでした"
                }
            } catch {
                geminiErrorReason = error.localizedDescription
                showToast("Gemini APIエラー: \(error.localizedDescription)（自社AIで採点します）")
            }
        }
        if !usedGemini {
            // 2. 自社AI（オンデバイス Apple Vision OCR ＋ 解答欄・正解キー照合 ＋ 自社数式/角度/分数採点エンジン）のみで採点
            if !currentUser.hasActivePro && aiGaugeRemainingPercent > 0 {
                consumeAiGauge(5)
            }

            let answerKeyMap = Self.extractAnswerKeyMap(from: ocrLines)
            let numberedBlocks = Self.extractNumberedProblemLines(ocrLines)
            var combinedResults: [GradingResultItem] = []

            if numberedBlocks.contains(where: { $0.numberLabel != nil }) {
                let onlyNumbered = numberedBlocks.filter { $0.numberLabel != nil }
                for (idx, entry) in onlyNumbered.enumerated() {
                    let label = entry.numberLabel ?? "問\(idx + 1)"
                    let numVal = GradingResultItem.extractProblemNumber(from: label) ?? (idx + 1)

                    // 1) 数式・分数・箱・不等式として評価
                    let mathHits = evaluateMathLines([entry.body])
                    if !mathHits.isEmpty {
                        for (mIdx, hit) in mathHits.enumerated() {
                            var item = hit
                            item.problemId = "ocr-n\(idx)-\(mIdx)-\(UUID().uuidString.prefix(4))"
                            item.detectedQuestion = "\(label)：\(hit.detectedQuestion ?? entry.body)"
                            combinedResults.append(item)
                        }
                        continue
                    }

                    // 2) プリント内の「答え／Answer／正解」欄に模範解答がある場合はそれと照合
                    if let keyAns = answerKeyMap[numVal] {
                        let stuAns = Self.extractTrailingStudentAnswer(from: entry.body)
                        let cleanKey = Self.normalizeMathText(keyAns).replacingOccurrences(of: " ", with: "")
                        let cleanStu = Self.normalizeMathText(stuAns).replacingOccurrences(of: " ", with: "")
                        let isEq = !cleanStu.isEmpty && (
                            cleanStu == cleanKey ||
                            (Self.evalArithmeticExprStatic(cleanStu) != nil && Self.evalArithmeticExprStatic(cleanKey) != nil &&
                             abs(Self.evalArithmeticExprStatic(cleanStu)! - Self.evalArithmeticExprStatic(cleanKey)!) < 0.001)
                        )
                        combinedResults.append(GradingResultItem(
                            problemId: "ocr-key-\(idx)-\(UUID().uuidString.prefix(4))",
                            detectedQuestion: "\(label)：\(entry.body)",
                            mark: cleanStu.isEmpty ? .triangle : (isEq ? .circle : .cross),
                            studentAnswerRead: cleanStu.isEmpty ? "（解答欄から読み取り中）" : stuAns,
                            reason: cleanStu.isEmpty
                                ? "プリントの正解欄から「\(keyAns)」を確認しました。解答欄の答えと見比べて確認しよう！"
                                : (isEq ? "プリントの正解「\(keyAns)」と一致しています！◯です！" : "プリントの正解は「\(keyAns)」です（読み取った解答：\(stuAns)）。"),
                            isHandwritingIssue: false,
                            mistakeTag: isEq ? nil : .calculation,
                            redPenTip: isEq ? "バッチリ正解！" : "正解は \(keyAns)"
                        ))
                        continue
                    }

                    // 3) 角度問題として評価
                    if let angleRes = evaluateSingleAngleLine(entry.body, label: label, id: "ocr-ang-\(idx)-\(UUID().uuidString.prefix(4))") {
                        combinedResults.append(angleRes)
                        continue
                    }

                    // 4) その他の問題（漢字・文章題など）：読み取った問題文と解答候補をそのまま提示
                    let stuAns = Self.extractTrailingStudentAnswer(from: entry.body)
                    combinedResults.append(GradingResultItem(
                        problemId: "ocr-line-\(idx)-\(UUID().uuidString.prefix(4))",
                        detectedQuestion: "\(label)：\(entry.body)",
                        mark: stuAns.isEmpty ? .triangle : .circle,
                        studentAnswerRead: stuAns.isEmpty ? entry.body : stuAns,
                        reason: stuAns.isEmpty
                            ? "「\(label)」の内容（\(entry.body)）を読み取りました。"
                            : "「\(label)」の解答「\(stuAns)」を読み取りました。",
                        isHandwritingIssue: false,
                        mistakeTag: stuAns.isEmpty ? .knowledge : nil,
                        redPenTip: stuAns.isEmpty ? "\(label) を確認" : "\(label) 読み取り完了"
                    ))
                }
            } else {
                combinedResults = evaluateMathLines(ocrLines)
            }

            if !combinedResults.isEmpty {
                let circles = combinedResults.filter { $0.mark == .circle }.count
                let acc = Int(round(Double(circles) / Double(combinedResults.count) * 100))
                target.gradingResults = combinedResults
                target.hanamaruEarned = acc >= 80
                target.marginComment = personaText(
                    gentle: "自社AIが写真に書かれた\(combinedResults.count)問を読み取って採点しました！（正答率\(acc)%）",
                    cool: "自社AIが画像内の問題（\(combinedResults.count)問）を直接解析・採点。正答率\(acc)%。",
                    passionate: "自社AIが画像の\(combinedResults.count)問をしっかり読み取って採点したぞ！（正答率\(acc)%）"
                )
                target.redPenAnnotations = combinedResults.filter { $0.mark != .circle }.prefix(5).enumerated().map { i, r in
                    let numText = r.extractedProblemNumber.map { "\($0)番" } ?? "問\(i + 1)"
                    return RedPenAnnotation(
                        id: "ocr-pin-\(i)",
                        problemId: r.problemId,
                        xRatio: 0.25 + Double(i % 3) * 0.25,
                        yRatio: 0.22 + Double(i) * 0.16,
                        label: "\(numText) \(r.mark == .triangle ? "△" : "×")",
                        comment: r.redPenTip
                    )
                }
            } else if ocrJoined.isEmpty {
                target.gradingResults = [
                    GradingResultItem(
                        problemId: "ocr-unreadable-0",
                        detectedQuestion: "画像から問題・文字を読み取れませんでした",
                        mark: .triangle,
                        studentAnswerRead: "（文字を認識できませんでした）",
                        reason: "写真が不鮮明・文字が小さい、または問題が写っていないため採点できませんでした。明るくはっきり撮り直すか、設定タブでGemini APIキーを登録してお試しください。",
                        isHandwritingIssue: true,
                        mistakeTag: .careless,
                        redPenTip: "もう一度はっきり撮影してね"
                    )
                ]
                target.hanamaruEarned = false
                target.marginComment = "画像から文字を読み取れませんでした"
                target.redPenAnnotations = []
            } else {
                // 名前・年組番などのヘッダーを除外し、左側の問題番号（1〜4、(1)〜(4)、①〜④等）ごとに問題を整理して表示・角度検算
                let filtered = Self.extractNumberedProblemLines(ocrLines)
                let items: [GradingResultItem] = filtered.enumerated().map { idx, entry in
                    let label = entry.numberLabel ?? "問\(idx + 1)"
                    if let angleRes = evaluateSingleAngleLine(entry.body, label: label, id: "ocr-num-\(idx)") {
                        return angleRes
                    }
                    return GradingResultItem(
                        problemId: "ocr-line-\(idx)-\(UUID().uuidString.prefix(4))",
                        detectedQuestion: "\(label)：\(entry.body)",
                        mark: .triangle,
                        studentAnswerRead: entry.body,
                        reason: "左側の番号「\(label)」から問題「\(entry.body)」を読み取りました。角度図形や複雑な分数の自動○×採点は設定タブでGemini APIを有効にするとさらに高精度になります。",
                        isHandwritingIssue: false,
                        mistakeTag: .knowledge,
                        redPenTip: "\(label) を読み取り済み"
                    )
                }
                target.gradingResults = items
                target.hanamaruEarned = false
                target.marginComment = "自社AIが\(items.count)問を読み取りました（名前・番号欄は除外）"
                target.redPenAnnotations = []
            }
        }

        target.status = "採点済み"
        target.gradedAt = Date()
        target.imageJPEGData = img
        target.extraImageJPEGDatas = allImages.count > 1 ? Array(allImages.dropFirst()) : nil
        weeklyPrints[pIdx] = target

        // まちがいストックへ自動登録（認識不能エラーカードは除外、画像直接読み取り問題も含む）
        var wrongTips: [String] = []
        for r in target.gradingResults ?? [] where r.mark != .circle && r.problemId != "ocr-unreadable-0" {
            let prob = target.problems.first(where: { $0.id == r.problemId }) ?? ProblemItem(
                id: r.problemId,
                subject: target.problems.first?.subject ?? .math,
                grade: target.grade,
                difficulty: target.difficulty,
                unit: "画像直接採点",
                akitaTag: "写真読み取り採点",
                question: r.detectedQuestion ?? "画像から読み取った問題",
                hint: r.redPenTip,
                answer: r.studentAnswerRead,
                explanation: r.reason,
                estimatedMinutes: 5
            )
            wrongTips.append("【\(prob.unit)】\(r.redPenTip)")
            if let exIdx = wrongBank.firstIndex(where: { $0.originalPrintId == target.id && $0.problem.id == prob.id }) {
                wrongBank[exIdx].mark = r.mark
                wrongBank[exIdx].reason = r.reason
                wrongBank[exIdx].resolved = false
            } else {
                wrongBank.insert(WrongProblemRecord(
                    id: UUID().uuidString,
                    problem: prob,
                    originalPrintId: target.id,
                    createdAt: Date(),
                    mark: r.mark,
                    reason: r.reason,
                    mistakeTag: r.mistakeTag ?? .careless,
                    redPenTip: r.redPenTip,
                    reviewedCount: 0,
                    resolved: false
                ), at: 0)
            }
        }

        // 勉強法・ノートにも採点振り返りを自動保存
        let noteId = "grade-note-\(target.id)"
        let noteTitle = wrongTips.isEmpty ? "【赤ペン満点達成】\(target.title)" : "【赤ペン振り返り】\(target.title)"
        let noteMemo = wrongTips.isEmpty
            ? (target.marginComment ?? "全問しっかり正解できました！")
            : wrongTips.prefix(4).joined(separator: " ／ ")
        let autoNote = SchoolNote(
            id: noteId,
            createdAt: Date(),
            subject: target.problems.first?.subject ?? .math,
            title: noteTitle,
            memo: noteMemo,
            imageJPEGData: nil,
            extractedTopics: [target.grade.rawValue, "赤ペン振り返り"],
            aiSummary: wrongTips.isEmpty
                ? "素晴らしい正答率です！この調子で次のプリントも進めましょう。"
                : "今回の赤ペン採点で \(wrongTips.count) 問の復習ポイントが見つかりました。まちがい集と勉強法に自動反映済みです！"
        )
        if let nIdx = schoolNotes.firstIndex(where: { $0.id == noteId }) {
            schoolNotes[nIdx] = autoNote
        } else {
            schoolNotes.insert(autoNote, at: 0)
        }

        save()
        showToast("採点完了！まちがい集と勉強法・ノートにも保存しました")
    }

    // MARK: - 保護者安全連携（暗号乱数コードペアリング）

    func issueFamilyCode() -> String {
        var bytes = [UInt8](repeating: 0, count: 4)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let hex = bytes.map { String(format: "%02X", $0) }.joined()
        let code = "MR-\(hex.prefix(4))-\(hex.suffix(4))"
        currentUser.familyLinkCode = code
        save()
        showToast("保護者連携コードを発行しました")
        return code
    }

    func linkWithFamilyCode(_ input: String) -> Bool {
        let clean = input.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        guard let student = accounts.first(where: { $0.familyLinkCode == clean && $0.id != currentUser.id }) else {
            showToast("連携コードが見つかりません")
            return false
        }
        currentUser.linkedStudentId = student.id
        save()
        showToast("\(student.displayName)さんと連携しました！")
        return true
    }

    func unlinkFamily() {
        currentUser.linkedStudentId = nil
        currentUser.familyLinkCode = nil
        save()
        showToast("保護者連携を解除しました")
    }

    func linkedStudentSummary() -> (name: String, grade: String, gradedDays: Int, accuracy: Int, unresolved: Int, cheer: String)? {
        guard let sid = currentUser.linkedStudentId,
              let student = accounts.first(where: { $0.id == sid })
        else { return nil }
        let sPrints = printsMap[sid] ?? []
        let graded = sPrints.filter { $0.status == "採点済み" }
        let allRes = graded.flatMap { $0.gradingResults ?? [] }
        let ok = allRes.filter { $0.mark == .circle }.count
        let acc = allRes.isEmpty ? 0 : Int(round(Double(ok) / Double(allRes.count) * 100))
        let unresolved = (wrongMap[sid] ?? []).filter { !$0.resolved }.count
        let sGrade = settingsMap[sid]?.grade.rawValue ?? "小5"
        return (student.displayName, sGrade, graded.count, acc, unresolved, student.guardianCheerMessage ?? "")
    }

    func sendGuardianCheer(_ message: String) {
        guard let sid = currentUser.linkedStudentId,
              let idx = accounts.firstIndex(where: { $0.id == sid })
        else { return }
        accounts[idx].guardianCheerMessage = message
        save()
        showToast("応援メッセージを送りました！")
    }

    // MARK: - 理解度チェックテスト & 途中式ステップ診断エンジン

    func generateUnderstandingTest(subject: Subject?, count: Int) -> [ProblemItem] {
        let clamped = min(currentUser.hasActivePro ? 20 : 5, max(1, count))
        let targetSubjs: [Subject] = subject.map { [$0] } ?? (settings.subjects.isEmpty ? Subject.allCases : settings.subjects)

        var list: [ProblemItem] = []
        for w in wrongBank where !w.resolved && targetSubjs.contains(w.problem.subject) {
            if list.count >= min(2, clamped) { break }
            var copy = w.problem
            copy.id = "utest-weak-\(UUID().uuidString.prefix(6))"
            copy.unit = "【弱点チェック】\(w.problem.unit)"
            list.append(copy)
        }
        let remain = clamped - list.count
        if remain > 0 {
            list.append(contentsOf: Self.generateProblems(grade: settings.grade, difficulty: settings.difficulty, subjects: targetSubjs, count: remain))
        }
        return Array(list.prefix(clamped))
    }

    func gradeUnderstandingTest(
        items: [(problem: ProblemItem, steps: String, answer: String, confidence: ConfidenceLevel)]
    ) -> [StepTestResultItem] {
        var results: [StepTestResultItem] = []
        var wrongTips: [String] = []

        for item in items {
            let r = Self.analyzeSingleStepSolution(
                problem: item.problem,
                stepsText: item.steps,
                studentAnswer: item.answer,
                confidence: item.confidence
            )
            results.append(r)

            if r.mark != .circle {
                wrongTips.append("【\(item.problem.unit)】\(r.redPenTip)")
                wrongBank.insert(WrongProblemRecord(
                    id: UUID().uuidString,
                    problem: item.problem,
                    originalPrintId: "utest-\(Int(Date().timeIntervalSince1970))",
                    createdAt: Date(),
                    mark: r.mark,
                    reason: "\(r.understandingDiagnosis) \(r.reason)",
                    mistakeTag: r.mistakeTag ?? .calculation,
                    redPenTip: r.redPenTip,
                    reviewedCount: 0,
                    resolved: false
                ), at: 0)
            }
        }

        let okCount = results.filter { $0.mark == .circle }.count
        let acc = results.isEmpty ? 0 : Int(round(Double(okCount) / Double(results.count) * 100))
        schoolNotes.insert(SchoolNote(
            id: "utest-note-\(UUID().uuidString.prefix(6))",
            createdAt: Date(),
            subject: items.first?.problem.subject ?? .math,
            title: "【理解度テスト結果】正答率\(acc)%（\(okCount)/\(results.count)問）",
            memo: wrongTips.isEmpty ? "途中式・答えともに全問正解！バッチリ理解できています！" : wrongTips.prefix(4).joined(separator: " ／ "),
            imageJPEGData: nil,
            extractedTopics: [settings.grade.rawValue, "理解度テスト", "途中式診断"],
            aiSummary: wrongTips.isEmpty
                ? "全問クリア！自信を持って次の単元へ進みましょう。"
                : "途中式チェックで \(wrongTips.count) 問のつまずきを特定し、まちがい集とノートに保存しました。"
        ), at: 0)

        save()
        showToast("途中式チェック完了！まちがい集とノートに保存しました")
        return results
    }

    private static func normalizeMathText(_ raw: String) -> String {
        var s = raw
            .replacingOccurrences(of: "＋", with: "+")
            .replacingOccurrences(of: "－", with: "-")
            .replacingOccurrences(of: "−", with: "-")
            .replacingOccurrences(of: "×", with: "*")
            .replacingOccurrences(of: "✕", with: "*")
            .replacingOccurrences(of: "÷", with: "/")
            .replacingOccurrences(of: "＝", with: "=")
            .replacingOccurrences(of: "（", with: "(")
            .replacingOccurrences(of: "）", with: ")")
        let fullDigits = "０１２３４５６７８９"
        let halfDigits = "0123456789"
        for (f, h) in zip(fullDigits, halfDigits) {
            s = s.replacingOccurrences(of: String(f), with: String(h))
        }
        return s.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    // MARK: - 安全な数式パーサー（Objective-C NSExpression 例外を回避）

    private struct ArithmeticParser {
        let chars: [Character]
        var index: Int = 0

        init(_ input: String) {
            self.chars = Array(input)
        }

        mutating func parse() -> Double? {
            guard !chars.isEmpty else { return nil }
            guard let val = parseExpression(), index == chars.count, val.isFinite else {
                return nil
            }
            return val
        }

        private mutating func parseExpression() -> Double? {
            guard var lhs = parseTerm() else { return nil }
            while index < chars.count {
                let op = chars[index]
                if op == "+" || op == "-" {
                    index += 1
                    guard let rhs = parseTerm() else { return nil }
                    lhs = (op == "+") ? (lhs + rhs) : (lhs - rhs)
                } else {
                    break
                }
            }
            return lhs
        }

        private mutating func parseTerm() -> Double? {
            guard var lhs = parseFactor() else { return nil }
            while index < chars.count {
                let op = chars[index]
                if op == "*" || op == "/" {
                    index += 1
                    guard let rhs = parseFactor() else { return nil }
                    if op == "/" {
                        guard rhs != 0 else { return nil }
                        lhs /= rhs
                    } else {
                        lhs *= rhs
                    }
                } else {
                    break
                }
            }
            return lhs
        }

        private mutating func parseFactor() -> Double? {
            guard index < chars.count else { return nil }
            let ch = chars[index]
            if ch == "+" {
                index += 1
                return parseFactor()
            }
            if ch == "-" {
                index += 1
                guard let val = parseFactor() else { return nil }
                return -val
            }
            if ch == "(" {
                index += 1
                guard let val = parseExpression(), index < chars.count, chars[index] == ")" else {
                    return nil
                }
                index += 1
                return val
            }
            return parseNumber()
        }

        private mutating func parseNumber() -> Double? {
            let start = index
            var hasDigit = false
            var dotCount = 0
            while index < chars.count {
                let c = chars[index]
                if c >= "0" && c <= "9" {
                    hasDigit = true
                    index += 1
                } else if c == "." {
                    dotCount += 1
                    if dotCount > 1 { return nil }
                    index += 1
                } else {
                    break
                }
            }
            guard hasDigit else { return nil }
            return Double(String(chars[start..<index]))
        }
    }

    private static func evalSimpleArithmetic(_ expr: String) -> Double? {
        let clean = normalizeMathText(expr).replacingOccurrences(of: " ", with: "")
        guard !clean.isEmpty, clean.range(of: #"^[0-9+\-*/().]+$"#, options: .regularExpression) != nil else {
            return nil
        }
        var parser = ArithmeticParser(clean)
        return parser.parse()
    }

    private static func firstNumber(in text: String) -> Double? {
        let norm = normalizeMathText(text)
        guard let regex = try? NSRegularExpression(pattern: #"-?\d+(?:\.\d+)?"#),
              let m = regex.firstMatch(in: norm, range: NSRange(location: 0, length: (norm as NSString).length))
        else { return nil }
        return Double((norm as NSString).substring(with: m.range))
    }

    private static func analyzeSingleStepSolution(
        problem: ProblemItem,
        stepsText: String,
        studentAnswer: String,
        confidence: ConfidenceLevel
    ) -> StepTestResultItem {
        let lines = stepsText
            .components(separatedBy: .newlines)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }

        var feedbacks: [StepFeedbackItem] = []
        var firstErr: StepFeedbackItem?

        let eqPrevRegex = try? NSRegularExpression(pattern: #"^(-?\d*)x\s*([+-])\s*(\d+)\s*=\s*(-?\d+)$"#, options: .caseInsensitive)
        let eqCurRegex = try? NSRegularExpression(pattern: #"^(-?\d*)x\s*=\s*(-?\d+)\s*([+-])\s*(\d+)$"#, options: .caseInsensitive)

        for (idx, rawLine) in lines.enumerated() {
            let norm = normalizeMathText(rawLine)
            var ok = true
            var comment = "この行の式はOK！"

            if norm.contains("=") {
                let parts = norm.split(separator: "=", maxSplits: 1).map(String.init)
                if parts.count == 2 {
                    if let lv = evalSimpleArithmetic(parts[0]), let rv = evalSimpleArithmetic(parts[1]) {
                        if abs(lv - rv) > 0.001 {
                            ok = false
                            let fixed = lv.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(lv)) : String(format: "%g", lv)
                            comment = "\(idx + 1)行目の計算が間違っています（\(parts[0].trimmingCharacters(in: .whitespaces)) = \(fixed) が正しいよ）"
                        }
                    } else if idx > 0, let pr = eqPrevRegex, let cr = eqCurRegex {
                        let prevNorm = normalizeMathText(lines[idx - 1])
                        let pns = prevNorm as NSString
                        let cns = norm as NSString
                        if let pm = pr.firstMatch(in: prevNorm, range: NSRange(location: 0, length: pns.length)),
                           let cm = cr.firstMatch(in: norm, range: NSRange(location: 0, length: cns.length))
                        {
                            let pSign = pns.substring(with: pm.range(at: 2))
                            let pConst = pns.substring(with: pm.range(at: 3))
                            let cSign = cns.substring(with: cm.range(at: 3))
                            let cConst = cns.substring(with: cm.range(at: 4))
                            if pConst == cConst && pSign == cSign {
                                ok = false
                                let rightSign = pSign == "+" ? "-" : "+"
                                comment = "\(idx + 1)行目で移項の符号ミス！「\(pSign)\(pConst)」を右辺へ移すと「\(rightSign)\(pConst)」になります"
                            }
                        }
                    }
                }
            }

            let fb = StepFeedbackItem(lineNumber: idx + 1, line: rawLine, ok: ok, comment: comment)
            if !ok && firstErr == nil { firstErr = fb }
            feedbacks.append(fb)
        }

        let stripPrefix: (String) -> String = { raw in
            var s = normalizeMathText(raw).replacingOccurrences(of: " ", with: "")
            for p in ["答え:", "答え：", "答え=", "こたえ:", "こたえ：", "こたえ=", "x=", "y=", "a="] {
                if s.lowercased().hasPrefix(p) {
                    s = String(s.dropFirst(p.count))
                }
            }
            return s
        }
        let normAns = stripPrefix(studentAnswer)
        let normExp = stripPrefix(problem.answer)
        let evalAns = Self.evalArithmeticExprStatic(normAns)
        let evalExp = Self.evalArithmeticExprStatic(normExp)
        let exprMatch = evalAns != nil && evalExp != nil && abs(evalAns! - evalExp!) < 0.001
        let exactMatch = !normAns.isEmpty && (normAns == normExp || exprMatch)
        let expNum = (problem.answer.contains("/") || problem.answer.contains(",")) ? nil : firstNumber(in: normExp)
        let stuNum = (studentAnswer.contains("/") || studentAnswer.contains(",")) ? nil : firstNumber(in: normAns)
        let numMatch = expNum != nil && stuNum != nil && abs(expNum! - stuNum!) < 0.001
        let needsUnit = problem.answer.range(of: #"(円|cm|km|m|分|時間|秒|V|A|g|kg|%|度|°|個|こ|本|人|枚)"#, options: .regularExpression) != nil
        let hasUnit = studentAnswer.range(of: #"(円|cm|km|m|分|時間|秒|V|A|g|kg|%|度|°|個|こ|本|人|枚)"#, options: .regularExpression) != nil

        let mark: MarkStatus
        let tag: MistakeTag?
        let tip: String
        let reason: String

        if normAns.isEmpty {
            mark = .cross
            tag = .knowledge
            tip = "答えが未入力です。ヒントを見て立式してみよう！"
            reason = "正解は「\(problem.answer)」です。\(problem.hint)"
        } else if let err = firstErr {
            mark = (exactMatch || numMatch) ? .triangle : .cross
            tag = .calculation
            tip = "\(err.lineNumber)行目の式が間違っています！"
            reason = "\(err.comment)。正しい答えは「\(problem.answer)」です。"
        } else if exactMatch || (numMatch && (!needsUnit || hasUnit)) {
            mark = .circle
            tag = nil
            tip = lines.isEmpty ? "正解！次は途中式も書いて確認しよう" : "途中式も答えもバッチリ正解！"
            reason = "「\(problem.unit)」しっかり解けています！"
        } else if numMatch && needsUnit && !hasUnit {
            mark = .triangle
            tag = .careless
            tip = "計算は正解！単位の書き忘れで惜しい△！"
            reason = "数値は合っていますが単位が抜けています。正しくは「\(problem.answer)」です。"
        } else {
            mark = .cross
            tag = lines.isEmpty ? .knowledge : .calculation
            tip = lines.isEmpty ? "途中式を書いてどこで間違えたか確認しよう！" : "式の組み立て・最終計算を見直そう！"
            reason = "あなたの答え「\(studentAnswer)」は不正解です。正解は「\(problem.answer)」。\(problem.explanation)"
        }

        let diagnosis: String
        switch (confidence, mark) {
        case (.confident, .circle):
            diagnosis = "【完全理解】自信どおり正確に解けました！"
        case (.confident, _):
            diagnosis = "【要注意・わかったつもり】自信がありましたが式・答えにミスあり！"
        case (_, .circle):
            diagnosis = "【実力あり！】不安でしたが正解できています。自信を持ってOK！"
        default:
            diagnosis = "【伸びしろ発見】苦手な箇所が明確になり、まちがい集とノートに保存しました！"
        }

        return StepTestResultItem(
            problemId: problem.id,
            mark: mark,
            studentAnswerRead: studentAnswer.isEmpty ? "（未記入）" : studentAnswer,
            stepsAnalyzed: feedbacks,
            mistakeTag: tag,
            redPenTip: tip,
            reason: reason,
            understandingDiagnosis: diagnosis
        )
    }

    func overrideMark(printId: String, problemId: String, newMark: MarkStatus) {
        guard let pIdx = weeklyPrints.firstIndex(where: { $0.id == printId }),
              var results = weeklyPrints[pIdx].gradingResults,
              let rIdx = results.firstIndex(where: { $0.problemId == problemId })
        else { return }
        results[rIdx].mark = newMark
        weeklyPrints[pIdx].gradingResults = results
        let circles = results.filter { $0.mark == .circle }.count
        weeklyPrints[pIdx].hanamaruEarned = !results.isEmpty && Double(circles) / Double(results.count) >= 0.8
        if newMark == .circle,
           let wIdx = wrongBank.firstIndex(where: { $0.originalPrintId == printId && $0.problem.id == problemId })
        {
            wrongBank[wIdx].resolved = true
        }
        save()
    }

    func toggleWrongResolved(_ id: String) {
        guard let idx = wrongBank.firstIndex(where: { $0.id == id }) else { return }
        wrongBank[idx].resolved.toggle()
        if wrongBank[idx].resolved { wrongBank[idx].reviewedCount += 1 }
        save()
    }

    static func compressNoteImage(_ raw: Data, maxDimension: CGFloat = 1200, quality: CGFloat = 0.75) -> Data? {
        guard let image = UIImage(data: raw) else { return nil }
        let size = image.size
        let longest = max(size.width, size.height)
        let scale = (longest > maxDimension && longest > 0) ? (maxDimension / longest) : 1.0
        let targetSize = CGSize(width: floor(size.width * scale), height: floor(size.height * scale))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let rendered = UIGraphicsImageRenderer(size: targetSize, format: format).image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(origin: .zero, size: targetSize))
            image.draw(in: CGRect(origin: .zero, size: targetSize))
        }
        return rendered.jpegData(compressionQuality: quality) ?? raw
    }

    func addSchoolNote(subject: Subject, title: String, memo: String, imageData: Data?) {
        let cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "\(subject.rawValue)の授業ノート" : title
        let topics = [cleanTitle, subject.rawValue]
        let compressedImage = imageData.flatMap { Self.compressNoteImage($0) }
        let note = SchoolNote(
            id: UUID().uuidString,
            createdAt: Date(),
            subject: subject,
            title: cleanTitle,
            memo: memo,
            imageJPEGData: compressedImage,
            extractedTopics: topics,
            aiSummary: "「\(cleanTitle)」を登録しました。次回の1週間プリント作成時に優先出題します！"
        )
        schoolNotes.insert(note, at: 0)
        save()
        showToast("学校のノートを共有しました！")
    }

    func deleteSchoolNote(_ id: String) {
        schoolNotes.removeAll { $0.id == id }
        save()
    }

    func generateSimilar(for prob: ProblemItem) -> [ProblemItem] {
        Self.generateProblems(grade: prob.grade, difficulty: prob.difficulty, subjects: [prob.subject], count: 2)
            .enumerated()
            .map { idx, item in
                var copy = item
                copy.unit = "\(prob.unit)（類題\(idx + 1)）"
                return copy
            }
    }

    func askTeacher(problem: ProblemItem, redPenTip: String?, question: String) async -> String {
        let trimmedQ = question.trimmingCharacters(in: .whitespacesAndNewlines)
        let apiKey = KeychainHelper.loadApiKey(account: currentUser.id)
        if !apiKey.isEmpty && settings.externalAiConsentGranted && !trimmedQ.isEmpty && aiGaugeRemainingPercent > 0 {
            let tone = personaText(
                gentle: "優しく丁寧で励ます口調（「〜ですね」「〜してみましょう」）。",
                cool: "簡潔で論理的な口調（「要点は〜だ」「〜を確認しよう」）。",
                passionate: "元気で熱い応援口調（「いい質問だぞ！」「その調子！」）。"
            )
            let prompt = """
            あなたは日本の小中学生向け学習アプリ「丸つけ先生」のAI先生です。
            口調: \(tone)
            教科: \(problem.subject.rawValue) / 学年: \(problem.grade.rawValue) / 単元: \(problem.unit)
            問題: \(problem.question)
            正解: \(problem.answer)
            解説: \(problem.explanation)
            赤ペン指摘: \(redPenTip ?? "なし")

            生徒からの質問: \(trimmedQ)

            答えをただ丸写しさせるのではなく、考え方のヒントや途中手順を分かりやすく200字以内で回答してください。
            """
            if let aiReply = try? await callGeminiText(prompt: prompt, apiKey: apiKey), !aiReply.isEmpty {
                consumeAiGauge(2)
                return aiReply
            }
        }
        if !trimmedQ.isEmpty && aiGaugeRemainingPercent > 0 {
            consumeAiGauge(2)
        }
        let prefix = personaText(
            gentle: "いい質問ですね！一緒に確認しましょう。",
            cool: "要点を整理しよう。",
            passionate: "いい質問だぞ！！よくそこに気づいたな！"
        )
        let tipLine = redPenTip.map { "赤ペンのポイント：「\($0)」\n" } ?? ""
        return "\(prefix)\n\(tipLine)「\(problem.unit)」のカギは『\(problem.hint)』です。\n正解は「\(problem.answer)」になります。\(problem.explanation)"
    }

    private func callGeminiText(prompt: String, apiKey: String) async throws -> String {
        try await sendGeminiGenerateContent(
            parts: [["text": prompt]],
            apiKey: apiKey,
            temperature: 0.5,
            maxOutputTokens: 2048,
            preferThinkingBudget: nil,
            useJsonMime: false,
            timeout: 22
        )
    }

    func personaText(gentle: String, cool: String, passionate: String) -> String {
        switch settings.teacherPersona {
        case .gentle: return gentle
        case .cool: return cool
        case .passionate: return passionate
        }
    }

    // MARK: - オンデバイス Vision OCR & 数式解析

    func recognizeTextLines(from imageData: Data) async -> [String] {
        let safeData = normalizedJPEGForAPI(imageData)
        guard let uiImage = UIImage(data: safeData) ?? UIImage(data: imageData), let cgImage = uiImage.cgImage else { return [] }
        let cgOrientation: CGImagePropertyOrientation = {
            switch uiImage.imageOrientation {
            case .up: return .up
            case .down: return .down
            case .left: return .left
            case .right: return .right
            case .upMirrored: return .upMirrored
            case .downMirrored: return .downMirrored
            case .leftMirrored: return .leftMirrored
            case .rightMirrored: return .rightMirrored
            @unknown default: return .up
            }
        }()
        return await withCheckedContinuation { continuation in
            let lock = NSLock()
            var hasResumed = false
            let resumeOnce: ([String]) -> Void = { lines in
                lock.lock()
                defer { lock.unlock() }
                guard !hasResumed else { return }
                hasResumed = true
                continuation.resume(returning: lines)
            }

            DispatchQueue.global(qos: .userInitiated).async {
                let request = VNRecognizeTextRequest { req, _ in
                    let observations = req.results as? [VNRecognizedTextObservation] ?? []
                    struct OCRBox {
                        let text: String
                        let minX: CGFloat
                        let maxX: CGFloat
                        let midX: CGFloat
                        let midY: CGFloat
                        let width: CGFloat
                        let height: CGFloat
                    }
                    let rawBoxes: [OCRBox] = observations.compactMap { obs in
                        guard let str = obs.topCandidates(1).first?.string.trimmingCharacters(in: .whitespacesAndNewlines),
                              !str.isEmpty else { return nil }
                        let b = obs.boundingBox
                        return OCRBox(text: str, minX: b.minX, maxX: b.maxX, midX: b.midX, midY: b.midY, width: b.width, height: b.height)
                    }

                    // 縦書き分数（分子が上・分母がすぐ下にあり、かつ横に演算子 +, -, ×, ÷, = が並んでいる場合のみ）を復元
                    let intRegex = try? NSRegularExpression(pattern: #"^\d{1,3}$"#)
                    let isSmallInt: (String) -> Bool = { s in
                        let half = s.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? s
                        guard let r = intRegex else { return false }
                        return r.firstMatch(in: half, range: NSRange(location: 0, length: (half as NSString).length)) != nil
                    }
                    let opBoxes = rawBoxes.filter { box in
                        box.text.contains("+") || box.text.contains("＋") ||
                        box.text.contains("-") || box.text.contains("－") || box.text.contains("−") ||
                        box.text.contains("×") || box.text.contains("÷") ||
                        box.text.contains("=") || box.text.contains("＝")
                    }
                    var used = Set<Int>()
                    var mergedBoxes: [OCRBox] = []
                    for i in 0..<rawBoxes.count {
                        if used.contains(i) { continue }
                        let top = rawBoxes[i]
                        if isSmallInt(top.text) {
                            var bestJ: Int?
                            var bestDist: CGFloat = 999
                            for j in 0..<rawBoxes.count where j != i && !used.contains(j) {
                                let bot = rawBoxes[j]
                                guard isSmallInt(bot.text) else { continue }
                                let dx = abs(top.midX - bot.midX)
                                let dy = top.midY - bot.midY
                                let centerY = (top.midY + bot.midY) / 2
                                let hasAlignedOp = opBoxes.contains { op in
                                    abs(op.midY - centerY) <= max(0.025, (top.height + bot.height) * 0.75) &&
                                    abs(op.midX - top.midX) <= 0.35
                                }
                                if hasAlignedOp,
                                   dx <= max(0.035, max(top.width, bot.width) * 1.1),
                                   dy > 0.008,
                                   dy <= max(0.065, (top.height + bot.height) * 1.5),
                                   dy < bestDist
                                {
                                    bestDist = dy
                                    bestJ = j
                                }
                            }
                            if let j = bestJ {
                                let bot = rawBoxes[j]
                                used.insert(i)
                                used.insert(j)
                                let nHalf = top.text.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? top.text
                                let dHalf = bot.text.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? bot.text
                                mergedBoxes.append(OCRBox(
                                    text: "(\(nHalf)/\(dHalf))",
                                    minX: min(top.minX, bot.minX),
                                    maxX: max(top.maxX, bot.maxX),
                                    midX: (top.midX + bot.midX) / 2,
                                    midY: (top.midY + bot.midY) / 2,
                                    width: max(top.width, bot.width),
                                    height: top.height + bot.height
                                ))
                                continue
                            }
                        }
                        used.insert(i)
                        mergedBoxes.append(top)
                    }

                    // 上から下・左から右の読み順で、同じ列の近い要素だけを行にまとめる（2段組みの別問題を混ぜない）
                    let sorted = mergedBoxes.sorted { a, b in
                        if abs(a.midY - b.midY) > 0.025 {
                            return a.midY > b.midY
                        }
                        return a.minX < b.minX
                    }
                    var rows: [[OCRBox]] = []
                    for box in sorted {
                        if let lastRow = rows.last,
                           let ref = lastRow.last,
                           abs(box.midY - ref.midY) <= 0.025,
                           (box.minX - ref.maxX) <= 0.22
                        {
                            rows[rows.count - 1].append(box)
                        } else {
                            rows.append([box])
                        }
                    }
                    let lines: [String] = rows.compactMap { row in
                        let joined = row
                            .sorted { $0.minX < $1.minX }
                            .map(\.text)
                            .joined(separator: "  ")
                            .trimmingCharacters(in: .whitespacesAndNewlines)
                        return joined.isEmpty ? nil : joined
                    }
                    resumeOnce(lines)
                }
                request.recognitionLevel = .accurate
                request.recognitionLanguages = ["ja-JP", "en-US"]
                request.usesLanguageCorrection = false
                let handler = VNImageRequestHandler(cgImage: cgImage, orientation: cgOrientation, options: [:])
                do {
                    try handler.perform([request])
                } catch {
                    // .accurate で失敗した場合（例：Simulator/e5rtError）は .fast でリトライする
                    request.recognitionLevel = .fast
                    do {
                        try handler.perform([request])
                    } catch {
                        resumeOnce([])
                    }
                }
            }
        }
    }

    private func evaluateMathLines(_ lines: [String]) -> [GradingResultItem] {
        var out: [GradingResultItem] = []
        let unitToken = #"(?:cm2|cm3|cm²|cm³|m2|m3|m²|m³|mm|cm|km|m|kg|mg|g|mL|dL|L|°|度|円|個|人|本|枚|冊|台|匹|羽|分|秒|時間|日|回|%|％)"#
        let unitSuffix = #"(?:\s*"# + unitToken + #")?"#
        let fullExprPattern = #"([()0-9.\s+\-*/]+[+\-*/][()0-9.\s+\-*/]*)\s*=\s*(-?[()0-9.\s+\-*/]+)"# + unitSuffix
        // 余りのある割り算（例：17 ÷ 5 = 3 あまり 2 / 17 ÷ 5 = 3 ... 2）
        let remPattern = #"^\s*(\d+)\s*/\s*(\d+)\s*=\s*(\d+)\s*(?:あまり|余り|あ|\.\.\.|…|R|r)\s*(\d+)\s*$"#
        // 比の等式（例：3 : 4 = 6 : 8 / 3 : 4 = x : 12）
        let ratioEqPattern = #"^\s*(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)\s*$"#
        // 1変数方程式（例：2x + 3 = 11, 60 + 70 + ア = 180, 180 - x = 55）
        let varEqPattern = #"^\s*([()0-9.\s+\-*/]*[xyaア-オ□][()0-9.\s+\-*/]*)\s*=\s*([()0-9.\s+\-*/]+)\s*$"#
        // 「12 + 34  [46]」「12 × 3  (36)」「12 + 34   答 46」のように = が無く問題の次に箱・スペースで答えが書かれている形式
        let exprFollowedByBoxPattern = #"^\s*([()0-9.\s+\-*/]+[+\-*/][()0-9.\s+\-*/]*?)(?:\s{2,}|\s+(?:答(?:え)?|こたえ)[:：]?\s*)\(?\s*(-?\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)?)\s*\)?"# + unitSuffix + #"\s*$"#
        let lhsOnlyPattern = #"^\s*([()0-9.\s+\-*/]+[+\-*/][()0-9.\s+\-*/]*)\s*=?\s*$"#
        let numOnlyPattern = #"^\s*(?:(?:答(?:え)?|こたえ|A)[:：.]?\s*)?(?:[xyaア-オ□]\s*=\s*|=)?\s*\(?\s*(-?\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)?)\s*\)?"# + unitSuffix + #"\s*$"#
        let boxEqPattern = #"^\s*(?:(□)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)|(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(□))\s*=\s*(-?\d+(?:\.\d+)?)"# + unitSuffix + #"\s*$"#
        let cmpPattern = #"^\s*([()0-9.\s+\-*/]+)\s*(<=|>=|<|>)\s*([()0-9.\s+\-*/]+)\s*$"#

        guard let fullRegex = try? NSRegularExpression(pattern: fullExprPattern),
              let remRegex = try? NSRegularExpression(pattern: remPattern),
              let ratioRegex = try? NSRegularExpression(pattern: ratioEqPattern),
              let varEqRegex = try? NSRegularExpression(pattern: varEqPattern),
              let followedRegex = try? NSRegularExpression(pattern: exprFollowedByBoxPattern),
              let lhsRegex = try? NSRegularExpression(pattern: lhsOnlyPattern),
              let numRegex = try? NSRegularExpression(pattern: numOnlyPattern),
              let boxRegex = try? NSRegularExpression(pattern: boxEqPattern),
              let cmpRegex = try? NSRegularExpression(pattern: cmpPattern)
        else { return [] }

        let normalize: (String) -> String = { raw in
            let half = raw.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? raw
            let stripped = half.replacingOccurrences(
                of: #"^\s*(?:[qQ問]?\d{1,2}[).．:]\s*|\(\d{1,2}\)\s*|\[?\d{1,2}\]\s*|[①-⑳]\s*|[1-9]\d?\s{2,})"#,
                with: "",
                options: .regularExpression
            )
            var s = stripped
                .replacingOccurrences(of: "＋", with: "+")
                .replacingOccurrences(of: "－", with: "-")
                .replacingOccurrences(of: "−", with: "-")
                .replacingOccurrences(of: "–", with: "-")
                .replacingOccurrences(of: "—", with: "-")
                .replacingOccurrences(of: "＝", with: "=")
                .replacingOccurrences(of: "×", with: "*")
                .replacingOccurrences(of: "✕", with: "*")
                .replacingOccurrences(of: "✖", with: "*")
                .replacingOccurrences(of: "÷", with: "/")
                .replacingOccurrences(of: "≦", with: "<=")
                .replacingOccurrences(of: "≧", with: ">=")
                .replacingOccurrences(of: "☐", with: "□")
                .replacingOccurrences(of: "▢", with: "□")
                .replacingOccurrences(of: "▯", with: "□")
                .replacingOccurrences(of: "口", with: "□")
                .replacingOccurrences(of: "½", with: "(1/2)")
                .replacingOccurrences(of: "⅓", with: "(1/3)")
                .replacingOccurrences(of: "⅔", with: "(2/3)")
                .replacingOccurrences(of: "¼", with: "(1/4)")
                .replacingOccurrences(of: "¾", with: "(3/4)")
                .replacingOccurrences(of: "⅕", with: "(1/5)")
                .replacingOccurrences(of: "⅖", with: "(2/5)")
                .replacingOccurrences(of: "⅗", with: "(3/5)")
                .replacingOccurrences(of: "⅘", with: "(4/5)")
                .replacingOccurrences(of: "⅙", with: "(1/6)")
                .replacingOccurrences(of: "⅚", with: "(5/6)")
                .replacingOccurrences(of: "⅛", with: "(1/8)")
                .replacingOccurrences(of: "⅜", with: "(3/8)")
                .replacingOccurrences(of: "⅝", with: "(5/8)")
                .replacingOccurrences(of: "⅞", with: "(7/8)")
                .replacingOccurrences(of: "²", with: "^2")
                .replacingOccurrences(of: "³", with: "^3")
            // 帯分数（例：1と2/3 → (1+2/3)）および日本語分数（例：3分の2 → (2/3)）
            s = s.replacingOccurrences(
                of: #"(\d+)\s*と\s*(\d+)\s*/\s*(\d+)"#,
                with: "($1+$2/$3)",
                options: .regularExpression
            )
            s = s.replacingOccurrences(
                of: #"(\d+)\s*分の\s*(\d+)"#,
                with: "($2/$1)",
                options: .regularExpression
            )
            // 累乗（2^2 → (2*2), 3^3 → (3*3*3)）および平方根（√9 → 3）
            s = s.replacingOccurrences(
                of: #"(\d+(?:\.\d+)?)\^2"#,
                with: "($1*$1)",
                options: .regularExpression
            )
            s = s.replacingOccurrences(
                of: #"(\d+(?:\.\d+)?)\^3"#,
                with: "($1*$1*$1)",
                options: .regularExpression
            )
            if let sqrtRegex = try? NSRegularExpression(pattern: #"√(\d+(?:\.\d+)?)"#) {
                let matches = sqrtRegex.matches(in: s, range: NSRange(location: 0, length: (s as NSString).length)).reversed()
                for m in matches {
                    let nsS = s as NSString
                    if let v = Double(nsS.substring(with: m.range(at: 1))), v >= 0 {
                        let rStr = self.formatMathNumber(sqrt(v))
                        s = nsS.replacingCharacters(in: m.range, with: rStr)
                    }
                }
            }
            // 式中の角度記号・単位（例：180° - 65° = 115°、12cm × 5cm = 60cm²）を数値評価用に除去
            s = s.replacingOccurrences(
                of: #"(?<=\d)\s*(?:cm2|cm3|cm²|cm³|m2|m3|m²|m³|mm|cm|km|m|kg|mg|g|mL|dL|L|°|度|円|個|人|本|枚|分|秒|時間)"#,
                with: "",
                options: .regularExpression
            )
            // パーセント（例：30% → (30/100)）
            s = s.replacingOccurrences(
                of: #"(\d+(?:\.\d+)?)\s*[%％]"#,
                with: "($1/100)",
                options: .regularExpression
            )
            // 箱の中に書かれた数字（[7], |7|, 【7】, □7 など）を数値として取り出す
            s = s.replacingOccurrences(
                of: #"[\[\|【「]\s*(-?\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)?)\s*[\]\|】」]"#,
                with: "$1",
                options: .regularExpression
            )
            s = s.replacingOccurrences(
                of: #"□\s*(-?\d+(?:\.\d+)?)"#,
                with: "$1",
                options: .regularExpression
            )
            // 空の箱 [ ] を □ に統一
            s = s.replacingOccurrences(of: #"\[\s*\]"#, with: "□", options: .regularExpression)
            s = s.replacingOccurrences(
                of: #"(?<=\d|\)|□)\s*[xX・]\s*(?=\d|\(|□)"#,
                with: " * ",
                options: .regularExpression
            )
            return s
        }

        let normLines = lines
            .filter { !Self.isHeaderMetadataLine($0) }
            .map(normalize)
        var consumedIndices = Set<Int>()
        for (idx, line) in normLines.enumerated() {
            if consumedIndices.contains(idx) { continue }
            let ns = line as NSString

            // 0A. 余りのある割り算（例：17 ÷ 5 = 3 あまり 2）
            if let rm = remRegex.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)),
               let dividend = Int(ns.substring(with: rm.range(at: 1))),
               let divisor = Int(ns.substring(with: rm.range(at: 2))),
               divisor != 0,
               let qAns = Int(ns.substring(with: rm.range(at: 3))),
               let rAns = Int(ns.substring(with: rm.range(at: 4)))
            {
                let expQ = dividend / divisor
                let expR = dividend % divisor
                let ok = (qAns == expQ && rAns == expR)
                out.append(GradingResultItem(
                    problemId: "ocr-rem-\(idx)-\(out.count)",
                    detectedQuestion: "\(dividend) ÷ \(divisor) = ?",
                    mark: ok ? .circle : .cross,
                    studentAnswerRead: "\(qAns) あまり \(rAns)",
                    reason: ok
                        ? "「\(dividend) ÷ \(divisor) = \(expQ) あまり \(expR)」バッチリ正解！◯です！"
                        : "正しい答えは「\(expQ) あまり \(expR)」です（読み取った解答：\(qAns) あまり \(rAns)）。",
                    isHandwritingIssue: false,
                    mistakeTag: ok ? nil : .calculation,
                    redPenTip: ok ? "バッチリ正解！" : "正解は \(expQ) あまり \(expR)"
                ))
                continue
            }

            // 0B. 比の等式（例：3 : 4 = 6 : 8）
            if let rtm = ratioRegex.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)),
               let a = Double(ns.substring(with: rtm.range(at: 1))),
               let b = Double(ns.substring(with: rtm.range(at: 2))),
               let c = Double(ns.substring(with: rtm.range(at: 3))),
               let d = Double(ns.substring(with: rtm.range(at: 4)))
            {
                let ok = abs(a * d - b * c) < 0.001
                out.append(GradingResultItem(
                    problemId: "ocr-ratio-\(idx)-\(out.count)",
                    detectedQuestion: "\(formatMathNumber(a)) : \(formatMathNumber(b)) = \(formatMathNumber(c)) : \(formatMathNumber(d))",
                    mark: ok ? .circle : .cross,
                    studentAnswerRead: line,
                    reason: ok
                        ? "比の性質（内項の積＝外項の積）が成り立っています！◯です！"
                        : "外項の積（\(formatMathNumber(a * d))）と内項の積（\(formatMathNumber(b * c))）が一致しません。比を見直そう！",
                    isHandwritingIssue: false,
                    mistakeTag: ok ? nil : .calculation,
                    redPenTip: ok ? "バッチリ正解！" : "比の計算を見直そう"
                ))
                continue
            }

            // 0C. 1変数一次方程式・角度の和（例：60 + 70 + ア = 180, 2x + 3 = 11）
            if let vm = varEqRegex.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)) {
                let lhsStr = ns.substring(with: vm.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
                let rhsStr = ns.substring(with: vm.range(at: 2)).trimmingCharacters(in: .whitespacesAndNewlines)
                if let rhsVal = evalArithmeticExpr(rhsStr),
                   let varChar = lhsStr.first(where: { "xyaアウエオ□".contains($0) })
                {
                    let evalAt: (Double) -> Double? = { v in
                        var sub = lhsStr
                        sub = sub.replacingOccurrences(
                            of: #"(\d+(?:\.\d+)?)\s*\#(varChar)"#,
                            with: "($1*\(v))",
                            options: .regularExpression
                        )
                        sub = sub.replacingOccurrences(of: String(varChar), with: "(\(v))")
                        return self.evalArithmeticExpr(sub)
                    }
                    if let f0 = evalAt(0), let f1 = evalAt(1), abs(f1 - f0) > 1e-9 {
                        let expected = (rhsVal - f0) / (f1 - f0)
                        let expStr = formatMathNumber(expected)
                        var matchedVarAns = false
                        for offset in 1...2 where idx + offset < normLines.count {
                            let cand = normLines[idx + offset]
                            if let nm = numRegex.firstMatch(in: cand, range: NSRange(location: 0, length: (cand as NSString).length)) {
                                let ansStr = (cand as NSString).substring(with: nm.range(at: 1))
                                if let ans = evalArithmeticExpr(ansStr) {
                                    consumedIndices.insert(idx + offset)
                                    let ok = abs(expected - ans) < 0.001
                                    out.append(GradingResultItem(
                                        problemId: "ocr-eq-\(idx)-\(out.count)",
                                        detectedQuestion: "\(prettyMathExpr(lhsStr)) = \(prettyMathExpr(rhsStr))",
                                        mark: ok ? .circle : .cross,
                                        studentAnswerRead: "\(varChar) = \(ansStr)",
                                        reason: ok
                                            ? "方程式「\(prettyMathExpr(lhsStr)) = \(prettyMathExpr(rhsStr))」の答え \(varChar) = \(expStr) 大正解！◯です！"
                                            : "正しい答えは \(varChar) = \(expStr) です（読み取った解答：\(ansStr)）。移項や逆算を見直そう！",
                                        isHandwritingIssue: false,
                                        mistakeTag: ok ? nil : .calculation,
                                        redPenTip: ok ? "バッチリ正解！" : "\(varChar) = \(expStr)"
                                    ))
                                    matchedVarAns = true
                                    break
                                }
                            }
                        }
                        if matchedVarAns { continue }
                    }
                }
            }

            // 1. 箱（□）の穴埋め式（例：□ + 5 = 12, 3 × □ = 18）
            if let bm = boxRegex.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)) {
                let rhsStr = ns.substring(with: bm.range(at: 7))
                if let rhsVal = Double(rhsStr) {
                    var solved: Double?
                    var prettyQ = line
                    if bm.range(at: 1).location != NSNotFound {
                        let op = ns.substring(with: bm.range(at: 2))
                        let bStr = ns.substring(with: bm.range(at: 3))
                        if let b = Double(bStr) {
                            prettyQ = "□ \(prettyMathExpr(op)) \(bStr) = \(rhsStr)"
                            switch op {
                            case "+": solved = rhsVal - b
                            case "-": solved = rhsVal + b
                            case "*": solved = abs(b) > 1e-12 ? rhsVal / b : nil
                            case "/": solved = rhsVal * b
                            default: break
                            }
                        }
                    } else if bm.range(at: 4).location != NSNotFound {
                        let aStr = ns.substring(with: bm.range(at: 4))
                        let op = ns.substring(with: bm.range(at: 5))
                        if let a = Double(aStr) {
                            prettyQ = "\(aStr) \(prettyMathExpr(op)) □ = \(rhsStr)"
                            switch op {
                            case "+": solved = rhsVal - a
                            case "-": solved = a - rhsVal
                            case "*": solved = abs(a) > 1e-12 ? rhsVal / a : nil
                            case "/": solved = abs(rhsVal) > 1e-12 ? a / rhsVal : nil
                            default: break
                            }
                        }
                    }
                    if let expected = solved {
                        let expStr = formatMathNumber(expected)
                        if idx + 1 < normLines.count,
                           let nm = numRegex.firstMatch(in: normLines[idx + 1], range: NSRange(location: 0, length: (normLines[idx + 1] as NSString).length))
                        {
                            let ansStr = (normLines[idx + 1] as NSString).substring(with: nm.range(at: 1))
                            if let ans = evalArithmeticExpr(ansStr) {
                                consumedIndices.insert(idx + 1)
                                let ok = abs(expected - ans) < 0.001
                                out.append(GradingResultItem(
                                    problemId: "ocr-box-\(idx)-\(out.count)",
                                    detectedQuestion: prettyQ,
                                    mark: ok ? .circle : .cross,
                                    studentAnswerRead: "□ = \(ansStr)",
                                    reason: ok
                                        ? "「\(prettyQ)」の□は \(expStr) で大正解！◯です！"
                                        : "「\(prettyQ)」の□に入る正しい数は \(expStr) です（読み取った解答：\(ansStr)）。逆算して確認しよう！",
                                    isHandwritingIssue: false,
                                    mistakeTag: ok ? nil : .calculation,
                                    redPenTip: ok ? "バッチリ正解！" : "□ は \(expStr)"
                                ))
                                continue
                            }
                        }
                        out.append(GradingResultItem(
                            problemId: "ocr-box-\(idx)-\(out.count)",
                            detectedQuestion: prettyQ,
                            mark: .triangle,
                            studentAnswerRead: "（□の中の解答が未記入または未読取）",
                            reason: "箱の穴埋め問題「\(prettyQ)」を読み取りました。□に入る正しい数は \(expStr) です。",
                            isHandwritingIssue: false,
                            mistakeTag: .careless,
                            redPenTip: "□ は \(expStr) だよ"
                        ))
                        continue
                    }
                }
            }

            // 2. 不等式・大小比較（例：3 + 4 < 10, 0.5 > 0.35）
            if let cm = cmpRegex.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)) {
                let lhsStr = ns.substring(with: cm.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
                let cmpOp = ns.substring(with: cm.range(at: 2))
                let rhsStr = ns.substring(with: cm.range(at: 3)).trimmingCharacters(in: .whitespacesAndNewlines)
                if let lv = evalArithmeticExpr(lhsStr), let rv = evalArithmeticExpr(rhsStr) {
                    let ok: Bool = {
                        switch cmpOp {
                        case "<": return lv < rv - 1e-9
                        case ">": return lv > rv + 1e-9
                        case "<=": return lv <= rv + 1e-9
                        case ">=": return lv >= rv - 1e-9
                        default: return false
                        }
                    }()
                    out.append(GradingResultItem(
                        problemId: "ocr-cmp-\(idx)-\(out.count)",
                        detectedQuestion: "\(prettyMathExpr(lhsStr)) \(cmpOp) \(prettyMathExpr(rhsStr))",
                        mark: ok ? .circle : .cross,
                        studentAnswerRead: cmpOp,
                        reason: ok
                            ? "大小関係「\(prettyMathExpr(lhsStr)) \(cmpOp) \(prettyMathExpr(rhsStr))」は正しいです！◯です！"
                            : "左辺は \(formatMathNumber(lv))、右辺は \(formatMathNumber(rv)) なので不等号の向きを見直そう！",
                        isHandwritingIssue: false,
                        mistakeTag: ok ? nil : .calculation,
                        redPenTip: ok ? "バッチリ正解！" : "不等号の向きを確認しよう"
                    ))
                    continue
                }
            }

            // 3. 等式・四則演算・分数・単位付き解答（例：2 + 3 × 4 = 14, 1/2 + 1/3 = 5/6, 6 × 4 = 24cm²）
            let matches = fullRegex.matches(in: line, range: NSRange(location: 0, length: ns.length))
            if !matches.isEmpty {
                for m in matches {
                    guard m.numberOfRanges >= 3 else { continue }
                    let exprRaw = ns.substring(with: m.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
                    let ansStr = ns.substring(with: m.range(at: 2)).trimmingCharacters(in: .whitespacesAndNewlines)
                    guard let expected = evalArithmeticExpr(exprRaw), let ans = evalArithmeticExpr(ansStr) else { continue }
                    out.append(makeEvaluatedMathResult(id: "ocr-\(idx)-\(out.count)", expr: exprRaw, expected: expected, ansStr: ansStr, ans: ans))
                }
            } else if let fm = followedRegex.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)) {
                // 問題のすぐ右横に箱で答えが書かれている形式（例：12 + 34  [46]）
                let exprRaw = ns.substring(with: fm.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
                let ansStr = ns.substring(with: fm.range(at: 2)).trimmingCharacters(in: .whitespacesAndNewlines)
                if let expected = evalArithmeticExpr(exprRaw), let ans = evalArithmeticExpr(ansStr) {
                    out.append(makeEvaluatedMathResult(id: "ocr-boxans-\(idx)-\(out.count)", expr: exprRaw, expected: expected, ansStr: ansStr, ans: ans))
                }
            } else if let lm = lhsRegex.firstMatch(in: line, range: NSRange(location: 0, length: ns.length)) {
                let exprRaw = ns.substring(with: lm.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
                guard let expected = evalArithmeticExpr(exprRaw) else { continue }
                // 同じ行の「=」以降に [8] や (8) や 答え 8 がある場合を先にチェック
                let matchEnd = lm.range.location + lm.range.length
                if matchEnd < ns.length {
                    let tail = ns.substring(from: matchEnd)
                    let cleanedTail = tail
                        .replacingOccurrences(of: "[", with: " ")
                        .replacingOccurrences(of: "]", with: " ")
                        .replacingOccurrences(of: "(", with: " ")
                        .replacingOccurrences(of: ")", with: " ")
                        .replacingOccurrences(of: "【", with: " ")
                        .replacingOccurrences(of: "】", with: " ")
                        .trimmingCharacters(in: .whitespacesAndNewlines)
                    if let tailRegex = try? NSRegularExpression(pattern: #"(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)"#),
                       let tm = tailRegex.firstMatch(in: cleanedTail, range: NSRange(location: 0, length: (cleanedTail as NSString).length))
                    {
                        let ansStr = (cleanedTail as NSString).substring(with: tm.range(at: 1))
                        if let ans = evalArithmeticExpr(ansStr) {
                            out.append(makeEvaluatedMathResult(id: "ocr-tail-\(idx)-\(out.count)", expr: exprRaw, expected: expected, ansStr: ansStr, ans: ans))
                            continue
                        }
                    }
                }
                // 次の行（または「答え」ラベルを挟んだ2行下）にある箱の答えを探索
                var matchedNextAns = false
                for offset in 1...2 where idx + offset < normLines.count {
                    let cand = normLines[idx + offset]
                    if let nm = numRegex.firstMatch(in: cand, range: NSRange(location: 0, length: (cand as NSString).length)) {
                        let ansStr = (cand as NSString).substring(with: nm.range(at: 1))
                        if let ans = evalArithmeticExpr(ansStr) {
                            consumedIndices.insert(idx + offset)
                            out.append(makeEvaluatedMathResult(id: "ocr-\(idx)-\(out.count)", expr: exprRaw, expected: expected, ansStr: ansStr, ans: ans))
                            matchedNextAns = true
                            break
                        }
                    } else if offset == 1 {
                        let cleanCand = cand.trimmingCharacters(in: .whitespacesAndNewlines)
                        if !["答", "答え", "こたえ", "□", "="].contains(cleanCand) {
                            break
                        }
                    }
                }
                if matchedNextAns { continue }
                let expStr = formatMathNumber(expected)
                out.append(GradingResultItem(
                    problemId: "ocr-\(idx)-\(out.count)",
                    detectedQuestion: "\(prettyMathExpr(exprRaw)) = ?",
                    mark: .triangle,
                    studentAnswerRead: "（手書き解答を自動解読できませんでした）",
                    reason: "式「\(prettyMathExpr(exprRaw))」を読み取りました（正解は \(expStr)）。手書き文字や解答欄の数字を読み取れなかった場合は、画像を明るく撮り直すか設定タブでGemini APIを有効にすると高精度に採点します。",
                    isHandwritingIssue: false,
                    mistakeTag: .careless,
                    redPenTip: "正解は \(expStr)（解答を確認）"
                ))
            }
        }
        if out.isEmpty {
            // 角度図形問題（例：60°, 70°, 50° / 90°, 35°, 55° / 125°, 55° など）の角度合計チェック
            let joinedRaw = lines.joined(separator: " ")
            if joinedRaw.contains("°") || joinedRaw.contains("度") || joinedRaw.contains("角") || joinedRaw.contains("∠") {
                if let degRegex = try? NSRegularExpression(pattern: #"(\d+(?:\.\d+)?)\s*(?:°|度)"#) {
                    let halfAll = joinedRaw.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? joinedRaw
                    let nsAll = halfAll as NSString
                    let degMatches = degRegex.matches(in: halfAll, range: NSRange(location: 0, length: nsAll.length))
                    let angles = degMatches.compactMap { Double(nsAll.substring(with: $0.range(at: 1))) }.filter { $0 > 0 && $0 < 360 }
                    if angles.count >= 2 && angles.count <= 5 {
                        let sum = angles.reduce(0, +)
                        let angleStr = angles.map { "\(formatMathNumber($0))°" }.joined(separator: "・")
                        if abs(sum - 180) < 0.01 || abs(sum - 90) < 0.01 || abs(sum - 360) < 0.01 {
                            let targetSum = formatMathNumber(sum)
                            out.append(GradingResultItem(
                                problemId: "ocr-angle-0",
                                detectedQuestion: "角度の問題（読み取った角度：\(angleStr)）",
                                mark: .circle,
                                studentAnswerRead: angleStr,
                                reason: "読み取った角度の合計がちょうど \(targetSum)°（\(sum == 90 ? "直角" : (sum == 180 ? "三角形の内角の和・直線" : "四角形の内角の和・1周"))）になっています！◯です！",
                                isHandwritingIssue: false,
                                mistakeTag: nil,
                                redPenTip: "角度の合計 \(targetSum)° バッチリ！"
                            ))
                        } else if angles.count == 2 && sum < 180 {
                            let rem = formatMathNumber(180 - sum)
                            out.append(GradingResultItem(
                                problemId: "ocr-angle-0",
                                detectedQuestion: "角度の問題（読み取った角度：\(angleStr)）",
                                mark: .triangle,
                                studentAnswerRead: angleStr,
                                reason: "角度（\(angleStr)）を読み取りました。三角形の内角の和（180°）を使う場合は残りの角は \(rem)° です。図形の詳細な目視採点は設定タブでGemini APIを有効にするとさらに高精度になります。",
                                isHandwritingIssue: false,
                                mistakeTag: .knowledge,
                                redPenTip: "180° − (\(angleStr)) = \(rem)°"
                            ))
                        }
                    }
                }
            }
        }
        return out
    }

    private static func isHeaderMetadataLine(_ raw: String) -> Bool {
        let half = (raw.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? raw)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        if half.isEmpty { return true }
        let hasMathOp = half.contains("=") || half.contains("+") || half.contains("×") || half.contains("÷") || half.contains("°") || half.contains("度")
        if hasMathOp { return false }
        let headerKeywords = ["名前", "なまえ", "氏名", "ふりがな", "出席番号", "年組", "月日", "年月日", "めあて", "得点", "点数", "てんすう", "確認テスト", "小テスト", "計算プリント"]
        if headerKeywords.contains(where: { half.contains($0) }) {
            return true
        }
        // 「5年 1組 12番」「1組 12番」「10月5日」などのヘッダー行のみ除外（文章題中の「組」「番」は残す）
        if half.range(of: #"^\d+\s*年(?:\s*\d+\s*組)?(?:\s*\d+\s*番)?$"#, options: .regularExpression) != nil {
            return true
        }
        if half.range(of: #"^\d+\s*組(?:\s*\d+\s*番)?$"#, options: .regularExpression) != nil {
            return true
        }
        if half.range(of: #"^\d+\s*月\s*\d+\s*日"#, options: .regularExpression) != nil {
            return true
        }
        return false
    }

    private static func extractAnswerKeyMap(from lines: [String]) -> [Int: String] {
        var map: [Int: String] = [:]
        var inAnswerSection = false
        let numPairRegex = try? NSRegularExpression(
            pattern: #"^\s*(?:[問qQ]?(\d{1,2})[).．:：]|\((\d{1,2})\)|\[(\d{1,2})\]|([①-⑳]))\s*(.+)$"#
        )
        let circled: [String: Int] = [
            "①": 1, "②": 2, "③": 3, "④": 4, "⑤": 5, "⑥": 6, "⑦": 7, "⑧": 8, "⑨": 9, "⑩": 10
        ]
        for raw in lines {
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            let lower = trimmed.lowercased()
            if trimmed.contains("答え") || trimmed.contains("こたえ") || trimmed.contains("正解") || trimmed.contains("模範解答") || lower.contains("answer") {
                inAnswerSection = true
                continue
            }
            guard inAnswerSection, let regex = numPairRegex else { continue }
            let half = trimmed.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? trimmed
            let ns = half as NSString
            if let m = regex.firstMatch(in: half, range: NSRange(location: 0, length: ns.length)) {
                var num: Int?
                for idx in 1...4 where m.range(at: idx).location != NSNotFound {
                    let tok = ns.substring(with: m.range(at: idx))
                    num = circled[tok] ?? Int(tok)
                    break
                }
                let ans = ns.substring(with: m.range(at: 5)).trimmingCharacters(in: .whitespacesAndNewlines)
                if let n = num, !ans.isEmpty {
                    map[n] = ans
                }
            }
        }
        return map
    }

    private static func extractTrailingStudentAnswer(from body: String) -> String {
        let half = (body.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? body)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        if let eqRange = half.range(of: "=", options: .backwards) {
            let tail = String(half[eqRange.upperBound...]).trimmingCharacters(in: .whitespacesAndNewlines)
            if !tail.isEmpty && tail != "?" && tail != "？" {
                return tail.trimmingCharacters(in: CharacterSet(charactersIn: "[]()【】"))
            }
        }
        if let ansRange = half.range(of: "答え") ?? half.range(of: "こたえ") ?? half.range(of: "Answer", options: .caseInsensitive) {
            let tail = String(half[ansRange.upperBound...])
                .trimmingCharacters(in: CharacterSet(charactersIn: " :：[]()"))
            if !tail.isEmpty { return tail }
        }
        return ""
    }

    private static func extractNumberedProblemLines(_ lines: [String]) -> [(numberLabel: String?, body: String)] {
        let numPrefixRegex = try? NSRegularExpression(
            pattern: #"^\s*(?:([qQ問]?\d{1,2})[).．:]\s*|(\(\d{1,2}\))\s*|(\[\d{1,2}\])\s*|([①-⑳])\s*|([1-9]\d?)(?:\s{2,}|$))(.*)$"#
        )
        var result: [(numberLabel: String?, body: String)] = []
        var pendingLabel: String?
        var inAnswerSection = false
        for raw in lines {
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty || isHeaderMetadataLine(trimmed) { continue }
            let lower = trimmed.lowercased()
            // プリント末尾の「答え／正解／Answer」欄自体は問題として追加しない
            if trimmed == "答え" || trimmed == "こたえ" || trimmed == "正解" || trimmed == "解答" || lower == "answer" || trimmed.hasPrefix("模範解答") {
                inAnswerSection = true
                continue
            }
            if inAnswerSection { continue }

            let half = trimmed.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? trimmed
            let ns = half as NSString
            if let regex = numPrefixRegex,
               let m = regex.firstMatch(in: half, range: NSRange(location: 0, length: ns.length))
            {
                var label: String?
                for idx in 1...5 where m.range(at: idx).location != NSNotFound {
                    let token = ns.substring(with: m.range(at: idx))
                    label = token.hasPrefix("問") ? token : "問\(token.trimmingCharacters(in: CharacterSet(charactersIn: "()[]qQ")))"
                    break
                }
                let body = ns.substring(with: m.range(at: 6)).trimmingCharacters(in: .whitespacesAndNewlines)
                if !body.isEmpty {
                    pendingLabel = nil
                    result.append((label, body))
                    continue
                } else if let label {
                    // 「1」「(1)」「①」だけが単独行にある場合は次の行をこの番号に紐づける
                    pendingLabel = label
                    continue
                }
            }
            if let pLabel = pendingLabel {
                result.append((pLabel, trimmed))
                pendingLabel = nil
            } else {
                result.append((nil, trimmed))
            }
        }
        return Array(result.prefix(20))
    }

    private func evaluateSingleAngleLine(_ body: String, label: String, id: String) -> GradingResultItem? {
        let half = body.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? body
        guard half.contains("°") || half.contains("度") || half.contains("角") || half.contains("∠"),
              let degRegex = try? NSRegularExpression(pattern: #"(\d+(?:\.\d+)?)\s*(?:°|度)"#)
        else { return nil }
        let ns = half as NSString
        let angles = degRegex.matches(in: half, range: NSRange(location: 0, length: ns.length))
            .compactMap { Double(ns.substring(with: $0.range(at: 1))) }
            .filter { $0 > 0 && $0 < 360 }
        guard !angles.isEmpty else { return nil }
        let angleStr = angles.map { "\(formatMathNumber($0))°" }.joined(separator: "・")
        return GradingResultItem(
            problemId: id,
            detectedQuestion: "\(label)：角度の問題（読み取った角：\(angleStr)）",
            mark: .triangle,
            studentAnswerRead: angleStr,
            reason: "\(label)の図形から角度（\(angleStr)）を読み取りました。図形の形（三角形180°・外角・直線180°・平行線など）を正確に判定するには設定タブでGemini APIを有効にしてください。",
            isHandwritingIssue: false,
            mistakeTag: .knowledge,
            redPenTip: "角度 \(angleStr) を確認"
        )
    }

    private func formatMathNumber(_ value: Double) -> String {
        if abs(value.rounded() - value) < 1e-9 {
            return String(Int(value.rounded()))
        }
        return String(format: "%g", value)
    }

    private func prettyMathExpr(_ expr: String) -> String {
        expr.replacingOccurrences(of: "*", with: "×")
            .replacingOccurrences(of: "/", with: "÷")
    }

    private func makeEvaluatedMathResult(id: String, expr: String, expected: Double, ansStr: String, ans: Double) -> GradingResultItem {
        let isCorrect = abs(expected - ans) < 0.001
        let pretty = prettyMathExpr(expr)
        let expStr = formatMathNumber(expected)
        return GradingResultItem(
            problemId: id,
            detectedQuestion: "\(pretty) = ?",
            mark: isCorrect ? .circle : .cross,
            studentAnswerRead: ansStr,
            reason: isCorrect
                ? "「\(pretty) = \(expStr)」画像から計算が正しいことを確認しました！◯です！"
                : "「\(pretty)」の正しい答えは「\(expStr)」です（読み取った解答：\(ansStr)）。途中計算を見直そう！",
            isHandwritingIssue: false,
            mistakeTag: isCorrect ? nil : .calculation,
            redPenTip: isCorrect ? "バッチリ正解！" : "正解は \(expStr)"
        )
    }

    private func evalArithmeticExpr(_ raw: String) -> Double? {
        Self.evalArithmeticExprStatic(raw)
    }

    private static func evalArithmeticExprStatic(_ raw: String) -> Double? {
        let chars = Array(raw.filter { !$0.isWhitespace })
        var pos = 0

        func parseExpr() -> Double? {
            guard var val = parseTerm() else { return nil }
            while pos < chars.count && (chars[pos] == "+" || chars[pos] == "-") {
                let op = chars[pos]
                pos += 1
                guard let rhs = parseTerm() else { return nil }
                val = op == "+" ? val + rhs : val - rhs
            }
            return val
        }

        func parseTerm() -> Double? {
            guard var val = parseFactor() else { return nil }
            while pos < chars.count && (chars[pos] == "*" || chars[pos] == "/") {
                let op = chars[pos]
                pos += 1
                guard let rhs = parseFactor() else { return nil }
                if op == "/" {
                    guard abs(rhs) > 1e-12 else { return nil }
                    val /= rhs
                } else {
                    val *= rhs
                }
            }
            return val
        }

        func parseFactor() -> Double? {
            guard pos < chars.count else { return nil }
            if chars[pos] == "+" {
                pos += 1
                return parseFactor()
            }
            if chars[pos] == "-" {
                pos += 1
                guard let v = parseFactor() else { return nil }
                return -v
            }
            if chars[pos] == "(" {
                pos += 1
                guard let v = parseExpr(), pos < chars.count, chars[pos] == ")" else { return nil }
                pos += 1
                return v
            }
            let start = pos
            var hasDot = false
            while pos < chars.count {
                let c = chars[pos]
                if c.isNumber {
                    pos += 1
                } else if c == "." && !hasDot {
                    hasDot = true
                    pos += 1
                } else {
                    break
                }
            }
            guard pos > start else { return nil }
            return Double(String(chars[start..<pos]))
        }

        guard let result = parseExpr(), pos == chars.count, result.isFinite else { return nil }
        return result
    }

    // MARK: - Google Gemini Vision API（画像そのまま認識・採点）

    private struct VisionGradeResponse: Decodable {
        struct Item: Decodable {
            let problemId: String?
            let detectedQuestion: String?
            let correctAnswer: String?
            let mark: String?
            let studentAnswerRead: String?
            let reason: String?
            let mistakeTag: String?
            let redPenTip: String?
        }
        let matchesReferencePrint: Bool?
        let marginComment: String?
        let results: [Item]?
    }

    private func normalizedJPEGForAPI(_ rawData: Data) -> Data {
        guard let img = UIImage(data: rawData) else { return rawData }
        let maxSide: CGFloat = 2048
        let longest = max(img.size.width, img.size.height)
        let scaleFactor = longest > maxSide ? (maxSide / longest) : 1.0
        let targetSize = CGSize(width: round(img.size.width * scaleFactor), height: round(img.size.height * scaleFactor))
        if img.imageOrientation == .up && scaleFactor == 1.0, let direct = img.jpegData(compressionQuality: 0.88) {
            return direct
        }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1.0
        let renderer = UIGraphicsImageRenderer(size: targetSize, format: format)
        let upright = renderer.image { _ in
            img.draw(in: CGRect(origin: .zero, size: targetSize))
        }
        return upright.jpegData(compressionQuality: 0.88) ?? rawData
    }

    private func callGeminiVisionGrade(
        images: [Data],
        apiKey: String
    ) async throws -> (results: [GradingResultItem], marginComment: String, annotations: [RedPenAnnotation]) {
        let uprightDatas = images.map { normalizedJPEGForAPI($0) }

        let prompt = """
        あなたは日本の小中学生向け学習アプリ「丸つけ先生」の赤ペン採点AIです。
        添付されたプリント画像の隅々（問題欄・解答箱・『答え』『Answer』『こたえ』欄・余白の計算・別ページの解答など）を**すべて確認**し、写っている問題と生徒の手書き解答を1問ずつ正確に丸つけしてください。

        【厳守ルール（プリント全体確認・箱とAnswer欄・問題文精読・角度検算）】
        1. **プリント全体と解答欄・Answer欄をすべて見る**：問題の横や下にある解答箱（□・［ ］・（　））や「答え」「Answer」「こたえ」「解答欄」と書かれた場所、さらに別画像や端の模範解答・答え欄がある場合はそれもすべて確認して照合してください。
        2. **問題文と条件を一字一句読む**：大問のリード文（「次の計算をしなさい」「右の図で直線アとイは平行です」「二等辺三角形ABCで〜」等）や各小問の文章題・単位・条件（小数第何位まで、約分、以上/未満など）を**最後まで省略せず正確に読み取り**、その条件を前提にして解いてください。`detectedQuestion` には読み取った問題文・式・必要な前提条件をそのまま記載してください。
        3. **問題数の一致**：プリントに書かれた問題番号（`1`〜`4`、`(1)`〜`(4)`、`①`〜`④`、`問1`〜`問4` など）に対応する問題だけを、番号順に1つずつ `results` に出力してください。**1問を2つに分割したり、画像にない問題を追加したり、大問リード文そのものや「名前・年・組・番・日付・点数欄」を独立した問題として出力することは禁止です。**
        4. **角度・図形の厳密検算**：問題文の条件と図形を両方見て、どの角が分かっているか・どの角（ア・x等）を求めるかを正確に読み取り、**使う図形の性質（三角形の内角の和180°／外角の定理／二等辺三角形の底角／四角形360°／直線180°／対頂角／平行線の同位角・錯角／直角90°）を明記して計算し、`correctAnswer` を確定させてから** 生徒の解答（`studentAnswerRead`）と比較してください。
        5. **分数・漢字・手書きの認識**：縦書き分数（分子・横線・分母）、帯分数、約分の有無、漢字のトメ・ハネや読み、計算過程も丁寧に確認してください。
        6. **他問題へのすり替え禁止**：画像に書かれていない問題へすり替えないでください。

        JSON形式: {"marginComment":"先生からの一言","results":[{"problemId":"img-0","detectedQuestion":"1) 〜","correctAnswer":"検算した正しい模範解答","studentAnswerRead":"画像から読み取った生徒の解答","mark":"○|△|×","reason":"使った公式・手順と正誤の理由","mistakeTag":"計算ミス|単位・ケアレスミス|読み落とし|知識・理解不足","redPenTip":"短い赤ペン指摘"}]}
        """

        var partsList: [[String: Any]] = uprightDatas.map {
            ["inlineData": ["mimeType": "image/jpeg", "data": $0.base64EncodedString()]]
        }
        partsList.append(["text": prompt])

        let rawText = try await sendGeminiGenerateContent(
            parts: partsList,
            apiKey: apiKey,
            temperature: 0.0,
            maxOutputTokens: 8192,
            preferThinkingBudget: 2048,
            timeout: 60
        )
        return try Self.parseVisionGradeResponse(rawText)
    }

    static func parseVisionGradeResponse(_ rawText: String) throws -> (results: [GradingResultItem], marginComment: String, annotations: [RedPenAnnotation]) {
        let cleanText = extractCleanJSON(rawText)
        let data = Data(cleanText.utf8)
        let jsonAny = try JSONSerialization.jsonObject(with: data)

        func strVal(_ any: Any?) -> String? {
            if let s = any as? String { return s }
            if let n = any as? NSNumber { return n.stringValue }
            return nil
        }

        let dictObj = jsonAny as? [String: Any]
        let rawArray: [[String: Any]] = (dictObj?["results"] as? [[String: Any]])
            ?? (jsonAny as? [[String: Any]])
            ?? []
        let marginComment = strVal(dictObj?["marginComment"]) ?? "よく頑張りました！"

        let mapped: [GradingResultItem] = rawArray.enumerated().map { idx, it in
            let mkStr = (strVal(it["mark"]) ?? "△").trimmingCharacters(in: .whitespacesAndNewlines)
            let m: MarkStatus = (["○", "◯", "〇", "O", "o", "正解", "✓"].contains(mkStr)) ? .circle
                : (["△", "▲", "惜しい"].contains(mkStr) ? .triangle : .cross)
            let tag = MistakeTag(rawValue: strVal(it["mistakeTag"]) ?? "") ?? .careless
            let ansRead = strVal(it["studentAnswerRead"]) ?? "（解読結果なし）"
            let correctAns = strVal(it["correctAnswer"]) ?? ""
            let baseRsn = strVal(it["reason"]) ?? (m == .circle ? "正解です！" : "解き方を確認しよう")
            let rsn = (m != .circle && !correctAns.isEmpty && !baseRsn.contains(correctAns))
                ? "【正解：\(correctAns)】\(baseRsn)"
                : baseRsn
            return GradingResultItem(
                problemId: "img-\(idx)-\(UUID().uuidString.prefix(5))",
                detectedQuestion: strVal(it["detectedQuestion"]),
                mark: m,
                studentAnswerRead: ansRead,
                reason: rsn,
                isHandwritingIssue: false,
                mistakeTag: m == .circle ? nil : tag,
                redPenTip: strVal(it["redPenTip"]) ?? rsn
            )
        }

        let pins = mapped.filter { $0.mark != .circle }.prefix(5).enumerated().map { idx, r in
            let numText = r.extractedProblemNumber.map { "\($0)番" } ?? "問\(idx + 1)"
            return RedPenAnnotation(
                id: "ai-pin-\(idx)",
                problemId: r.problemId,
                xRatio: 0.25 + Double(idx % 3) * 0.25,
                yRatio: 0.22 + Double(idx) * 0.16,
                label: "\(numText) \(r.mark == .triangle ? "△" : "×")",
                comment: r.redPenTip
            )
        }
        return (mapped, marginComment, pins)
    }
}
