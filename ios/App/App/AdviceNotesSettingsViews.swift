import AuthenticationServices
import PhotosUI
import StoreKit
import SwiftUI
import UIKit

// MARK: - 勉強法アドバイス & 学校ノート共有タブ
struct AdviceAndNotesTabView: View {
    @EnvironmentObject var store: AppStore

    enum SubSection: String, CaseIterable, Identifiable {
        case advice = "勉強法アドバイス"
        case notes = "学校ノート共有"
        var id: String { rawValue }
    }

    @State private var section: SubSection = .advice
    @State private var noteSubject: Subject = .math
    @State private var noteTitle: String = ""
    @State private var noteMemo: String = ""
    @State private var notePickerItem: PhotosPickerItem?
    @State private var noteImageData: Data?

    var body: some View {
        NavigationStack {
            ZStack {
                NotebookBackdropView()

                ScrollView {
                    VStack(spacing: 14) {
                        Picker("セクション", selection: $section) {
                            ForEach(SubSection.allCases) { s in
                                Text(s.rawValue).tag(s)
                            }
                        }
                        .pickerStyle(.segmented)

                        if section == .advice {
                            studyAdviceContent
                        } else {
                            schoolNotesContent
                        }
                    }
                    .padding(14)
                }
            }
            .navigationTitle("勉強法・ノート")
            .navigationBarTitleDisplayMode(.inline)
            .onChange(of: notePickerItem) { _, item in
                guard let item else { return }
                Task {
                    if let d = try? await item.loadTransferable(type: Data.self) {
                        noteImageData = AppStore.compressNoteImage(d) ?? d
                    }
                }
            }
        }
    }

    private var studyAdviceContent: some View {
        let mins = store.settings.dailyTargetMinutes
        let calcMins = max(10, Int(Double(mins) * 0.25))
        let mainMins = max(15, Int(Double(mins) * 0.45))
        let revMins = max(10, mins - calcMins - mainMins)

        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 8) {
                Label("\(store.settings.grade.rawValue)・1日\(mins)分の黄金時間配分", systemImage: "clock.badge.checkmark.fill")
                    .font(.headline.bold())
                    .foregroundStyle(Color.redPen)

                Text(timeEvaluationText(grade: store.settings.grade, minutes: mins))
                    .font(.subheadline)

                HStack(spacing: 8) {
                    timePill(title: "基礎計算・漢字", mins: calcMins, color: .blue)
                    timePill(title: "記述・思考演習", mins: mainMins, color: Color.redPen)
                    timePill(title: "赤ペン解き直し", mins: revMins, color: Color.hanamaruGold)
                }
            }
            .padding(14)
            .officialGlassCard(cornerRadius: 16)

            VStack(alignment: .leading, spacing: 10) {
                Text("\(store.settings.targetExam.examTitle)・模試に勝つ5教科別メソッド")
                    .font(.headline.bold())

                strategyRow(subject: "国語", tip: "条件記述は「結論＋本文の根拠」をセットで書く練習を毎日1題続けよう。")
                strategyRow(subject: "算数・数学", tip: "大問1の計算は途中式を縦に揃えて符号ミスをゼロに。見直しだけで+15点狙えます。")
                strategyRow(subject: "英語", tip: "主語と動詞を真っ先に捉えるスラッシュ読みと、自分の意見＋理由の2文英作文を習慣化。")
                strategyRow(subject: "理科", tip: "実験の「対照実験の条件」と計算結果の「単位（V, A, g, %）」を必ず指差し確認。")
                strategyRow(subject: "社会", tip: "地図・統計グラフの読み取りは「増減の特徴＋背景理由」を短い一文でまとめる。")
            }
            .padding(14)
            .officialGlassCard(cornerRadius: 16)
        }
    }

    private func timeEvaluationText(grade: GradeLevel, minutes: Int) -> String {
        if grade.isElementary {
            return minutes >= 45
                ? "小学生で1日\(minutes)分の学習習慣はとても優秀です！疲れる前に基礎計算と赤ペン直しをテンポよく進めましょう。"
                : "まずは毎日\(minutes)分を同じ時刻に続けるのが大正解です。慣れたら+15分ずつ伸ばしていきましょう。"
        } else {
            return minutes >= 60
                ? "中学生で毎日\(minutes)分確保できていれば、\(store.settings.targetExam.mockTitle)の基礎〜標準記述までしっかりカバーできます！"
                : "部活で忙しい日も\(minutes)分の集中プリントで学習ゼロの日を作らないことが合格への最短ルートです。"
        }
    }

    private func timePill(title: String, mins: Int, color: Color) -> some View {
        VStack(spacing: 3) {
            Text(title)
                .font(.caption2.bold())
                .foregroundStyle(color)
            Text("\(mins)分")
                .font(.subheadline.weight(.black))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 9)
        .background(color.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
    }

    private func strategyRow(subject: String, tip: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text("■ \(subject)")
                .font(.subheadline.bold())
                .foregroundStyle(Color.redPen)
            Text(tip)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }

    private var schoolNotesContent: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 10) {
                Text("学校の授業ノート・板書を共有してプリント連動")
                    .font(.headline.bold())
                Text("登録した単元は、次回の「新しい1週間を作成」で最優先で復習問題になります。")
                    .font(.caption)
                    .foregroundStyle(.secondary)

                Picker("教科", selection: $noteSubject) {
                    ForEach(Subject.allCases) { s in
                        Text(s.rawValue).tag(s)
                    }
                }
                .pickerStyle(.segmented)

                TextField("単元タイトル（例：比例と反比例、電流と磁界）", text: $noteTitle)
                    .textFieldStyle(.roundedBorder)

                TextField("先生が強調していたポイント・メモ", text: $noteMemo)
                    .textFieldStyle(.roundedBorder)

                HStack(spacing: 10) {
                    PhotosPicker(selection: $notePickerItem, matching: .images) {
                        Label(noteImageData == nil ? "ノート写真を追加" : "写真を選択済み", systemImage: "photo")
                            .font(.caption.bold())
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .officialGlassCard(cornerRadius: 12)
                    }

                    Button {
                        store.addSchoolNote(subject: noteSubject, title: noteTitle, memo: noteMemo, imageData: noteImageData)
                        noteTitle = ""
                        noteMemo = ""
                        noteImageData = nil
                    } label: {
                        Label("ノートを登録", systemImage: "plus.circle.fill")
                            .font(.caption.bold())
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(Color.redPen, in: RoundedRectangle(cornerRadius: 12))
                            .foregroundStyle(.white)
                    }
                }
            }
            .padding(14)
            .officialGlassCard(cornerRadius: 16)

            ForEach(store.schoolNotes) { note in
                HStack(alignment: .top, spacing: 10) {
                    if let d = note.imageJPEGData, let ui = UIImage(data: d) {
                        Image(uiImage: ui)
                            .resizable()
                            .scaledToFill()
                            .frame(width: 64, height: 64)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text(note.subject.rawValue)
                                .font(.caption2.bold())
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Color.redPen.opacity(0.12), in: Capsule())
                                .foregroundStyle(Color.redPen)
                            Text(note.title)
                                .font(.subheadline.bold())
                            Spacer()
                            Button(role: .destructive) {
                                store.deleteSchoolNote(note.id)
                            } label: {
                                Image(systemName: "trash")
                                    .font(.caption)
                            }
                        }
                        if !note.memo.isEmpty {
                            Text(note.memo)
                                .font(.caption)
                        }
                        Text(note.aiSummary)
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(12)
                .officialGlassCard(cornerRadius: 14)
            }
        }
    }
}

// MARK: - 設定・アカウント・Apple Payプランタブ
struct SettingsAndPlanTabView: View {
    @EnvironmentObject var store: AppStore

    @State private var draft: StudySettings = StudySettings()
    @State private var reminderDate: Date = Date()
    @State private var apiKeyInput: String = ""
    @State private var apiTestStatus: (ok: Bool, text: String)? = nil
    @State private var showBugReportSheet: Bool = false
    @State private var showAuthSheet: Bool = false
    @State private var showPlanSheet: Bool = false
    @State private var familyCodeInput: String = ""
    @State private var cheerInput: String = ""
    @State private var showDeleteAccountAlert: Bool = false
    @State private var legalDoc: LegalDocumentSheet.DocType?
    @StateObject private var settingsStoreKit = StoreKitPurchaseManager()

    var body: some View {
        NavigationStack {
            ZStack {
                NotebookBackdropView()

                ScrollView {
                    VStack(spacing: 14) {
                        accountAndPlanCard
                        studentProfileCard
                        problemCountAndSubjectsCard
                        personaCard
                        familyLinkCard
                        reminderAndSecurityCard
                        legalAndSupportCard

                        Button {
                            let comps = Calendar.current.dateComponents([.hour, .minute], from: reminderDate)
                            draft.reminderHour = comps.hour ?? 17
                            draft.reminderMinute = comps.minute ?? 0
                            let trimmedKey = apiKeyInput.trimmingCharacters(in: .whitespacesAndNewlines)
                            if !trimmedKey.isEmpty {
                                draft.externalAiConsentGranted = true
                            }
                            store.updateSettings(draft, newApiKey: trimmedKey.isEmpty ? nil : trimmedKey, clearKey: false)
                            apiKeyInput = ""
                        } label: {
                            Label("設定を保存する", systemImage: "checkmark.circle.fill")
                                .font(.headline.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(Color.redPen, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                                .foregroundStyle(.white)
                        }
                    }
                    .padding(14)
                }
            }
            .navigationTitle("設定・プラン")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear { syncFromStore() }
            .sheet(isPresented: $showAuthSheet, onDismiss: syncFromStore) {
                AccountAuthSheet()
                    .environmentObject(store)
            }
            .sheet(isPresented: $showPlanSheet, onDismiss: syncFromStore) {
                ApplePayPlanSheet()
                    .environmentObject(store)
            }
            .sheet(item: $legalDoc) { doc in
                LegalDocumentSheet(docType: doc)
            }
            .sheet(isPresented: $showBugReportSheet) {
                BugReportSheet()
                    .environmentObject(store)
            }
            .alert("アカウントを削除しますか？", isPresented: $showDeleteAccountAlert) {
                Button("キャンセル", role: .cancel) {}
                Button("削除する", role: .destructive) {
                    store.deleteCurrentAccount()
                    syncFromStore()
                }
            } message: {
                Text("現在のアカウント情報と端末内の学習データ（プリント・まちがい集・ノート）をすべて削除し、初期状態に戻します。この操作は取り消せません。")
            }
        }
    }

    private func syncFromStore() {
        draft = store.settings
        var comps = DateComponents()
        comps.hour = store.settings.reminderHour
        comps.minute = store.settings.reminderMinute
        reminderDate = Calendar.current.date(from: comps) ?? Date()
    }

    private var accountAndPlanCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text("\(store.currentUser.displayName)（\(store.currentUser.role.rawValue)）")
                        .font(.headline.bold())
                    if store.currentUser.hasActivePro {
                        HStack(spacing: 6) {
                            Image(systemName: "crown.fill")
                                .foregroundStyle(Color.hanamaruGold)
                            Text("現在：\(store.currentUser.billingCycle?.title ?? "Proプラン") 有効")
                                .font(.caption.bold())
                                .foregroundStyle(Color.redPen)
                        }
                        if let exp = store.currentUser.planExpiresAt {
                            Text("有効期限：\(exp.formatted(date: .numeric, time: .shortened)) まで")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                        }
                    } else {
                        Text("現在：無料プラン（1日5問まで）")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                Spacer()
                Button {
                    showAuthSheet = true
                } label: {
                    Text(store.currentUser.id == "guest" ? "登録 / ログイン" : "切替")
                        .font(.caption.bold())
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .officialGlassCard(cornerRadius: 12)
                }
            }

            HStack(spacing: 8) {
                Button {
                    showPlanSheet = true
                } label: {
                    Label(
                        store.currentUser.hasActivePro ? "プラン変更・確認" : "7日短期パス ¥250 / Proを解放",
                        systemImage: "apple.logo"
                    )
                    .font(.subheadline.bold())
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 11)
                    .background(Color.black, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .foregroundStyle(.white)
                }

                if store.currentUser.id != "guest" {
                    Button {
                        store.logoutToGuest()
                        syncFromStore()
                    } label: {
                        Text("ログアウト")
                            .font(.caption.bold())
                            .padding(.horizontal, 12)
                            .padding(.vertical, 11)
                            .officialGlassCard(cornerRadius: 12)
                    }
                }
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var studentProfileCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("生徒プロフィール・用紙サイズ")
                .font(.subheadline.bold())

            TextField("氏名（プリントに印字）", text: $draft.studentName)
                .textFieldStyle(.roundedBorder)

            HStack(spacing: 8) {
                TextField("学校名（任意）", text: $draft.schoolName)
                    .textFieldStyle(.roundedBorder)
                TextField("組・クラス（任意）", text: $draft.className)
                    .textFieldStyle(.roundedBorder)
            }

            HStack {
                Text("学年")
                    .font(.caption.bold())
                Spacer()
                Picker("学年", selection: $draft.grade) {
                    ForEach(GradeLevel.allCases) { g in
                        Text(g.rawValue).tag(g)
                    }
                }
                .pickerStyle(.menu)
            }

            HStack {
                Text("志望入試・地域")
                    .font(.caption.bold())
                Spacer()
                Picker("志望入試・地域", selection: $draft.targetExam) {
                    ForEach(ExamTargetRegion.allCases) { region in
                        Text(region.rawValue).tag(region)
                    }
                }
                .pickerStyle(.menu)
            }

            HStack {
                Text("レベル")
                    .font(.caption.bold())
                Spacer()
                Picker("レベル", selection: $draft.difficulty) {
                    ForEach(Difficulty.allCases) { d in
                        Text(d.rawValue).tag(d)
                    }
                }
                .pickerStyle(.segmented)
                .frame(width: 200)
            }

            HStack {
                Text("印刷用紙サイズ")
                    .font(.caption.bold())
                Spacer()
                Picker("用紙サイズ", selection: $draft.paperSize) {
                    ForEach(PaperSize.allCases) { p in
                        Text(p.rawValue).tag(p)
                    }
                }
                .pickerStyle(.segmented)
                .frame(width: 200)
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var problemCountAndSubjectsCard: some View {
        let maxCount = store.maxAllowedDailyProblems
        let presets = store.currentUser.hasActivePro ? [5, 10, 30, 100, 500, 1000] : [3, 5]

        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("1日の問題数：\(min(maxCount, draft.dailyProblemCount)) 問")
                    .font(.subheadline.bold())
                Spacer()
                if !store.currentUser.hasActivePro {
                    Button("最大1,000問を解放") { showPlanSheet = true }
                        .font(.caption2.bold())
                        .foregroundStyle(Color.redPen)
                }
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(presets, id: \.self) { num in
                        Button {
                            draft.dailyProblemCount = num
                        } label: {
                            Text("\(num)問")
                                .font(.caption.bold())
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(draft.dailyProblemCount == num ? Color.redPen : Color.secondary.opacity(0.14), in: Capsule())
                                .foregroundStyle(draft.dailyProblemCount == num ? .white : .primary)
                        }
                    }
                }
            }

            Stepper(
                "1日の目標学習時間：\(draft.dailyTargetMinutes) 分",
                value: $draft.dailyTargetMinutes,
                in: 15...180,
                step: 15
            )
            .font(.caption.bold())

            Divider()

            Text("出題する教科")
                .font(.caption.bold())

            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                ForEach(Subject.allCases) { subj in
                    let active = draft.subjects.contains(subj)
                    Button {
                        if active && draft.subjects.count > 1 {
                            draft.subjects.removeAll { $0 == subj }
                        } else if !active {
                            draft.subjects.append(subj)
                        }
                    } label: {
                        Text(subj.rawValue)
                            .font(.caption.bold())
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            .background(active ? Color.redPen : Color.secondary.opacity(0.12), in: RoundedRectangle(cornerRadius: 10))
                            .foregroundStyle(active ? .white : .primary)
                    }
                }
            }

            if draft.grade.isElementary {
                Toggle("小学生の基礎英語も含める", isOn: $draft.includeElementaryEnglish)
                    .font(.caption.bold())
                    .tint(Color.redPen)
            }

            Divider()

            HStack {
                Text("5教科の出題バランス")
                    .font(.caption.bold())
                Spacer()
                Picker("バランス", selection: $draft.subjectBalance) {
                    ForEach(SubjectBalanceMode.allCases) { mode in
                        Text(mode.rawValue).tag(mode)
                    }
                }
                .pickerStyle(.menu)
            }

            HStack {
                Text("算数の計算/文章題")
                    .font(.caption.bold())
                Spacer()
                Picker("算数スタイル", selection: $draft.mathStyle) {
                    ForEach(MathStyleMode.allCases) { st in
                        Text(st.rawValue).tag(st)
                    }
                }
                .pickerStyle(.segmented)
                .frame(width: 210)
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var personaCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("丸つけ先生のキャラクター（3タイプ）")
                .font(.subheadline.bold())

            ForEach(TeacherPersona.allCases) { p in
                let selected = draft.teacherPersona == p
                Button {
                    draft.teacherPersona = p
                } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(p.label)
                                .font(.subheadline.bold())
                            Text(p.sample)
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                        }
                        Spacer()
                        Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                            .foregroundStyle(selected ? Color.redPen : .secondary)
                    }
                    .padding(10)
                    .background(selected ? Color.redPen.opacity(0.08) : Color.clear, in: RoundedRectangle(cornerRadius: 12))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var reminderAndSecurityCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Toggle("毎日の学習リマインド通知", isOn: $draft.reminderEnabled)
                .font(.subheadline.bold())
                .tint(Color.redPen)

            if draft.reminderEnabled {
                DatePicker("通知時刻", selection: $reminderDate, displayedComponents: .hourAndMinute)
                    .font(.caption.bold())
            }

            Divider()

            HStack {
                Image(systemName: "lock.shield.fill")
                    .foregroundStyle(.green)
                Text("AI採点エンジン設定（標準：オンデバイスAI）")
                    .font(.subheadline.bold())
            }

            Text("APIキーを設定しなくても、端末内のApple Vision＋自社採点エンジンでそのまま丸つけ・問題作成が利用できます。")
                .font(.caption2)
                .foregroundStyle(.secondary)

            Toggle("【任意・上級者向け】外部AI（Google Gemini API）を使う", isOn: $draft.externalAiConsentGranted)
                .font(.caption.bold())
                .tint(Color.redPen)
                .onChange(of: draft.externalAiConsentGranted) { _, newVal in
                    store.settings.externalAiConsentGranted = newVal
                    store.save()
                }

            Text("送信先：Google LLC（Gemini API）／送信内容：撮影した問題画像・手書き文字・質問文／利用目的：AIによる文字認識・採点・問題作成・解説生成のみに使用します。未同意・キー未設定時は端末内のみで動作します。")
                .font(.caption2)
                .foregroundStyle(.secondary)

            if draft.externalAiConsentGranted {
                HStack(spacing: 8) {
                    SecureField(
                        store.hasGeminiApiKey ? "Gemini APIキー（保存済み・変更時のみ入力）" : "Gemini APIキーを入力（AIza...）",
                        text: $apiKeyInput
                    )
                    .textFieldStyle(.roundedBorder)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()

                    Button("保存") {
                        let trimmed = apiKeyInput.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !trimmed.isEmpty else {
                            store.showToast("APIキーを入力してください")
                            return
                        }
                        draft.externalAiConsentGranted = true
                        store.updateSettings(draft, newApiKey: trimmed, clearKey: false)
                        apiKeyInput = ""
                    }
                    .font(.caption.bold())
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(Color.redPen, in: RoundedRectangle(cornerRadius: 8))
                    .foregroundStyle(.white)

                    Button("テスト") {
                        apiTestStatus = (true, "接続テスト中...")
                        Task {
                            let res = await store.testGeminiApiKey(apiKeyInput)
                            apiTestStatus = (res.ok, res.message)
                            store.showToast(res.message)
                        }
                    }
                    .font(.caption.bold())
                    .padding(.horizontal, 10)
                    .padding(.vertical, 8)
                    .background(Color.blue.opacity(0.14), in: RoundedRectangle(cornerRadius: 8))
                    .foregroundStyle(.blue)
                }

                if let st = apiTestStatus {
                    Text(st.text)
                        .font(.caption2.bold())
                        .foregroundStyle(st.ok ? .green : Color.redPen)
                        .fixedSize(horizontal: false, vertical: true)
                }

                if store.hasGeminiApiKey {
                    HStack {
                        Label("Gemini APIキー保存済み（採点・作問で有効）", systemImage: "checkmark.seal.fill")
                            .font(.caption2.bold())
                            .foregroundStyle(.green)
                        Spacer()
                        Button("削除", role: .destructive) {
                            store.updateSettings(draft, newApiKey: nil, clearKey: true)
                            apiKeyInput = ""
                        }
                        .font(.caption2.bold())
                    }
                }
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var legalAndSupportCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("プライバシー・利用規約・購入復元")
                .font(.subheadline.bold())

            Button {
                Task {
                    if let restored = await settingsStoreKit.restorePurchases() {
                        store.activateStoreKitPlan(cycle: restored.cycle, expirationDate: restored.expirationDate)
                    } else if let msg = settingsStoreKit.statusMessage {
                        store.showToast(msg)
                    }
                }
            } label: {
                HStack {
                    Label("購入を復元する", systemImage: "arrow.clockwise")
                    Spacer()
                    if settingsStoreKit.isPurchasing {
                        ProgressView().controlSize(.small)
                    } else {
                        Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.secondary)
                    }
                }
                .font(.subheadline.bold())
                .padding(.vertical, 4)
            }
            .disabled(settingsStoreKit.isPurchasing)

            Divider()

            Button {
                legalDoc = .privacy
            } label: {
                HStack {
                    Label("プライバシーポリシー", systemImage: "hand.raised.fill")
                    Spacer()
                    Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.secondary)
                }
                .font(.subheadline)
                .padding(.vertical, 4)
            }

            Divider()

            Button {
                showBugReportSheet = true
            } label: {
                HStack {
                    Label("不具合・エラーを報告する", systemImage: "ladybug.fill")
                        .foregroundStyle(Color.redPen)
                    Spacer()
                    if !store.lastErrorLog.isEmpty {
                        Text("直近エラーあり")
                            .font(.caption2.bold())
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(Color.redPen.opacity(0.14), in: Capsule())
                            .foregroundStyle(Color.redPen)
                    }
                    Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.secondary)
                }
                .font(.subheadline.bold())
                .padding(.vertical, 4)
            }

            Divider()

            Button {
                legalDoc = .terms
            } label: {
                HStack {
                    Label("利用規約（EULA）", systemImage: "doc.plaintext")
                    Spacer()
                    Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.secondary)
                }
                .font(.subheadline)
                .padding(.vertical, 4)
            }

            if store.currentUser.id != "guest" {
                Divider()

                Button(role: .destructive) {
                    showDeleteAccountAlert = true
                } label: {
                    HStack {
                        Label("アカウントを削除する", systemImage: "trash.fill")
                        Spacer()
                    }
                    .font(.subheadline.bold())
                    .padding(.vertical, 4)
                }
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var familyLinkCard: some View {
        let gradedDays = store.weeklyPrints.filter { $0.status == "採点済み" }.count
        let shareSummary = "【丸つけ先生 学習レポート】\(store.settings.studentName)（\(store.settings.grade.rawValue)）／今週の達成 \(gradedDays)/7日／未復習 \(store.wrongBank.filter { !$0.resolved }.count)問"

        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Label("保護者との安全連携", systemImage: "figure.2.and.child.holdinghands")
                    .font(.subheadline.bold())
                    .foregroundStyle(Color.redPen)
                Spacer()
                ShareLink(item: shareSummary) {
                    Label("LINE等へ共有", systemImage: "square.and.arrow.up")
                        .font(.caption2.bold())
                        .foregroundStyle(Color.redPen)
                }
            }

            if let cheer = store.currentUser.guardianCheerMessage, !cheer.isEmpty {
                HStack(spacing: 6) {
                    Image(systemName: "heart.fill")
                        .foregroundStyle(Color.redPen)
                    Text("保護者からの応援：\(cheer)")
                        .font(.caption.bold())
                }
                .padding(8)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.redPen.opacity(0.08), in: RoundedRectangle(cornerRadius: 10))
            }

            if store.currentUser.hasActivePro {
                HStack(spacing: 8) {
                    Button {
                        _ = store.issueFamilyCode()
                    } label: {
                        Label("生徒用コードを発行", systemImage: "key.fill")
                            .font(.caption.bold())
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(Color.black, in: Capsule())
                            .foregroundStyle(.white)
                    }

                    if let code = store.currentUser.familyLinkCode {
                        Text(code)
                            .font(.subheadline.weight(.black).monospaced())
                            .foregroundStyle(Color.redPen)
                    }
                }
            } else {
                Button {
                    showPlanSheet = true
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "lock.fill")
                        Text("リアルタイム保護者連携＆応援機能はプレミアム限定（¥250〜）")
                    }
                    .font(.caption2.bold())
                    .frame(maxWidth: .infinity)
                    .padding(9)
                    .background(Color.hanamaruGold.opacity(0.16), in: RoundedRectangle(cornerRadius: 10))
                    .foregroundStyle(.black)
                }
            }

            Divider()

            if let summary = store.linkedStudentSummary() {
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text("連携中：\(summary.name)（\(summary.grade)）")
                            .font(.caption.bold())
                        Spacer()
                        Button("解除") { store.unlinkFamily() }
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                    HStack(spacing: 12) {
                        Text("達成 \(summary.gradedDays)/7日")
                        Text("正答率 \(summary.accuracy)%")
                        Text("未復習 \(summary.unresolved)問")
                    }
                    .font(.caption.bold())
                    .foregroundStyle(Color.redPen)

                    HStack(spacing: 8) {
                        TextField("応援メッセージを送る...", text: $cheerInput)
                            .textFieldStyle(.roundedBorder)
                        Button("送信") {
                            store.sendGuardianCheer(cheerInput)
                            cheerInput = ""
                        }
                        .font(.caption.bold())
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .background(Color.redPen, in: Capsule())
                        .foregroundStyle(.white)
                    }
                }
            } else {
                HStack(spacing: 8) {
                    TextField("保護者用：連携コードを入力", text: $familyCodeInput)
                        .textFieldStyle(.roundedBorder)
                        .textInputAutocapitalization(.characters)
                    Button("連携") {
                        if store.linkWithFamilyCode(familyCodeInput) {
                            familyCodeInput = ""
                        }
                    }
                    .font(.caption.bold())
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(Color.redPen, in: Capsule())
                    .foregroundStyle(.white)
                }
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }
}

// MARK: - アカウント登録・ログインシート
struct AccountAuthSheet: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss

    @State private var isRegister: Bool = true
    @State private var username: String = ""
    @State private var password: String = ""
    @State private var displayName: String = ""
    @State private var role: AccountRole = .student
    @State private var errorText: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Appleでサインイン") {
                    SignInWithAppleButton(.signIn) { request in
                        request.requestedScopes = [.fullName, .email]
                    } onCompletion: { result in
                        switch result {
                        case .success(let auth):
                            if let cred = auth.credential as? ASAuthorizationAppleIDCredential {
                                let name = [cred.fullName?.familyName, cred.fullName?.givenName]
                                    .compactMap { $0 }
                                    .joined(separator: " ")
                                store.loginWithOAuth(
                                    provider: "apple",
                                    providerUserId: cred.user,
                                    displayName: name.isEmpty ? "Appleユーザー" : name,
                                    role: role
                                )
                                dismiss()
                            } else {
                                errorText = "Apple IDの認証情報を取得できませんでした。"
                            }
                        case .failure(let err):
                            let nsErr = err as NSError
                            if nsErr.domain == ASAuthorizationError.errorDomain,
                               nsErr.code == ASAuthorizationError.canceled.rawValue {
                                return
                            }
                            errorText = "Appleでのサインインに失敗しました: \(err.localizedDescription)"
                        }
                    }
                    .signInWithAppleButtonStyle(.black)
                    .frame(height: 44)
                }

                Picker("モード", selection: $isRegister) {
                    Text("新規作成").tag(true)
                    Text("ログイン").tag(false)
                }
                .pickerStyle(.segmented)

                Section("アカウント情報（SHA-256暗号保護）") {
                    TextField("ログインID（英数字2文字以上）", text: $username)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    SecureField("パスワード（6文字以上）", text: $password)

                    if isRegister {
                        TextField("表示名（例：ささき たいが）", text: $displayName)
                        Picker("利用者区分", selection: $role) {
                            ForEach(AccountRole.allCases) { r in
                                Text(r.rawValue).tag(r)
                            }
                        }
                    }
                }

                if let err = errorText {
                    Section {
                        Text(err)
                            .foregroundStyle(Color.redPen)
                            .font(.caption.bold())
                    }
                }

                Section {
                    Button {
                        do {
                            if isRegister {
                                try store.register(username: username, password: password, displayName: displayName, role: role)
                            } else {
                                try store.login(username: username, password: password)
                            }
                            dismiss()
                        } catch {
                            errorText = error.localizedDescription
                        }
                    } label: {
                        Text(isRegister ? "アカウントを作成して開始" : "ログイン")
                            .font(.headline.bold())
                            .frame(maxWidth: .infinity)
                    }
                }
            }
            .navigationTitle("アカウント管理")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
        }
    }
}

// MARK: - StoreKit 2 プラン選択シート（7日短期パス / アドバンス / 月額 / 年額 + 公式オファーコード）
struct ApplePayPlanSheet: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss

    @State private var selectedCycle: BillingCycle = .advance
    @StateObject private var storeKit = StoreKitPurchaseManager()
    @State private var showOfferCodeSheet: Bool = false
    @State private var showLoginSheet: Bool = false
    @State private var showManageSubscriptions: Bool = false
    @State private var legalDoc: LegalDocumentSheet.DocType?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text("プランを選ぶ")
                        .font(.title3.weight(.black))

                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text("項目").font(.caption2.bold()).frame(width: 78, alignment: .leading)
                            Text("無料").font(.caption2.bold()).foregroundStyle(.secondary).frame(maxWidth: .infinity)
                            Text("アドバンス").font(.caption2.bold()).foregroundStyle(.blue).frame(maxWidth: .infinity)
                            Text("プレミアム").font(.caption2.bold()).foregroundStyle(Color.redPen).frame(maxWidth: .infinity)
                        }
                        Divider()
                        diffRow(label: "問題数/日", free: "5問", adv: "30問", pro: "1,000問")
                        diffRow(label: "丸つけ/日", free: "2回", adv: "15回", pro: "無制限")
                        diffRow(label: "高精度AI採点", free: "基本", adv: "○", pro: "○")
                        diffRow(label: "理解度", free: "3問", adv: "10問+途中式", pro: "20問+途中式")
                        diffRow(label: "チャット・類題", free: "×", adv: "○", pro: "○")
                    }
                    .padding(12)
                    .officialGlassCard(cornerRadius: 14)

                    ForEach(BillingCycle.allCases) { cycle in
                        let selected = selectedCycle == cycle
                        let storeProduct = storeKit.product(for: cycle)
                        Button {
                            selectedCycle = cycle
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 4) {
                                    HStack(spacing: 6) {
                                        Text(cycle.title)
                                            .font(.headline.bold())
                                        if cycle == .advance {
                                            Text("おトク")
                                                .font(.caption2.bold())
                                                .padding(.horizontal, 6)
                                                .padding(.vertical, 2)
                                                .background(Color.blue, in: Capsule())
                                                .foregroundStyle(.white)
                                        } else if cycle == .pass7d {
                                            Text("テスト直前")
                                                .font(.caption2.bold())
                                                .padding(.horizontal, 6)
                                                .padding(.vertical, 2)
                                                .background(Color.redPen, in: Capsule())
                                                .foregroundStyle(.white)
                                        }
                                    }
                                    Text(storeProduct?.displayPrice ?? cycle.priceLabel)
                                        .font(.subheadline.bold())
                                        .foregroundStyle(Color.redPen)
                                }
                                Spacer()
                                Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                                    .font(.title3)
                                    .foregroundStyle(selected ? Color.redPen : .secondary)
                            }
                            .padding(14)
                            .officialGlassCard(cornerRadius: 16)
                            .overlay(
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .stroke(selected ? Color.redPen : Color.clear, lineWidth: 2)
                            )
                        }
                        .buttonStyle(.plain)
                    }

                    if let status = storeKit.statusMessage {
                        Text(status)
                            .font(.caption.bold())
                            .foregroundStyle(Color.redPen)
                    }

                    Button {
                        Task {
                            if let exp = await storeKit.purchase(cycle: selectedCycle) {
                                store.activateStoreKitPlan(cycle: selectedCycle, expirationDate: exp)
                                dismiss()
                            }
                        }
                    } label: {
                        HStack(spacing: 8) {
                            if storeKit.isPurchasing {
                                ProgressView()
                                    .tint(.white)
                            } else {
                                Image(systemName: "apple.logo")
                            }
                            Text(storeKit.isPurchasing ? "購入処理中..." : "\(selectedCycle.title)を購入する")
                                .font(.subheadline.bold())
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 50)
                        .background(Color.redPen, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .foregroundStyle(.white)
                    }
                    .disabled(storeKit.isPurchasing)

                    if store.currentUser.id == "guest" {
                        Button {
                            showLoginSheet = true
                        } label: {
                            Text("別端末と学習データを引き継ぐ場合はログイン（任意）")
                                .font(.caption2.bold())
                                .frame(maxWidth: .infinity)
                                .foregroundStyle(.secondary)
                        }
                    }

                    HStack(spacing: 12) {
                        Button {
                            Task {
                                if let restored = await storeKit.restorePurchases() {
                                    store.activateStoreKitPlan(cycle: restored.cycle, expirationDate: restored.expirationDate)
                                    dismiss()
                                }
                            }
                        } label: {
                            Label("購入を復元", systemImage: "arrow.clockwise")
                                .font(.caption.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 10)
                        }
                        .buttonStyle(.bordered)
                        .disabled(storeKit.isPurchasing)

                        Button {
                            showOfferCodeSheet = true
                        } label: {
                            Label("オファーコード入力", systemImage: "ticket.fill")
                                .font(.caption.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 10)
                        }
                        .buttonStyle(.bordered)
                    }

                    if store.currentUser.hasActivePro {
                        Button("サブスクリプションを管理・解約") {
                            showManageSubscriptions = true
                        }
                        .font(.caption.bold())
                        .frame(maxWidth: .infinity)
                    }

                    VStack(alignment: .leading, spacing: 6) {
                        Text("課金・自動更新について")
                            .font(.caption.bold())
                        Text("・7日短期パス（¥250）は7日間有効な非更新型サブスクリプションです（自動更新なし）。アドバンス（¥480/月）、プレミアム月額（¥780/月）、プレミアム年額（¥7,800/年）は自動更新サブスクリプションです。\n・お支払いはApple IDアカウントに請求されます。期間終了の24時間前までに自動更新をオフにしない限り、同じ期間・金額で自動更新されます。\n・解約はiPhoneの「設定」＞「Apple ID」＞「サブスクリプション」からいつでも行えます。")
                            .font(.caption2)
                            .foregroundStyle(.secondary)

                        HStack(spacing: 16) {
                            Button("利用規約（EULA）") { legalDoc = .terms }
                            Button("プライバシーポリシー") { legalDoc = .privacy }
                        }
                        .font(.caption2.bold())
                        .foregroundStyle(Color.redPen)
                        .padding(.top, 2)
                    }
                    .padding(12)
                    .officialGlassCard(cornerRadius: 12)
                }
                .padding(16)
            }
            .navigationTitle("プラン")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
            .task {
                await storeKit.loadProducts()
            }
            .offerCodeRedemption(isPresented: $showOfferCodeSheet) { result in
                if case .success = result {
                    Task {
                        if let restored = await storeKit.restorePurchases() {
                            store.activateStoreKitPlan(cycle: restored.cycle, expirationDate: restored.expirationDate)
                            dismiss()
                        }
                    }
                }
            }
            .sheet(isPresented: $showLoginSheet) {
                AccountAuthSheet()
                    .environmentObject(store)
            }
            .sheet(item: $legalDoc) { doc in
                LegalDocumentSheet(docType: doc)
            }
            .manageSubscriptionsSheet(isPresented: $showManageSubscriptions)
        }
    }

    private func diffRow(label: String, free: String, adv: String, pro: String) -> some View {
        HStack {
            Text(label)
                .font(.caption2.bold())
                .frame(width: 78, alignment: .leading)
            Text(free)
                .font(.caption2)
                .foregroundStyle(.secondary)
                .frame(maxWidth: .infinity)
            Text(adv)
                .font(.caption2.bold())
                .foregroundStyle(.blue)
                .frame(maxWidth: .infinity)
            Text(pro)
                .font(.caption2.bold())
                .foregroundStyle(Color.redPen)
                .frame(maxWidth: .infinity)
        }
    }
}

@MainActor
final class StoreKitPurchaseManager: ObservableObject {
    @Published var productsByID: [String: Product] = [:]
    @Published var isPurchasing: Bool = false
    @Published var statusMessage: String?

    private var updatesTask: Task<Void, Never>?

    init() {
        updatesTask = Task { @MainActor [weak self] in
            for await result in StoreKit.Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                    self?.statusMessage = nil
                }
            }
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    func product(for cycle: BillingCycle) -> Product? {
        productsByID[cycle.productID]
    }

    func loadProducts() async {
        let ids = BillingCycle.allCases.map(\.productID)
        do {
            let loaded = try await Product.products(for: ids)
            var map: [String: Product] = [:]
            for p in loaded { map[p.id] = p }
            self.productsByID = map
        } catch {
            self.statusMessage = "App Storeからプラン情報を取得できませんでした。"
        }
    }

    func purchase(cycle: BillingCycle) async -> Date? {
        statusMessage = nil
        if productsByID[cycle.productID] == nil {
            await loadProducts()
        }
        guard let product = productsByID[cycle.productID] else {
            statusMessage = "現在このプランを購入できません（App Store商品未登録・接続エラー）。"
            return nil
        }

        isPurchasing = true
        defer { isPurchasing = false }

        do {
            let result = try await product.purchase()
            switch result {
            case .success(let verification):
                switch verification {
                case .verified(let transaction):
                    await transaction.finish()
                    if cycle == .pass7d {
                        return Calendar.current.date(byAdding: .day, value: 7, to: transaction.purchaseDate)
                    }
                    return transaction.expirationDate
                case .unverified(_, let err):
                    statusMessage = "購入の検証に失敗しました: \(err.localizedDescription)"
                    return nil
                }
            case .userCancelled:
                return nil
            case .pending:
                statusMessage = "承認待ちです。保護者の方の承認後に反映されます。"
                return nil
            @unknown default:
                return nil
            }
        } catch {
            statusMessage = "購入処理でエラーが発生しました: \(error.localizedDescription)"
            return nil
        }
    }

    func restorePurchases() async -> (cycle: BillingCycle, expirationDate: Date?)? {
        statusMessage = nil
        isPurchasing = true
        defer { isPurchasing = false }

        do {
            try await StoreKit.AppStore.sync()
        } catch {
            statusMessage = "購入履歴の同期に失敗しました: \(error.localizedDescription)"
            return nil
        }

        for await result in StoreKit.Transaction.currentEntitlements {
            if case .verified(let transaction) = result,
               transaction.revocationDate == nil,
               let cycle = BillingCycle.allCases.first(where: { $0.productID == transaction.productID }) {
                let effectiveExpiration: Date? = {
                    if cycle == .pass7d {
                        return Calendar.current.date(byAdding: .day, value: 7, to: transaction.purchaseDate)
                    }
                    return transaction.expirationDate
                }()
                if let exp = effectiveExpiration, exp < Date() {
                    continue
                }
                return (cycle, effectiveExpiration)
            }
        }
        statusMessage = "有効な購入履歴が見つかりませんでした。"
        return nil
    }
}

// MARK: - アプリ内 プライバシーポリシー & 利用規約（EULA）表示シート
struct LegalDocumentSheet: View {
    enum DocType: String, Identifiable {
        case privacy = "プライバシーポリシー"
        case terms = "利用規約（EULA）"
        var id: String { rawValue }
    }

    @Environment(\.dismiss) private var dismiss
    let docType: DocType

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text(docType.rawValue)
                        .font(.title3.bold())
                    if let webURL = URL(string: docType == .privacy ? "https://marutsuke-sensei.com/privacy" : "https://marutsuke-sensei.com/terms") {
                        Link(destination: webURL) {
                            Label("Web版の公開ページを開く", systemImage: "safari")
                                .font(.caption.bold())
                                .foregroundStyle(Color.redPen)
                        }
                    }
                    Text(docType == .privacy ? privacyText : termsText)
                        .font(.subheadline)
                        .lineSpacing(5)
                }
                .padding(16)
            }
            .navigationTitle(docType.rawValue)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
        }
    }

    private var privacyText: String {
        """
        1. 収集する情報と保存場所
        本アプリ「丸つけ先生」は、学習プリントの採点結果・まちがい集・ノート・学習設定をすべてお使いの端末内（UserDefaultsおよび暗号化領域）に保存します。

        2. 写真・カメラ・文字認識および外部AI送信
        通常時は、カメラ撮影やフォトライブラリから選択された画像はAppleのオンデバイス文字認識（Visionフレームワーク）によって端末内のみで処理されます。
        ユーザーが「外部AI（Google Gemini API）への送信に同意する」をオンにしAPIキーを設定した場合に限り、AI採点・問題作成・解説生成の目的でGoogle LLC（Gemini API）へ画像・テキストデータを送信します。送信同意は設定画面からいつでもオフにできます。

        3. 外部トラッキング・広告
        本アプリは広告トラッキング（IDFA等）を行わず、第三者へのデータ販売・共有も行いません。

        4. アカウント削除
        アプリ内の「設定・プラン」＞「アカウントを削除する」から、いつでもアカウントと関連データを端末内から完全に削除できます。
        """
    }

    private var termsText: String {
        """
        1. 提供内容
        本アプリは小中学生向けの学習プリント作成・丸つけ・復習支援を提供します。

        2. アプリ内課金・サブスクリプション
        ・7日短期パス（¥250）は購入日から7日間有効な非更新型サブスクリプションです（自動更新なし）。
        ・アドバンス（¥480/月）、プレミアム月額（¥780/月）、プレミアム年額（¥7,800/年）は自動更新サブスクリプションです。
        ・お支払いは購入確認時にApple IDアカウントへ請求されます。
        ・現在の期間終了の24時間前までに解約しない限り、サブスクリプションは自動的に更新されます。
        ・管理および解約は、iPhoneの「設定」＞「Apple ID」＞「サブスクリプション」から行えます。
        ・無料利用の終了後に再インストールや機種変更を行った場合は、「購入を復元」ボタンから有効な購入情報を復元できます。

        3. 免責事項
        文字認識および自動採点の結果は学習補助を目的としています。重要なテスト等の最終確認はご自身でもご確認ください。
        """
    }
}

// MARK: - 不具合・エラー報告シート（サーバー送信＋クリップボード自動コピー）
struct BugReportSheet: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss

    private let screens = ["採点画面", "教科書・ドリル", "理解度テスト", "設定・APIキー", "その他"]
    @State private var selectedScreen: String = "採点画面"
    @State private var errorDetail: String = ""
    @State private var userNote: String = ""
    @State private var serverURL: String = {
        if let saved = UserDefaults.standard.string(forKey: "marutsuke_report_server_url"), !saved.isEmpty {
            return saved
        }
        #if DEBUG
        return "http://localhost:3001"
        #else
        return ""
        #endif
    }()
    @State private var isSending: Bool = false
    @State private var statusMsg: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("発生した画面") {
                    Picker("画面", selection: $selectedScreen) {
                        ForEach(screens, id: \.self) { Text($0).tag($0) }
                    }
                    .pickerStyle(.menu)
                }

                Section("エラー内容（直近のエラーを自動取得）") {
                    TextEditor(text: $errorDetail)
                        .frame(minHeight: 72)
                        .font(.caption)
                }

                Section("何が起きたかメモ（任意）") {
                    TextEditor(text: $userNote)
                        .frame(minHeight: 72)
                        .font(.caption)
                }

                Section("送信先サーバーURL（任意・日次集計用）") {
                    TextField("https://... または http://localhost:3001", text: $serverURL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .font(.caption)
                }

                Section {
                    Button {
                        UserDefaults.standard.set(serverURL, forKey: "marutsuke_report_server_url")
                        isSending = true
                        Task {
                            let res = await store.submitBugReport(
                                screen: selectedScreen,
                                errorDetail: errorDetail,
                                note: userNote,
                                serverBaseURL: serverURL
                            )
                            statusMsg = res.sentToServer
                                ? "✅ サーバーへ送信＆クリップボードへコピーしました！"
                                : "📋 端末に保存＆クリップボードへコピーしました（チャットにそのまま貼り付けできます）"
                            isSending = false
                        }
                    } label: {
                        HStack {
                            Spacer()
                            if isSending {
                                ProgressView()
                            } else {
                                Label("エラー報告を送信（＋コピー）", systemImage: "paperplane.fill")
                                    .font(.headline.bold())
                            }
                            Spacer()
                        }
                    }
                    .disabled(isSending || (errorDetail.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && userNote.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty))

                    if let statusMsg {
                        Text(statusMsg)
                            .font(.caption.bold())
                            .foregroundStyle(.green)
                    }
                } footer: {
                    Text("※ APIキーやプリント写真・個人情報は送信されません。送信した内容は1日1回のメンテナンスで確認・修正されます。")
                }

                if !store.bugReports.isEmpty {
                    Section("送信履歴（最新5件）") {
                        ForEach(store.bugReports.prefix(5)) { r in
                            VStack(alignment: .leading, spacing: 3) {
                                HStack {
                                    Text(r.screen).font(.caption.bold())
                                    Spacer()
                                    Text(r.sentToServer ? "送信済" : "端末保存")
                                        .font(.caption2.bold())
                                        .foregroundStyle(r.sentToServer ? .green : .secondary)
                                }
                                if !r.errorText.isEmpty {
                                    Text(r.errorText).font(.caption2).foregroundStyle(Color.redPen).lineLimit(2)
                                }
                                if !r.userNote.isEmpty {
                                    Text(r.userNote).font(.caption2).foregroundStyle(.secondary).lineLimit(2)
                                }
                            }
                        }
                    }
                }
            }
            .navigationTitle("不具合・エラー報告")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
            .onAppear {
                if errorDetail.isEmpty && !store.lastErrorLog.isEmpty {
                    errorDetail = store.lastErrorLog
                }
            }
        }
    }
}
