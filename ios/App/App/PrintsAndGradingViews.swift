import Combine
import PhotosUI
import SwiftUI
import UIKit

// MARK: - カメラ撮影ラッパー（実機カメラ利用可能時）
struct CameraImagePicker: UIViewControllerRepresentable {
    @Environment(\.dismiss) private var dismiss
    var onImagePicked: (Data) -> Void

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraImagePicker
        init(_ parent: CameraImagePicker) { self.parent = parent }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let img = info[.originalImage] as? UIImage,
               let data = img.jpegData(compressionQuality: 0.82)
            {
                parent.onImagePicked(data)
            }
            parent.dismiss()
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            parent.dismiss()
        }
    }
}

// MARK: - 毎日プリント & 赤ペン採点タブ
struct PrintsTabView: View {
    @EnvironmentObject var store: AppStore
    @Binding var selectedTab: Int

    @State private var selectedDayIndex: Int = 1
    @State private var showAnswers: Bool = false
    @State private var gradingTarget: DailyPrint?
    @State private var chatProblem: ProblemItem?
    @State private var chatTip: String?
    @State private var similarTarget: ProblemItem?
    @State private var showPlanSheet: Bool = false
    @State private var showUnderstandingTest: Bool = false
    @State private var isGeneratingWeek: Bool = false
    @State private var displayLimit: Int = 30
    @State private var studySeconds: Int = 0
    @State private var timerRunning: Bool = false
    private let studyTicker = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    private var currentPrint: DailyPrint? {
        store.weeklyPrints.first(where: { $0.dayIndex == selectedDayIndex }) ?? store.weeklyPrints.first
    }

    var body: some View {
        NavigationStack {
            ZStack {
                NotebookBackdropView()

                ScrollView {
                    VStack(spacing: 14) {
                        headerBanner
                        daySelectorBar
                        actionButtonsGrid

                        if let pr = currentPrint {
                            worksheetCard(pr)
                        }
                    }
                    .padding(.horizontal, 14)
                    .padding(.top, 8)
                    .padding(.bottom, 28)
                }
            }
            .navigationTitle("丸つけ先生")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Text("\(store.settings.grade.rawValue)・\(store.settings.difficulty.rawValue)")
                        .font(.caption.bold())
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color.redPen.opacity(0.12), in: Capsule())
                        .foregroundStyle(Color.redPen)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        showPlanSheet = true
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: store.currentUser.hasActivePro ? "crown.fill" : "sparkles")
                            Text(store.currentUser.hasActivePro ? (store.currentUser.billingCycle?.title ?? "Pro") : "プラン")
                        }
                        .font(.caption.bold())
                        .foregroundStyle(store.currentUser.hasActivePro ? Color.hanamaruGold : Color.redPen)
                    }
                }
            }
            .sheet(item: $gradingTarget) { target in
                GradingSheetView(printItem: target)
                    .environmentObject(store)
            }
            .sheet(item: $chatProblem) { prob in
                TeacherChatSheet(problem: prob, redPenTip: chatTip)
                    .environmentObject(store)
            }
            .sheet(item: $similarTarget) { prob in
                SimilarProblemsSheet(baseProblem: prob)
                    .environmentObject(store)
            }
            .sheet(isPresented: $showPlanSheet) {
                ApplePayPlanSheet()
                    .environmentObject(store)
            }
            .sheet(isPresented: $showUnderstandingTest) {
                UnderstandingTestSheet()
                    .environmentObject(store)
            }
            .onChange(of: selectedDayIndex) { _, _ in
                displayLimit = 30
            }
            .onReceive(studyTicker) { _ in
                if timerRunning { studySeconds += 1 }
            }
        }
    }

    private var headerBanner: some View {
        let gradedDays = store.weeklyPrints.filter { $0.status == "採点済み" }.count
        let timeStr = String(format: "%02d:%02d", studySeconds / 60, studySeconds % 60)

        return VStack(spacing: 10) {
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("\(store.settings.targetExam.examTitle)・模試対策")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(.secondary)
                    Text("\(store.settings.studentName)さんの毎日プリント")
                        .font(.headline.bold())
                    Text(
                        store.currentUser.hasActivePro
                            ? "1日 \(store.settings.dailyProblemCount)問（最大1,000問対応）・\(store.settings.paperSize.rawValue)印刷"
                            : "無料プラン（1日最大5問）・短期パス/Proで最大1,000問解放"
                    )
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                }
                Spacer()
                if !store.currentUser.hasActivePro {
                    Button {
                        showPlanSheet = true
                    } label: {
                        Text("¥250〜解放")
                            .font(.caption.bold())
                            .padding(.horizontal, 10)
                            .padding(.vertical, 7)
                            .background(Color.redPen, in: Capsule())
                            .foregroundStyle(.white)
                    }
                }
            }

            // AI利用ステータス（Proは無制限・パーセンテージ非表示・バーは自社AI利用時のみ表示）
            Button {
                showPlanSheet = true
            } label: {
                VStack(spacing: 5) {
                    if store.currentUser.hasActivePro {
                        HStack(spacing: 6) {
                            Label("Proプラン：AI採点・作問 無制限", systemImage: "crown.fill")
                                .font(.caption2.bold())
                                .foregroundStyle(Color.redPen)
                            Spacer()
                            Text(store.isUsingGeminiApi ? "Gemini API＋自社AI" : "自社AI")
                                .font(.caption2.bold())
                                .padding(.horizontal, 7)
                                .padding(.vertical, 2)
                                .background(Color.redPen.opacity(0.12), in: Capsule())
                                .foregroundStyle(Color.redPen)
                        }
                    } else if store.isUsingGeminiApi {
                        HStack(spacing: 6) {
                            Label("Gemini API＋自社AI 併用中", systemImage: "sparkles")
                                .font(.caption2.bold())
                                .foregroundStyle(.green)
                            Spacer()
                            Text("Proで回数無制限")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                        }
                    } else {
                        let pct = store.aiGaugeRemainingPercent
                        HStack(spacing: 6) {
                            Label("自社AI 利用枠", systemImage: "bolt.fill")
                                .font(.caption2.bold())
                                .foregroundStyle(pct == 0 ? Color.secondary : (pct < 30 ? Color.orange : Color.blue))
                            Spacer()
                            Text(pct == 0 ? "あと\(store.aiGaugeDaysUntilReset)日で回復・Proで無制限" : "Proで無制限")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                        }
                        GeometryReader { geo in
                            ZStack(alignment: .leading) {
                                Capsule().fill(Color.gray.opacity(0.16))
                                Capsule()
                                    .fill(pct == 0 ? Color.gray : (pct < 30 ? Color.orange : Color.blue))
                                    .frame(width: geo.size.width * CGFloat(pct) / 100.0)
                            }
                        }
                        .frame(height: 6)
                    }
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .background(Color.white.opacity(0.65), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)

            HStack(spacing: 8) {
                Label("今週の達成 \(gradedDays)/7日", systemImage: "flame.fill")
                    .font(.caption2.bold())
                    .padding(.horizontal, 9)
                    .padding(.vertical, 5)
                    .background(Color.redPen.opacity(0.1), in: Capsule())
                    .foregroundStyle(Color.redPen)

                Button {
                    timerRunning.toggle()
                } label: {
                    Label(
                        "\(timerRunning ? "一時停止" : "集中タイマー") \(timeStr)",
                        systemImage: timerRunning ? "pause.circle.fill" : "timer"
                    )
                    .font(.caption2.bold().monospacedDigit())
                    .padding(.horizontal, 9)
                    .padding(.vertical, 5)
                    .background(timerRunning ? Color.green.opacity(0.18) : Color.secondary.opacity(0.12), in: Capsule())
                    .foregroundStyle(timerRunning ? .green : .primary)
                }

                if studySeconds > 0 {
                    Button("リセット") {
                        timerRunning = false
                        studySeconds = 0
                    }
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                }
                Spacer()
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 18)
    }

    private var daySelectorBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                ForEach(store.weeklyPrints) { pr in
                    let isSelected = pr.dayIndex == selectedDayIndex
                    Button {
                        withAnimation(.snappy(duration: 0.22)) {
                            selectedDayIndex = pr.dayIndex
                        }
                    } label: {
                        VStack(alignment: .leading, spacing: 4) {
                            HStack(spacing: 5) {
                                Text("Day \(pr.dayIndex)")
                                    .font(.subheadline.weight(.heavy))
                                if pr.status == "採点済み" {
                                    Image(systemName: "checkmark.seal.fill")
                                        .font(.caption)
                                        .foregroundStyle(isSelected ? Color.white : Color.redPen)
                                }
                            }
                            Text("\(pr.problems.count)問・\(pr.status)")
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(isSelected ? Color.white.opacity(0.92) : Color.secondary)
                        }
                        .frame(minWidth: 96, alignment: .leading)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(
                            isSelected ? Color.redPen : Color.white,
                            in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                        )
                        .foregroundStyle(isSelected ? Color.white : Color.black)
                        .overlay(
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .stroke(isSelected ? Color.redPen : Color.black.opacity(0.12), lineWidth: 1.2)
                        )
                        .shadow(color: .black.opacity(isSelected ? 0.14 : 0.04), radius: 4, y: 2)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 2)
            .padding(.vertical, 2)
        }
    }

    private var actionButtonsGrid: some View {
        VStack(spacing: 8) {
            HStack(spacing: 8) {
                if let pr = currentPrint {
                    Button {
                        gradingTarget = pr
                    } label: {
                        Label("赤ペン爆速採点", systemImage: "pencil.and.scribble")
                            .font(.subheadline.bold())
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(Color.redPen, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .foregroundStyle(.white)
                    }
                }

                Button {
                    Task {
                        isGeneratingWeek = true
                        await store.regenerateWeeklyPrintsWithAI()
                        isGeneratingWeek = false
                    }
                } label: {
                    HStack(spacing: 6) {
                        if isGeneratingWeek {
                            ProgressView().controlSize(.small)
                            Text("AI作問・確認中...")
                        } else {
                            Image(systemName: "sparkles")
                            Text("新しい1週間を作成")
                        }
                    }
                    .font(.subheadline.bold())
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .officialGlassCard(cornerRadius: 14)
                }
                .disabled(isGeneratingWeek)
                .foregroundStyle(.primary)
            }

            Button {
                showUnderstandingTest = true
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: "checklist.checked")
                    Text("「自分はわかってる？」理解度テスト＆途中式チェック")
                }
                .font(.caption.bold())
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
                .background(Color.black.opacity(0.88), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .foregroundStyle(.white)
            }

            HStack(spacing: 8) {
                Button {
                    if let pr = currentPrint {
                        PrintPDFService.printDailySheets([pr], settings: store.settings, showAnswers: showAnswers)
                    }
                } label: {
                    Label("\(store.settings.paperSize.rawValue)印刷", systemImage: "printer.fill")
                        .font(.caption.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .officialGlassCard(cornerRadius: 12)
                }
                .foregroundStyle(.primary)

                Button {
                    PrintPDFService.printDailySheets(store.weeklyPrints, settings: store.settings, showAnswers: showAnswers)
                } label: {
                    Label("7日分一括", systemImage: "doc.on.doc.fill")
                        .font(.caption.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .officialGlassCard(cornerRadius: 12)
                }
                .foregroundStyle(.primary)

                Button {
                    withAnimation { showAnswers.toggle() }
                } label: {
                    Label(showAnswers ? "解答を隠す" : "解答を表示", systemImage: showAnswers ? "eye.slash" : "eye")
                        .font(.caption.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .officialGlassCard(cornerRadius: 12)
                }
                .foregroundStyle(showAnswers ? Color.redPen : .primary)
            }
        }
    }

    @ViewBuilder
    private func worksheetCard(_ pr: DailyPrint) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            // 学校プリント風ヘッダー枠
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .top) {
                    let hasPhotoResults = !(pr.gradingResults ?? []).filter { r in !pr.problems.contains(where: { $0.id == r.problemId }) }.isEmpty
                    VStack(alignment: .leading, spacing: 4) {
                        Text(hasPhotoResults ? "写真・手書きのAI採点結果" : pr.title)
                            .font(.subheadline.bold())
                            .foregroundStyle(.black)
                        Text("\(store.settings.schoolName.isEmpty ? "学習プリント" : store.settings.schoolName) \(store.settings.className)  氏名：\(store.settings.studentName)")
                            .font(.caption)
                            .foregroundStyle(.black.opacity(0.75))
                    }
                    Spacer()
                    scoreBox(pr)
                }

                if let comment = pr.marginComment {
                    HStack(alignment: .top, spacing: 8) {
                        Image(systemName: "quote.bubble.fill")
                            .foregroundStyle(Color.redPen)
                        Text(comment)
                            .font(.caption.bold())
                            .foregroundStyle(Color.redPen)
                        Spacer()
                        if pr.hanamaruEarned == true {
                            HanamaruStampView()
                        }
                    }
                    .padding(10)
                    .background(Color.redPen.opacity(0.07), in: RoundedRectangle(cornerRadius: 10))
                }
            }
            .padding(12)
            .overlay(
                RoundedRectangle(cornerRadius: 10)
                    .stroke(Color.black.opacity(0.82), lineWidth: 1.8)
            )

            // 画像から直接読み取った別問題の結果がある場合はここに表示
            let externalResults = (pr.gradingResults ?? []).filter { r in
                !pr.problems.contains(where: { $0.id == r.problemId })
            }
            if !externalResults.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    Text("画像・手書きから直接読み取って採点した結果")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)
                    ForEach(Array(externalResults.enumerated()), id: \.element.id) { idx, r in
                        HStack(alignment: .top, spacing: 10) {
                            RedPenMarkView(mark: r.mark, size: 30)
                            VStack(alignment: .leading, spacing: 3) {
                                Text("問\(idx + 1)：\(r.detectedQuestion ?? "画像内の問題")")
                                    .font(.caption.bold())
                                    .foregroundStyle(.black)
                                Text("解読：\(r.studentAnswerRead)")
                                    .font(.caption2)
                                    .foregroundStyle(.gray)
                                Text(r.reason)
                                    .font(.caption2)
                                    .foregroundStyle(Color.redPen)
                            }
                        }
                        .padding(10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white, in: RoundedRectangle(cornerRadius: 10))
                    }
                }
                .padding(10)
                .background(Color.redPen.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))

                DisclosureGroup("参考：Day \(pr.dayIndex) のプリント問題（全 \(pr.problems.count) 問）") {
                    LazyVStack(spacing: 12) {
                        let visibleProblems = Array(pr.problems.prefix(displayLimit))
                        ForEach(Array(visibleProblems.enumerated()), id: \.element.id) { idx, prob in
                            problemRow(index: idx + 1, prob: prob, printItem: pr)
                        }
                    }
                    .padding(.top, 8)
                }
                .font(.caption.bold())
                .tint(.secondary)
            } else {
                // 問題リスト（1,000問でも軽快に描画するためLazyVStack＋段階表示）
                LazyVStack(spacing: 12) {
                    let visibleProblems = Array(pr.problems.prefix(displayLimit))
                    ForEach(Array(visibleProblems.enumerated()), id: \.element.id) { idx, prob in
                        problemRow(index: idx + 1, prob: prob, printItem: pr)
                    }

                    if pr.problems.count > displayLimit {
                        Button {
                            displayLimit = min(pr.problems.count, displayLimit + 50)
                        } label: {
                            Text("さらに表示する（残り \(pr.problems.count - displayLimit) 問 / 全 \(pr.problems.count) 問）")
                                .font(.subheadline.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(Color.redPen.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
                                .foregroundStyle(Color.redPen)
                        }
                    }
                }
            }
        }
        .padding(14)
        .background(Color.paperBg, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(Color.black.opacity(0.12), lineWidth: 1)
        )
        .shadow(color: .black.opacity(0.05), radius: 8, y: 3)
    }

    private func scoreBox(_ pr: DailyPrint) -> some View {
        let results = pr.gradingResults ?? []
        let externalCount = results.filter { r in !pr.problems.contains(where: { $0.id == r.problemId }) }.count
        let circles = results.filter { $0.mark == .circle }.count
        let triangles = results.filter { $0.mark == .triangle }.count
        let maxScore = (externalCount > 0 ? externalCount : pr.problems.count) * 10
        let earned = circles * 10 + triangles * 5

        return VStack(spacing: 2) {
            Text("てんすう")
                .font(.system(size: 9, weight: .bold))
                .foregroundStyle(.black.opacity(0.7))
            if results.isEmpty {
                Text("   / \(maxScore)")
                    .font(.subheadline.bold())
                    .foregroundStyle(.black)
            } else {
                Text("\(earned) / \(maxScore)")
                    .font(.subheadline.weight(.black))
                    .foregroundStyle(Color.redPen)
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .overlay(
            RoundedRectangle(cornerRadius: 8)
                .stroke(Color.black.opacity(0.75), lineWidth: 1.2)
        )
    }

    private func problemRow(index: Int, prob: ProblemItem, printItem: DailyPrint) -> some View {
        let gradeItem = printItem.gradingResults?.first(where: { $0.problemId == prob.id })

        return VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center, spacing: 6) {
                Text("問\(index)")
                    .font(.caption.weight(.black))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Color.black.opacity(0.85), in: Capsule())
                    .foregroundStyle(.white)

                Text(prob.subject.rawValue)
                    .font(.caption2.bold())
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(Color.blue.opacity(0.12), in: Capsule())
                    .foregroundStyle(.blue)

                Text(prob.unit)
                    .font(.caption.bold())
                    .foregroundStyle(.black)
                    .lineLimit(1)

                Spacer()

                if let g = gradeItem {
                    RedPenMarkView(mark: g.mark, size: 34)
                }
            }

            Text("▸ \(prob.akitaTag)（目安 \(prob.estimatedMinutes)分）")
                .font(.caption2)
                .foregroundStyle(.gray)

            Text(prob.question)
                .font(.body)
                .foregroundStyle(.black)
                .fixedSize(horizontal: false, vertical: true)

            DisclosureGroup("ヒントを見る") {
                Text(prob.hint)
                    .font(.caption)
                    .foregroundStyle(.black.opacity(0.75))
                    .padding(.top, 4)
            }
            .font(.caption.bold())
            .tint(.secondary)

            // 解答枠
            VStack(alignment: .leading, spacing: 4) {
                Text("こたえ・とちゅうの式")
                    .font(.system(size: 10))
                    .foregroundStyle(.gray)
                if let g = gradeItem {
                    Text("解読した解答：\(g.studentAnswerRead)")
                        .font(.caption.bold())
                        .foregroundStyle(.black.opacity(0.85))
                } else {
                    Spacer().frame(height: 22)
                }
            }
            .padding(8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 8))
            .overlay(
                RoundedRectangle(cornerRadius: 8)
                    .stroke(Color.gray.opacity(0.45), style: StrokeStyle(lineWidth: 1, dash: [4, 3]))
            )

            // 赤ペン添削フィードバック
            if let g = gradeItem {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        Image(systemName: "pencil.tip.crop.circle.fill")
                            .foregroundStyle(Color.redPen)
                        Text(g.redPenTip)
                            .font(.caption.bold())
                            .foregroundStyle(Color.redPen)
                        if let tag = g.mistakeTag {
                            Text(tag.rawValue)
                                .font(.caption2.bold())
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Color.redPen.opacity(0.14), in: Capsule())
                                .foregroundStyle(Color.redPen)
                        }
                    }
                    Text(g.reason)
                        .font(.caption)
                        .foregroundStyle(.black.opacity(0.8))

                    // 手動修正 & 質問 & 類題ボタン
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            ForEach(MarkStatus.allCases) { m in
                                Button {
                                    store.overrideMark(printId: printItem.id, problemId: prob.id, newMark: m)
                                } label: {
                                    Text("\(m.rawValue)に変更")
                                        .font(.caption2.bold())
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 5)
                                        .background(g.mark == m ? Color.redPen : Color.gray.opacity(0.15), in: Capsule())
                                        .foregroundStyle(g.mark == m ? .white : .black)
                                }
                            }

                            Button {
                                if store.currentUser.hasActivePro {
                                    chatTip = g.redPenTip
                                    chatProblem = prob
                                } else {
                                    showPlanSheet = true
                                }
                            } label: {
                                Label(
                                    store.currentUser.hasActivePro ? "先生に質問" : "先生に質問 (Pro)",
                                    systemImage: store.currentUser.hasActivePro ? "bubble.left.and.bubble.right.fill" : "lock.fill"
                                )
                                    .font(.caption2.bold())
                                    .padding(.horizontal, 9)
                                    .padding(.vertical, 5)
                                    .background(Color.orange.opacity(0.16), in: Capsule())
                                    .foregroundStyle(.orange)
                            }

                            Button {
                                if store.currentUser.hasActivePro {
                                    similarTarget = prob
                                } else {
                                    showPlanSheet = true
                                }
                            } label: {
                                Label(
                                    store.currentUser.hasActivePro ? "類題を解く" : "類題を解く (Pro)",
                                    systemImage: store.currentUser.hasActivePro ? "sparkles" : "lock.fill"
                                )
                                    .font(.caption2.bold())
                                    .padding(.horizontal, 9)
                                    .padding(.vertical, 5)
                                    .background(Color.purple.opacity(0.14), in: Capsule())
                                    .foregroundStyle(.purple)
                            }
                        }
                    }
                }
                .padding(9)
                .background(Color.redPen.opacity(0.06), in: RoundedRectangle(cornerRadius: 10))
            }

            if showAnswers || gradeItem != nil {
                VStack(alignment: .leading, spacing: 3) {
                    Text("【正解】\(prob.answer)")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)
                    Text("【解説】\(prob.explanation)")
                        .font(.caption2)
                        .foregroundStyle(.black.opacity(0.75))
                }
                .padding(.top, 2)
            }
        }
        .padding(12)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 12))
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(Color.black.opacity(0.1), lineWidth: 1)
        )
    }
}

// MARK: - 赤ペン爆速採点シート（写真・カメラ・手書きキャンバス対応）
struct GradingSheetView: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss
    let printItem: DailyPrint

    enum InputMode: String, CaseIterable, Identifiable {
        case photo = "写真・カメラ"
        case canvas = "直接手書き"
        var id: String { rawValue }
    }

    @State private var mode: InputMode = .photo
    @State private var pickerItems: [PhotosPickerItem] = []
    @State private var selectedImagesData: [Data] = []
    @State private var currentImageIndex: Int = 0
    @State private var showFullscreenImage: Bool = false
    @State private var selectedProblemId: String? = nil
    @State private var showCamera: Bool = false
    @State private var strokes: [DrawnStroke] = []
    @State private var messyDecipherMode: Bool = true
    @State private var isGrading: Bool = false
    @State private var showPlanSheet: Bool = false

    private var latestPrint: DailyPrint {
        store.weeklyPrints.first(where: { $0.id == printItem.id }) ?? printItem
    }

    private var displayedImages: [Data] {
        selectedImagesData.isEmpty ? latestPrint.allImageJPEGDatas : selectedImagesData
    }

    var body: some View {
        NavigationStack {
            ScrollViewReader { scrollProxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("写真・手書きのAI直接採点")
                            .font(.headline.bold())
                        Text("写真や手書きに書かれた文字・計算式だけを読み取ってそのまま採点します（Day 1などの別問題とは切り離されています）。")
                            .font(.caption)
                            .foregroundStyle(.secondary)

                        HStack(spacing: 6) {
                            if store.hasGeminiApiKey && store.settings.externalAiConsentGranted {
                                Image(systemName: "sparkles")
                                    .foregroundStyle(.green)
                                Text("Gemini API＋自社AI 有効（画像そのまま高精度採点）")
                                    .font(.caption2.bold())
                                    .foregroundStyle(.green)
                            } else if store.hasGeminiApiKey && !store.settings.externalAiConsentGranted {
                                Image(systemName: "exclamationmark.triangle.fill")
                                    .foregroundStyle(.orange)
                                Text("Gemini APIキー登録済み（送信同意をオンにすると有効）")
                                    .font(.caption2.bold())
                                    .foregroundStyle(.orange)
                                Spacer()
                                Button("同意して有効化") {
                                    store.settings.externalAiConsentGranted = true
                                    store.save()
                                    store.showToast("Gemini API送信に同意しました")
                                }
                                .font(.caption2.bold())
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(Color.redPen, in: Capsule())
                                .foregroundStyle(.white)
                            } else {
                                Image(systemName: "cpu")
                                    .foregroundStyle(.secondary)
                                Text("自社AI（オンデバイスVision）採点中（設定タブでGemini APIも併用可）")
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .padding(.top, 2)
                    }

                    Picker("入力方法", selection: $mode) {
                        ForEach(InputMode.allCases) { m in
                            Text(m.rawValue).tag(m)
                        }
                    }
                    .pickerStyle(.segmented)

                    Toggle(isOn: $messyDecipherMode) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("崩れた文字・汚い字も文脈から解読する")
                                .font(.subheadline.bold())
                            Text("中身が合っていれば字の綺麗さで減点せず◯にします")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                        }
                    }
                    .tint(Color.redPen)
                    .padding(12)
                    .officialGlassCard(cornerRadius: 14)

                    if mode == .photo {
                        photoInputSection
                    } else {
                        HandwritingCanvasView(strokes: $strokes)
                    }

                    if !store.currentUser.hasActivePro {
                        HStack(spacing: 8) {
                            Image(systemName: store.canGradeToday ? "info.circle.fill" : "lock.fill")
                                .foregroundStyle(Color.redPen)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("無料プラン：本日の丸つけ残り \(store.remainingFreeGradesToday) / 2 回")
                                    .font(.caption.bold())
                                Text("自社AI高精度解読＆回数無制限はプレミアム（7日パス ¥250〜）で解放")
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                            }
                            Spacer()
                            Button("解放") { showPlanSheet = true }
                                .font(.caption2.bold())
                                .padding(.horizontal, 10)
                                .padding(.vertical, 5)
                                .background(Color.redPen, in: Capsule())
                                .foregroundStyle(.white)
                        }
                        .padding(10)
                        .officialGlassCard(cornerRadius: 12)
                    }

                    Button {
                        if !store.canGradeToday {
                            showPlanSheet = true
                            return
                        }
                        Task {
                            isGrading = true
                            let imagesToGrade: [Data] = {
                                if mode == .canvas {
                                    if let d = HandwritingCanvasView.renderToJPEG(strokes: strokes) {
                                        return [d]
                                    }
                                    return []
                                }
                                return displayedImages
                            }()
                            await store.gradePrint(
                                printId: printItem.id,
                                imageData: imagesToGrade.first,
                                extraImages: Array(imagesToGrade.dropFirst()),
                                messyDecipherMode: messyDecipherMode
                            )
                            isGrading = false
                        }
                    } label: {
                        HStack {
                            if isGrading {
                                ProgressView().tint(.white)
                                Text("赤ペンで爆速解読中...")
                            } else if !store.canGradeToday {
                                Image(systemName: "lock.fill")
                                Text("本日の無料上限に達しました（¥250〜で無制限解放）")
                            } else {
                                Image(systemName: "bolt.fill")
                                Text("赤ペンで爆速採点する")
                            }
                        }
                        .font(.headline.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(store.canGradeToday ? Color.redPen : Color.black, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .foregroundStyle(.white)
                    }
                    .disabled(isGrading)

                    if let results = latestPrint.gradingResults, !results.isEmpty {
                        gradedSummarySection(results)
                    }
                }
                .padding(16)
            }
            .onChange(of: selectedProblemId) { _, newId in
                guard let newId else { return }
                withAnimation(.easeInOut(duration: 0.25)) {
                    scrollProxy.scrollTo(newId, anchor: .center)
                }
            }
            }
            .navigationTitle("赤ペンAI採点")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
            .sheet(isPresented: $showCamera) {
                CameraImagePicker { data in
                    selectedImagesData.append(data)
                    currentImageIndex = max(0, selectedImagesData.count - 1)
                }
            }
            .sheet(isPresented: $showPlanSheet) {
                ApplePayPlanSheet()
                    .environmentObject(store)
            }
            .fullScreenCover(isPresented: $showFullscreenImage) {
                MultiImageFullscreenView(
                    images: displayedImages,
                    currentIndex: $currentImageIndex
                )
            }
            .onChange(of: pickerItems) { _, newItems in
                guard !newItems.isEmpty else { return }
                Task {
                    var loaded: [Data] = []
                    for item in newItems {
                        if let data = try? await item.loadTransferable(type: Data.self) {
                            loaded.append(data)
                        }
                    }
                    if !loaded.isEmpty {
                        selectedImagesData = loaded
                        currentImageIndex = 0
                    }
                }
            }
        }
    }

    private var photoInputSection: some View {
        VStack(spacing: 12) {
            HStack(spacing: 10) {
                PhotosPicker(selection: $pickerItems, maxSelectionCount: 5, matching: .images) {
                    Label("写真を選ぶ（複数可）", systemImage: "photo.on.rectangle.angled")
                        .font(.subheadline.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .officialGlassCard(cornerRadius: 14)
                }

                if UIImagePickerController.isSourceTypeAvailable(.camera) {
                    Button {
                        showCamera = true
                    } label: {
                        Label("撮影して追加", systemImage: "camera.fill")
                            .font(.subheadline.bold())
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .officialGlassCard(cornerRadius: 14)
                    }
                }
            }

            let images = displayedImages
            if !images.isEmpty {
                VStack(spacing: 8) {
                    ZStack(alignment: .topTrailing) {
                        TabView(selection: $currentImageIndex) {
                            ForEach(Array(images.enumerated()), id: \.offset) { idx, data in
                                if let uiImg = UIImage(data: data) {
                                    GeometryReader { geo in
                                        ZStack(alignment: .topLeading) {
                                            Image(uiImage: uiImg)
                                                .resizable()
                                                .scaledToFit()
                                                .frame(width: geo.size.width, height: 240)
                                                .clipShape(RoundedRectangle(cornerRadius: 14))
                                                .onTapGesture {
                                                    showFullscreenImage = true
                                                }

                                            if selectedImagesData.isEmpty && idx == 0 {
                                                ForEach(latestPrint.redPenAnnotations ?? []) { pin in
                                                    let isSelected = selectedProblemId == pin.problemId
                                                    Button {
                                                        selectedProblemId = pin.problemId
                                                    } label: {
                                                        VStack(alignment: .leading, spacing: 2) {
                                                            Text(pin.label)
                                                                .font(.caption2.weight(.black))
                                                                .padding(.horizontal, 6)
                                                                .padding(.vertical, 2)
                                                                .background(isSelected ? Color.blue : Color.redPen, in: Capsule())
                                                                .foregroundStyle(.white)
                                                            Text(pin.comment)
                                                                .font(.system(size: 10, weight: .bold))
                                                                .padding(4)
                                                                .background(.white.opacity(0.94), in: RoundedRectangle(cornerRadius: 6))
                                                                .foregroundStyle(isSelected ? Color.blue : Color.redPen)
                                                        }
                                                    }
                                                    .buttonStyle(.plain)
                                                    .position(
                                                        x: max(60, min(geo.size.width - 60, geo.size.width * pin.xRatio)),
                                                        y: max(30, min(210, 240 * pin.yRatio))
                                                    )
                                                }
                                            }
                                        }
                                    }
                                    .tag(idx)
                                }
                            }
                        }
                        .tabViewStyle(.page(indexDisplayMode: images.count > 1 ? .automatic : .never))
                        .frame(height: 240)

                        HStack(spacing: 6) {
                            if images.count > 1 {
                                Text("\(min(currentImageIndex + 1, images.count)) / \(images.count)枚目")
                                    .font(.caption2.bold())
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(.black.opacity(0.65), in: Capsule())
                                    .foregroundStyle(.white)
                            }
                            Button {
                                showFullscreenImage = true
                            } label: {
                                Label("拡大", systemImage: "arrow.up.left.and.arrow.down.right")
                                    .font(.caption2.bold())
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(.black.opacity(0.65), in: Capsule())
                                    .foregroundStyle(.white)
                            }
                        }
                        .padding(8)
                    }

                    if images.count > 1 {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(Array(images.enumerated()), id: \.offset) { idx, data in
                                    if let thumb = UIImage(data: data) {
                                        ZStack(alignment: .topTrailing) {
                                            Image(uiImage: thumb)
                                                .resizable()
                                                .scaledToFill()
                                                .frame(width: 56, height: 56)
                                                .clipShape(RoundedRectangle(cornerRadius: 8))
                                                .overlay(
                                                    RoundedRectangle(cornerRadius: 8)
                                                        .stroke(currentImageIndex == idx ? Color.redPen : Color.clear, lineWidth: 2.5)
                                                )
                                                .onTapGesture {
                                                    currentImageIndex = idx
                                                }

                                            if !selectedImagesData.isEmpty {
                                                Button {
                                                    selectedImagesData.remove(at: idx)
                                                    currentImageIndex = max(0, min(currentImageIndex, selectedImagesData.count - 1))
                                                } label: {
                                                    Image(systemName: "xmark.circle.fill")
                                                        .font(.caption)
                                                        .foregroundStyle(.white, Color.redPen)
                                                }
                                                .offset(x: 4, y: -4)
                                            }
                                        }
                                    }
                                }
                            }
                            .padding(.horizontal, 2)
                            .padding(.top, 4)
                        }
                    }
                }
            } else {
                VStack(spacing: 6) {
                    Image(systemName: "doc.viewfinder")
                        .font(.largeTitle)
                        .foregroundStyle(Color.redPen)
                    Text("プリントの写真を選ぶ（最大5枚）か、そのまま採点ボタンを押して試せます")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 26)
                .officialGlassCard(cornerRadius: 14)
            }
        }
    }

    private func gradedSummarySection(_ results: [GradingResultItem]) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("採点結果（全 \(results.count) 問）")
                    .font(.headline.bold())
                Spacer()
                if latestPrint.hanamaruEarned == true {
                    HanamaruStampView()
                }
            }

            if let comment = latestPrint.marginComment {
                Text(comment)
                    .font(.subheadline.bold())
                    .foregroundStyle(Color.redPen)
            }

            ForEach(Array(results.enumerated()), id: \.element.id) { idx, r in
                let probNum = r.extractedProblemNumber ?? (idx + 1)
                let isSelected = selectedProblemId == r.problemId
                HStack(alignment: .top, spacing: 10) {
                    RedPenMarkView(mark: r.mark, size: 30)
                    VStack(alignment: .leading, spacing: 3) {
                        if let dq = r.detectedQuestion, !dq.isEmpty {
                            HStack(spacing: 6) {
                                Text("問題\(probNum)（\(probNum)番）")
                                    .font(.caption.bold())
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(isSelected ? Color.blue.opacity(0.15) : Color.redPen.opacity(0.12), in: Capsule())
                                    .foregroundStyle(isSelected ? Color.blue : Color.redPen)
                                Text("画像から読み取った問題")
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                            }
                            Text(dq)
                                .font(.caption)
                                .fixedSize(horizontal: false, vertical: true)
                        } else {
                            Text("問題\(probNum)（\(probNum)番）")
                                .font(.caption.bold())
                                .foregroundStyle(.secondary)
                        }
                        Text("添削：\(r.redPenTip)")
                            .font(.subheadline.bold())
                            .foregroundStyle(r.mark == .circle ? .primary : Color.redPen)
                        Text("解読：\(r.studentAnswerRead)")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Text(r.reason)
                            .font(.caption)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .padding(10)
                .officialGlassCard(cornerRadius: 12)
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(isSelected ? Color.redPen : Color.clear, lineWidth: 2)
                )
                .id(r.problemId)
                .onTapGesture {
                    selectedProblemId = r.problemId
                }
            }
        }
    }
}

private struct MultiImageFullscreenView: View {
    @Environment(\.dismiss) private var dismiss
    let images: [Data]
    @Binding var currentIndex: Int

    var body: some View {
        NavigationStack {
            ZStack {
                Color.black.ignoresSafeArea()
                TabView(selection: $currentIndex) {
                    ForEach(Array(images.enumerated()), id: \.offset) { idx, data in
                        if let img = UIImage(data: data) {
                            Image(uiImage: img)
                                .resizable()
                                .scaledToFit()
                                .padding(8)
                                .tag(idx)
                        }
                    }
                }
                .tabViewStyle(.page(indexDisplayMode: .automatic))
            }
            .navigationTitle("\(min(currentIndex + 1, max(images.count, 1))) / \(images.count) 枚目")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                        .foregroundStyle(.white)
                }
            }
        }
    }
}

// MARK: - 先生へのピンポイント質問チャットシート
struct TeacherChatSheet: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss
    let problem: ProblemItem
    let redPenTip: String?

    @State private var messages: [ChatMessageItem] = []
    @State private var input: String = ""
    @State private var sending: Bool = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("【対象問題】\(problem.unit)")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)
                    Text(problem.question)
                        .font(.caption)
                        .lineLimit(3)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(12)
                .background(Color.secondary.opacity(0.08))

                ScrollView {
                    VStack(spacing: 10) {
                        ForEach(messages) { msg in
                            HStack {
                                if msg.isUser { Spacer() }
                                Text(msg.text)
                                    .font(.subheadline)
                                    .padding(12)
                                    .background(
                                        msg.isUser ? Color.redPen : Color.secondary.opacity(0.12),
                                        in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    )
                                    .foregroundStyle(msg.isUser ? .white : .primary)
                                if !msg.isUser { Spacer() }
                            }
                        }
                    }
                    .padding(14)
                }

                Divider()

                HStack(spacing: 8) {
                    TextField("わからないところを先生に聞く...", text: $input)
                        .textFieldStyle(.roundedBorder)

                    Button {
                        let q = input.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !q.isEmpty else { return }
                        input = ""
                        messages.append(ChatMessageItem(isUser: true, text: q))
                        Task {
                            sending = true
                            let reply = await store.askTeacher(problem: problem, redPenTip: redPenTip, question: q)
                            messages.append(ChatMessageItem(isUser: false, text: reply))
                            sending = false
                        }
                    } label: {
                        Image(systemName: "paperplane.fill")
                            .padding(10)
                            .background(Color.redPen, in: Circle())
                            .foregroundStyle(.white)
                    }
                    .disabled(sending)
                }
                .padding(12)
            }
            .navigationTitle(store.settings.teacherPersona.label)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
            .onAppear {
                if messages.isEmpty {
                    let intro = store.personaText(
                        gentle: "どこで迷ったか気軽に教えてくださいね。1つずつ一緒に解いていきましょう！",
                        cool: "疑問点を入力しよう。途中式や考え方の手順を端的に解説する。",
                        passionate: "わからないところは今すぐ解決だ！何でも遠慮なく聞いてくれ！！"
                    )
                    messages.append(ChatMessageItem(isUser: false, text: intro))
                }
            }
        }
    }
}

// MARK: - 類題スピード特訓シート
struct SimilarProblemsSheet: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss
    let baseProblem: ProblemItem

    @State private var items: [ProblemItem] = []
    @State private var showAnswers: Bool = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text("「\(baseProblem.unit)」の類題で今すぐ定着させましょう！")
                        .font(.subheadline.bold())

                    ForEach(Array(items.enumerated()), id: \.element.id) { idx, item in
                        VStack(alignment: .leading, spacing: 8) {
                            Text("類題 \(idx + 1)（\(item.subject.rawValue)）")
                                .font(.caption.bold())
                                .foregroundStyle(Color.redPen)
                            Text(item.question)
                                .font(.body)
                            Text("ヒント：\(item.hint)")
                                .font(.caption)
                                .foregroundStyle(.secondary)

                            if showAnswers {
                                Divider()
                                Text("【正解】\(item.answer)")
                                    .font(.subheadline.bold())
                                    .foregroundStyle(Color.redPen)
                                Text(item.explanation)
                                    .font(.caption)
                            }
                        }
                        .padding(14)
                        .officialGlassCard(cornerRadius: 16)
                    }

                    HStack(spacing: 10) {
                        Button {
                            withAnimation { showAnswers.toggle() }
                        } label: {
                            Text(showAnswers ? "答えを隠す" : "答え合わせをする")
                                .font(.subheadline.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(Color.redPen, in: RoundedRectangle(cornerRadius: 14))
                                .foregroundStyle(.white)
                        }

                        Button {
                            showAnswers = false
                            items = store.generateSimilar(for: baseProblem)
                        } label: {
                            Text("別の類題を作る")
                                .font(.subheadline.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .officialGlassCard(cornerRadius: 14)
                        }
                    }
                }
                .padding(16)
            }
            .navigationTitle("類題スピード練習")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
            .onAppear {
                items = store.generateSimilar(for: baseProblem)
            }
        }
    }
}

// MARK: - 「自分はわかってる？」理解度チェックテスト＆途中式ステップ診断シート
struct UnderstandingTestSheet: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss

    @State private var selectedSubject: Subject? = .math
    @State private var questionCount: Int = 3
    @State private var problems: [ProblemItem] = []
    @State private var stepsMap: [String: String] = [:]
    @State private var answersMap: [String: String] = [:]
    @State private var confidenceMap: [String: ConfidenceLevel] = [:]
    @State private var results: [StepTestResultItem]?
    @State private var showPlanSheet: Bool = false

    var body: some View {
        NavigationStack {
            ZStack {
                NotebookBackdropView()

                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("途中式を1行ずつ見て、どこが間違っているか赤ペン診断します。")
                                .font(.caption)
                                .foregroundStyle(.secondary)

                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 6) {
                                    subjectChip(title: "全教科", subj: nil)
                                    ForEach(Subject.allCases) { s in
                                        subjectChip(title: s.rawValue, subj: s)
                                    }
                                }
                            }

                            HStack(spacing: 8) {
                                Picker("問数", selection: $questionCount) {
                                    Text("3問").tag(3)
                                    if store.currentUser.hasActivePro {
                                        Text("5問").tag(5)
                                        Text("10問").tag(10)
                                    } else {
                                        Text("5問🔒").tag(5)
                                    }
                                }
                                .pickerStyle(.segmented)
                                .frame(width: store.currentUser.hasActivePro ? 170 : 140)
                                .onChange(of: questionCount) { _, next in
                                    if !store.currentUser.hasActivePro && next > 3 {
                                        questionCount = 3
                                        showPlanSheet = true
                                    }
                                }

                                Button {
                                    rebuildTest()
                                } label: {
                                    Label("テストを作成", systemImage: "arrow.clockwise")
                                        .font(.caption.bold())
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 9)
                                        .background(Color.redPen, in: RoundedRectangle(cornerRadius: 12))
                                        .foregroundStyle(.white)
                                }
                            }
                        }
                        .padding(14)
                        .officialGlassCard(cornerRadius: 16)

                        if let resList = results {
                            let ok = resList.filter { $0.mark == .circle }.count
                            let acc = resList.isEmpty ? 0 : Int(round(Double(ok) / Double(resList.count) * 100))
                            HStack {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text("理解度テスト結果：\(ok) / \(resList.count) 問正解（\(acc)%）")
                                        .font(.subheadline.weight(.black))
                                        .foregroundStyle(Color.redPen)
                                    Text("間違いは「まちがい集」と「勉強法・ノート」に保存済み")
                                        .font(.caption2)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                                if acc >= 80 { HanamaruStampView() }
                            }
                            .padding(12)
                            .officialGlassCard(cornerRadius: 14)
                        }

                        ForEach(Array(problems.enumerated()), id: \.element.id) { idx, prob in
                            testProblemCard(index: idx + 1, prob: prob)
                        }

                        if !problems.isEmpty {
                            Button {
                                let payload = problems.map { p in
                                    (
                                        problem: p,
                                        steps: stepsMap[p.id] ?? "",
                                        answer: answersMap[p.id] ?? "",
                                        confidence: confidenceMap[p.id] ?? .unsure
                                    )
                                }
                                results = store.gradeUnderstandingTest(items: payload)
                            } label: {
                                Label("途中式と答えを赤ペン判定する", systemImage: "checkmark.seal.fill")
                                    .font(.headline.bold())
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 14)
                                    .background(Color.redPen, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                                    .foregroundStyle(.white)
                            }
                        }
                    }
                    .padding(14)
                }
            }
            .navigationTitle("理解度＆途中式テスト")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
            .onAppear {
                if problems.isEmpty { rebuildTest() }
            }
            .sheet(isPresented: $showPlanSheet) {
                ApplePayPlanSheet()
                    .environmentObject(store)
            }
        }
    }

    private func rebuildTest() {
        results = nil
        problems = store.generateUnderstandingTest(subject: selectedSubject, count: questionCount)
        stepsMap = [:]
        answersMap = [:]
        confidenceMap = Dictionary(uniqueKeysWithValues: problems.map { ($0.id, .unsure) })
    }

    private func subjectChip(title: String, subj: Subject?) -> some View {
        let active = selectedSubject == subj
        return Button {
            selectedSubject = subj
        } label: {
            Text(title)
                .font(.caption.bold())
                .padding(.horizontal, 11)
                .padding(.vertical, 6)
                .background(active ? Color.redPen : Color.white, in: Capsule())
                .foregroundStyle(active ? .white : .black)
                .overlay(Capsule().stroke(active ? Color.redPen : Color.gray.opacity(0.25), lineWidth: 1))
        }
    }

    private func testProblemCard(index: Int, prob: ProblemItem) -> some View {
        let conf = confidenceMap[prob.id] ?? .unsure
        let res = results?.first(where: { $0.problemId == prob.id })

        return VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("問\(index) [\(prob.subject.rawValue)] \(prob.unit)")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)
                    Text(prob.question)
                        .font(.subheadline)
                        .foregroundStyle(.black)
                }
                Spacer()
                if let r = res {
                    RedPenMarkView(mark: r.mark, size: 34)
                }
            }

            // 自分はわかってるか自己チェック
            VStack(alignment: .leading, spacing: 4) {
                Text("自分はわかってる？")
                    .font(.caption2.bold())
                    .foregroundStyle(.secondary)
                HStack(spacing: 6) {
                    ForEach(ConfidenceLevel.allCases) { level in
                        let active = conf == level
                        Button {
                            confidenceMap[prob.id] = level
                        } label: {
                            Text(level.rawValue)
                                .font(.caption2.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 6)
                                .background(active ? Color.black : Color.gray.opacity(0.12), in: RoundedRectangle(cornerRadius: 8))
                                .foregroundStyle(active ? .white : .black)
                        }
                    }
                }
            }

            if isWritableQuestion(subject: prob.subject, question: prob.question) {
                InlineHandwritingAnswerPad(
                    title: prob.subject == .math ? "✍️ 計算・途中式を手書きする（書く問題）" : "✍️ 漢字・ことばを手書きする（書く問題）",
                    recognizedText: Binding(
                        get: { answersMap[prob.id] ?? "" },
                        set: { answersMap[prob.id] = $0 }
                    ),
                    stepsText: Binding(
                        get: { stepsMap[prob.id] ?? "" },
                        set: { stepsMap[prob.id] = $0 }
                    )
                )
            }

            VStack(alignment: .leading, spacing: 4) {
                Text("途中式（1行ずつ書くと何行目が違うか判定！）")
                    .font(.caption2.bold())
                    .foregroundStyle(.secondary)
                TextEditor(text: Binding(
                    get: { stepsMap[prob.id] ?? "" },
                    set: { stepsMap[prob.id] = $0 }
                ))
                .font(.system(.caption, design: .monospaced))
                .frame(height: 68)
                .padding(6)
                .background(Color.white, in: RoundedRectangle(cornerRadius: 10))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.gray.opacity(0.35), lineWidth: 1))
            }

            TextField("最終の答えを入力（単位も書こう）", text: Binding(
                get: { answersMap[prob.id] ?? "" },
                set: { answersMap[prob.id] = $0 }
            ))
            .textFieldStyle(.roundedBorder)

            if let r = res {
                VStack(alignment: .leading, spacing: 6) {
                    Text(r.understandingDiagnosis)
                        .font(.caption2.weight(.black))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Color.redPen, in: Capsule())
                        .foregroundStyle(.white)

                    Text("赤ペン指摘：\(r.redPenTip)")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)

                    Text(r.reason)
                        .font(.caption2)

                    if store.currentUser.hasActivePro {
                        ForEach(r.stepsAnalyzed) { st in
                            HStack(alignment: .top, spacing: 6) {
                                Image(systemName: st.ok ? "checkmark.circle.fill" : "xmark.octagon.fill")
                                    .foregroundStyle(st.ok ? .green : Color.redPen)
                                    .font(.caption)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text("\(st.lineNumber)行目: \(st.line)")
                                        .font(.caption2.monospaced().bold())
                                    Text(st.comment)
                                        .font(.caption2)
                                        .foregroundStyle(st.ok ? .secondary : Color.redPen)
                                }
                            }
                            .padding(6)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(st.ok ? Color.green.opacity(0.08) : Color.redPen.opacity(0.08), in: RoundedRectangle(cornerRadius: 8))
                        }
                    } else if !r.stepsAnalyzed.isEmpty {
                        Button {
                            showPlanSheet = true
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "lock.fill")
                                Text("途中式の1行ごとの赤ペン指摘を見る（7日パス ¥250〜）")
                            }
                            .font(.caption2.bold())
                            .frame(maxWidth: .infinity)
                            .padding(8)
                            .background(Color.hanamaruGold.opacity(0.16), in: RoundedRectangle(cornerRadius: 8))
                            .foregroundStyle(.black)
                        }
                    }

                    Text("【正解】\(prob.answer)")
                        .font(.caption2.bold())
                }
                .padding(10)
                .background(Color.redPen.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))
            }
        }
        .padding(14)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.black.opacity(0.1), lineWidth: 1))
    }
}

// MARK: - 公式ドリル本棚タブ（小1〜中3対応・学年別デザイン・教科テーマカラー・AI消費0%採点）

private struct NativeDrillQuestion: Identifiable {
    let id: String
    let question: String
    let answer: String
    let accepted: [String]
    let hint: String
    let explanation: String
}

private struct NativeDrillBook: Identifiable {
    let id: String
    let subject: Subject
    let grades: [GradeLevel]
    let order: Int
    let title: String
    let hiraganaTitle: String
    let subtitle: String
    let hiraganaSubtitle: String
    let questions: [NativeDrillQuestion]

    var textbookPoints: [String] {
        questions.map { "・\($0.hint)\n　→ \($0.explanation)" }
    }
}

private let NATIVE_DRILL_BOOKS: [NativeDrillBook] = [
    NativeDrillBook(
        id: "ios-e12-math-1",
        subject: .math,
        grades: [.e1, .e2],
        order: 1,
        title: "たしざん・ひきざん ドリル",
        hiraganaTitle: "たしざん・ひきざん",
        subtitle: "10のまとまりと くりあがり",
        hiraganaSubtitle: "10のまとまりを つくろう",
        questions: [
            NativeDrillQuestion(id: "q1", question: "7 + 5 = ？", answer: "12", accepted: ["12"], hint: "7に 3を たすと 10に なるよ！", explanation: "7+3=10、10+2=12 だよ。"),
            NativeDrillQuestion(id: "q2", question: "14 - 6 = ？", answer: "8", accepted: ["8"], hint: "10から 6を ひいてみよう。", explanation: "10-6=4、4+4=8 に なるよ。"),
            NativeDrillQuestion(id: "q3", question: "りんごが 9こ。4こ たべると のこりは なんこ？", answer: "5", accepted: ["5", "5こ"], hint: "ひきざんで もとめよう。", explanation: "9 - 4 = 5こ です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-e12-math-2",
        subject: .math,
        grades: [.e1, .e2],
        order: 2,
        title: "九九と とけい ドリル",
        hiraganaTitle: "九九と とけい",
        subtitle: "かけざん九九の きほん",
        hiraganaSubtitle: "リズムで おぼえる 九九",
        questions: [
            NativeDrillQuestion(id: "q1", question: "4 × 6 = ？", answer: "24", accepted: ["24"], hint: "「しろく」の 九九だよ！", explanation: "4 × 6 = 24 です。"),
            NativeDrillQuestion(id: "q2", question: "8 × 7 = ？", answer: "56", accepted: ["56"], hint: "「はちしち」を おもいだそう。", explanation: "8 × 7 = 56 です。"),
            NativeDrillQuestion(id: "q3", question: "1時間は なん分ですか？（数字のみ）", answer: "60", accepted: ["60", "60分"], hint: "ながい はりが 1しゅう する時間だよ。", explanation: "1時間 = 60分 です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-e12-kokugo-1",
        subject: .japanese,
        grades: [.e1, .e2],
        order: 1,
        title: "ひらがな・ことばの きほん",
        hiraganaTitle: "ことばの きほん",
        subtitle: "はんたいことばと かん字",
        hiraganaSubtitle: "たのしい ことばあそび",
        questions: [
            NativeDrillQuestion(id: "q1", question: "「おおきい」の はんたいは？", answer: "ちいさい", accepted: ["ちいさい", "小さい"], hint: "「ち」から はじまるよ。", explanation: "「おおきい」↔「ちいさい」です。"),
            NativeDrillQuestion(id: "q2", question: "「あつい」の はんたいは？", answer: "さむい", accepted: ["さむい", "寒い", "つめたい", "冷たい"], hint: "ふゆに かんじる ことばだよ。", explanation: "「さむい」「つめたい」が 正解です。"),
            NativeDrillQuestion(id: "q3", question: "「やま」を かん字で かくと？", answer: "山", accepted: ["山"], hint: "3かいて かく かん字だよ。", explanation: "「山」です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-e36-math-1",
        subject: .math,
        grades: [.e3, .e4, .e5, .e6],
        order: 1,
        title: "わり算・小数・割合マスター",
        hiraganaTitle: "わり算と小数",
        subtitle: "計算のきまりと割合・速さ",
        hiraganaSubtitle: "計算のきまり",
        questions: [
            NativeDrillQuestion(id: "q1", question: "96 ÷ 4 = ？", answer: "24", accepted: ["24"], hint: "80と16に分けて考えよう。", explanation: "80÷4=20、16÷4=4 なので 24 です。"),
            NativeDrillQuestion(id: "q2", question: "1.5 × 4 = ？", answer: "6", accepted: ["6", "6.0"], hint: "15 × 4 = 60 から小数点を戻そう。", explanation: "1.5 × 4 = 6 です。"),
            NativeDrillQuestion(id: "q3", question: "1,000円の 20%引きは いくら？（数字のみ）", answer: "800", accepted: ["800", "800円"], hint: "1000 × 0.8 を計算しよう。", explanation: "800円 です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-e36-kokugo-1",
        subject: .japanese,
        grades: [.e3, .e4, .e5, .e6],
        order: 1,
        title: "漢字・主語述語・ことわざ",
        hiraganaTitle: "漢字とことわざ",
        subtitle: "読解と語彙の土台づくり",
        hiraganaSubtitle: "ことばのルール",
        questions: [
            NativeDrillQuestion(id: "q1", question: "「犬も歩けば（　）に当たる」の（　）は？", answer: "棒", accepted: ["棒", "ぼう"], hint: "「ぼう」だよ。", explanation: "「犬も歩けば棒に当たる」です。"),
            NativeDrillQuestion(id: "q2", question: "「妹が学校へ走る。」の述語はどれ？", answer: "走る", accepted: ["走る", "はしる"], hint: "「どうする」を表す言葉だよ。", explanation: "述語は「走る」です。"),
            NativeDrillQuestion(id: "q3", question: "「きょうりょく（力を合わせる）」を漢字2字で？", answer: "協力", accepted: ["協力"], hint: "「協」と「力」の組み合わせ。", explanation: "「協力」です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-e36-science-1",
        subject: .science,
        grades: [.e3, .e4, .e5, .e6],
        order: 1,
        title: "植物・気体・てこのはたらき",
        hiraganaTitle: "植物と実験",
        subtitle: "観察と実験のポイント整理",
        hiraganaSubtitle: "理科の基本",
        questions: [
            NativeDrillQuestion(id: "q1", question: "日光を受けて葉でデンプンを作るはたらきは？", answer: "光合成", accepted: ["光合成"], hint: "光を使って「合成」するよ。", explanation: "「光合成」です。"),
            NativeDrillQuestion(id: "q2", question: "ものを燃やすはたらきがある気体は？", answer: "酸素", accepted: ["酸素", "さんそ"], hint: "空気中に約21%ある気体だよ。", explanation: "「酸素」です。"),
            NativeDrillQuestion(id: "q3", question: "てこがつり合うとき、左右の「距離 × 重さ」はどうなる？（漢字2字）", answer: "同じ", accepted: ["同じ", "等しい"], hint: "左と右を比べてみよう。", explanation: "「同じ」になります。")
        ]
    ),
    NativeDrillBook(
        id: "ios-e36-social-1",
        subject: .social,
        grades: [.e3, .e4, .e5, .e6],
        order: 1,
        title: "日本の地理・都道府県・歴史",
        hiraganaTitle: "地図と日本",
        subtitle: "都道府県と歴史・憲法",
        hiraganaSubtitle: "日本のこと",
        questions: [
            NativeDrillQuestion(id: "q1", question: "日本で一番面積が大きい都道府県は？", answer: "北海道", accepted: ["北海道"], hint: "一番北にある島だよ。", explanation: "北海道です。"),
            NativeDrillQuestion(id: "q2", question: "日本国憲法の三大原則は国民主権・基本的人権の尊重と何？", answer: "平和主義", accepted: ["平和主義"], hint: "戦争をしない考えだよ。", explanation: "「平和主義」です。"),
            NativeDrillQuestion(id: "q3", question: "江戸幕府を開いた人物は誰？", answer: "徳川家康", accepted: ["徳川家康"], hint: "1603年に将軍になったよ。", explanation: "徳川家康です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-e36-english-1",
        subject: .english,
        grades: [.e3, .e4, .e5, .e6],
        order: 1,
        title: "小学生の楽しい英語表現",
        hiraganaTitle: "えいごであそぼう",
        subtitle: "あいさつ・曜日・すきなもの",
        hiraganaSubtitle: "あいさつとたんご",
        questions: [
            NativeDrillQuestion(id: "q1", question: "「私はサッカーが好きです」→ I ( ) soccer.", answer: "like", accepted: ["like"], hint: "「〜が好き」を表す動詞だよ。", explanation: "I like soccer. です。"),
            NativeDrillQuestion(id: "q2", question: "「日曜日」を英語で書くと？", answer: "Sunday", accepted: ["Sunday", "sunday"], hint: "Sun ＋ day だよ。", explanation: "Sunday です。"),
            NativeDrillQuestion(id: "q3", question: "「おはようございます」→ Good ( ).", answer: "morning", accepted: ["morning", "Morning"], hint: "「朝」を表す単語だよ。", explanation: "Good morning. です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-j13-math-1",
        subject: .math,
        grades: [.j1, .j2, .j3],
        order: 1,
        title: "正負の数・文字式・方程式",
        hiraganaTitle: "中学数学",
        subtitle: "中学数学の計算＆移項の完全攻略",
        hiraganaSubtitle: "計算攻略",
        questions: [
            NativeDrillQuestion(id: "q1", question: "(-3) × (-4) + 2 = ？", answer: "14", accepted: ["14"], hint: "マイナス×マイナスはプラス！", explanation: "12 + 2 = 14 です。"),
            NativeDrillQuestion(id: "q2", question: "方程式 3x - 5 = 10 の解 x = ？", answer: "5", accepted: ["5", "x=5"], hint: "-5を移項すると+5になるよ。", explanation: "3x = 15 より x = 5 です。"),
            NativeDrillQuestion(id: "q3", question: "(x+3)(x-3) を展開すると x² - ( ) になる。（ ）は？", answer: "9", accepted: ["9"], hint: "和と差の積 (a+b)(a-b) = a² - b²。", explanation: "x² - 9 です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-j13-english-1",
        subject: .english,
        grades: [.j1, .j2, .j3],
        order: 1,
        title: "中学英語 文法＆定期テスト対策",
        hiraganaTitle: "中学英語",
        subtitle: "過去形・不定詞・受動態",
        hiraganaSubtitle: "英文法",
        questions: [
            NativeDrillQuestion(id: "q1", question: "He ( ) tennis yesterday.（昨日テニスをした）", answer: "played", accepted: ["played"], hint: "yesterday があるから過去形！", explanation: "played です。"),
            NativeDrillQuestion(id: "q2", question: "I am ( ) to visit the library tomorrow.", answer: "going", accepted: ["going"], hint: "be going to ＋ 動詞の原形。", explanation: "going です。"),
            NativeDrillQuestion(id: "q3", question: "This book was ( ) by him.（writeの過去分詞）", answer: "written", accepted: ["written"], hint: "write - wrote - written。", explanation: "written です。")
        ]
    ),
    NativeDrillBook(
        id: "ios-j13-kokugo-1",
        subject: .japanese,
        grades: [.j1, .j2, .j3],
        order: 1,
        title: "中学国語 文法・古文・漢字",
        hiraganaTitle: "中学国語",
        subtitle: "定期テスト＆入試頻出ポイント",
        hiraganaSubtitle: "古文と文法",
        questions: [
            NativeDrillQuestion(id: "q1", question: "古文の「いと」を現代語にすると？", answer: "とても", accepted: ["とても", "たいへん"], hint: "「いとをかし」＝とても趣がある。", explanation: "「とても」です。"),
            NativeDrillQuestion(id: "q2", question: "言い切りの形がウ段で終わり、活用がある品詞は？", answer: "動詞", accepted: ["動詞"], hint: "「走る・書く」などの品詞。", explanation: "「動詞」です。"),
            NativeDrillQuestion(id: "q3", question: "「矛盾」とは前後のつじつまが（合う / 合わない）こと？", answer: "合わない", accepted: ["合わない"], hint: "どんな盾も通す矛と防ぐ盾の話。", explanation: "「合わない」ことです。")
        ]
    ),
    NativeDrillBook(
        id: "ios-j13-science-1",
        subject: .science,
        grades: [.j1, .j2, .j3],
        order: 1,
        title: "中学理科 電気・化学・イオン",
        hiraganaTitle: "中学理科",
        subtitle: "オームの法則・電気分解・イオン",
        hiraganaSubtitle: "理科計算",
        questions: [
            NativeDrillQuestion(id: "q1", question: "電圧 6V、抵抗 3Ω のとき電流は何A？（数字のみ）", answer: "2", accepted: ["2", "2A"], hint: "電流 ＝ 電圧 ÷ 抵抗。", explanation: "6 ÷ 3 = 2A です。"),
            NativeDrillQuestion(id: "q2", question: "水の電気分解で陽極（＋極）に発生する気体は？", answer: "酸素", accepted: ["酸素"], hint: "陰極に水素、陽極に…？", explanation: "「酸素」です。"),
            NativeDrillQuestion(id: "q3", question: "酸性の水溶液に共通して含まれるイオンは「（　）イオン」？", answer: "水素", accepted: ["水素", "H+"], hint: "H⁺ で表されるよ。", explanation: "「水素」イオンです。")
        ]
    ),
    NativeDrillBook(
        id: "ios-j13-social-1",
        subject: .social,
        grades: [.j1, .j2, .j3],
        order: 1,
        title: "中学社会 地理・歴史・公民",
        hiraganaTitle: "中学社会",
        subtitle: "重要年代・条約・三権分立",
        hiraganaSubtitle: "歴史と公民",
        questions: [
            NativeDrillQuestion(id: "q1", question: "源頼朝が開いた幕府は「（　）幕府」？", answer: "鎌倉", accepted: ["鎌倉", "かまくら"], hint: "神奈川県の地名だよ。", explanation: "「鎌倉」幕府です。"),
            NativeDrillQuestion(id: "q2", question: "三権分立で法律を作る「国権の最高機関」は？", answer: "国会", accepted: ["国会"], hint: "衆議院と参議院からなるよ。", explanation: "「国会」です。"),
            NativeDrillQuestion(id: "q3", question: "1854年にアメリカと結んだ開港の条約は「日米（　）条約」？", answer: "和親", accepted: ["和親"], hint: "ペリーが再来航して結んだよ。", explanation: "日米「和親」条約です。")
        ]
    )
]

struct BookshelfTabView: View {
    @EnvironmentObject var store: AppStore

    @State private var subjectFilter: Subject? = nil
    @State private var selectedUnitId: String? = nil
    @State private var selectedTextbook: [String: String] = (UserDefaults.standard.dictionary(forKey: "marutsuke_ios_textbooks") as? [String: String]) ?? [:]
    @State private var clearedIds: Set<String> = Set(UserDefaults.standard.stringArray(forKey: "marutsuke_ios_cleared_drills") ?? [])
    @State private var activeBook: NativeDrillBook? = nil
    @State private var bookMode: Int = 0 // 0 = 教科書まとめ, 1 = 練習ドリル
    @State private var userAnswers: [String: String] = [:]
    @State private var openHints: Set<String> = []
    @State private var results: [String: Bool]? = nil

    private var booksForGrade: [NativeDrillBook] {
        let base = NATIVE_DRILL_BOOKS
            .filter { $0.grades.contains(store.settings.grade) }
            .filter { subjectFilter == nil || $0.subject == subjectFilter }

        let targetSubjs: [Subject] = subjectFilter.map { [$0] } ?? Subject.allCases
        var generated: [NativeDrillBook] = []
        for s in targetSubjs {
            let units = CurriculumMasterCatalog.units(for: store.settings.grade, subject: s)
            for (uIdx, u) in units.enumerated() {
                if base.contains(where: { $0.subject == s && $0.title.contains(u.unitName.prefix(4)) }) {
                    continue
                }
                let probs = AppStore.generateProblems(grade: store.settings.grade, difficulty: store.settings.difficulty, subjects: [s], count: 3)
                let drillQs = probs.enumerated().map { pIdx, p in
                    NativeDrillQuestion(
                        id: "\(u.id)-q\(pIdx)",
                        question: p.question,
                        answer: p.answer,
                        accepted: [p.answer],
                        hint: u.summaryPoints.first ?? p.hint,
                        explanation: p.explanation
                    )
                }
                let kwText = u.keywords.prefix(3).joined(separator: "・")
                generated.append(NativeDrillBook(
                    id: "textbook-\(u.id)",
                    subject: s,
                    grades: [store.settings.grade],
                    order: uIdx + 1,
                    title: u.unitName,
                    hiraganaTitle: u.unitName,
                    subtitle: kwText.isEmpty ? "\(store.settings.grade.rawValue) \(s.rawValue)" : kwText,
                    hiraganaSubtitle: kwText.isEmpty ? "\(store.settings.grade.rawValue) \(s.rawValue)" : kwText,
                    questions: drillQs
                ))
            }
        }
        var result = (base + generated).sorted {
            if $0.subject.rawValue != $1.subject.rawValue {
                return $0.subject.rawValue < $1.subject.rawValue
            }
            return $0.order < $1.order
        }
        let unresolvedWrong = store.wrongBank.filter { !$0.resolved && (subjectFilter == nil || $0.problem.subject == subjectFilter) }
        if !unresolvedWrong.isEmpty {
            let wrongQs = unresolvedWrong.prefix(6).enumerated().map { i, w in
                NativeDrillQuestion(
                    id: "wrong-\(w.id)-\(i)",
                    question: "【\(w.problem.unit)】\(w.problem.question)",
                    answer: w.problem.answer,
                    accepted: [w.problem.answer],
                    hint: w.redPenTip,
                    explanation: w.reason
                )
            }
            let wrongBook = NativeDrillBook(
                id: "textbook-wrong-review",
                subject: unresolvedWrong.first?.problem.subject ?? .math,
                grades: [store.settings.grade],
                order: 0,
                title: "まちがえた問題 復習教科書（\(unresolvedWrong.count)問）",
                hiraganaTitle: "まちがえた もんだい ふくしゅう（\(unresolvedWrong.count)もん）",
                subtitle: "丸つけ・テストで間違えたポイントを教科書で復習",
                hiraganaSubtitle: "まちがえた ところを ふくしゅうしよう",
                questions: wrongQs
            )
            result.insert(wrongBook, at: 0)
        }
        return result
    }

    private func themeColors(for subject: Subject, soft: Bool) -> [Color] {
        switch subject {
        case .math:
            return soft ? [Color(red: 0.45, green: 0.72, blue: 0.98), Color(red: 0.25, green: 0.52, blue: 0.92)] : [Color.blue, Color.indigo]
        case .japanese:
            return soft ? [Color(red: 0.98, green: 0.56, blue: 0.64), Color(red: 0.92, green: 0.36, blue: 0.46)] : [Color.redPen, Color.pink]
        case .english:
            return soft ? [Color(red: 0.68, green: 0.52, blue: 0.96), Color(red: 0.48, green: 0.38, blue: 0.88)] : [Color.purple, Color.indigo]
        case .science:
            return soft ? [Color(red: 0.42, green: 0.82, blue: 0.64), Color(red: 0.16, green: 0.64, blue: 0.46)] : [Color.green, Color.teal]
        case .social:
            return soft ? [Color(red: 0.98, green: 0.74, blue: 0.38), Color(red: 0.92, green: 0.54, blue: 0.16)] : [Color.orange, Color.brown]
        }
    }

    private func publishers(for subject: Subject) -> [String] {
        switch subject {
        case .math: return ["東京書籍", "啓林館", "学校図書", "教育出版"]
        case .japanese: return ["光村図書", "東京書籍", "教育出版"]
        case .english: return ["東京書籍", "開隆堂", "三省堂"]
        case .science: return ["東京書籍", "啓林館", "大日本図書"]
        case .social: return ["東京書籍", "帝国書院", "教育出版"]
        }
    }

    private func normalize(_ s: String) -> String {
        let half = s.applyingTransform(.fullwidthToHalfwidth, reverse: false) ?? s
        return half.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: " ", with: "")
            .lowercased()
    }

    var body: some View {
        NavigationStack {
            ZStack {
                NotebookBackdropView()

                ScrollView {
                    VStack(spacing: 14) {
                        let isLower = store.settings.grade.isLowerElementary
                        let clearedCount = booksForGrade.filter { clearedIds.contains($0.id) }.count

                        // ヘッダーカード
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(isLower ? "\(store.settings.grade.rawValue) の 公式ドリル ほんだな" : "\(store.settings.grade.rawValue) 教科書対応 公式ドリル本棚")
                                        .font(.caption.bold())
                                        .foregroundStyle(Color.redPen)
                                    Text(isLower ? "シールを あつめよう！" : "AI消費0%・クリアでシール獲得")
                                        .font(.headline.bold())
                                }
                                Spacer()
                                VStack(spacing: 2) {
                                    Text(isLower ? "シール" : "クリア")
                                        .font(.caption2)
                                        .foregroundStyle(.secondary)
                                    Text("\(clearedCount)/\(booksForGrade.count)")
                                        .font(.subheadline.weight(.black))
                                        .foregroundStyle(Color.redPen)
                                }
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(Color.redPen.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
                            }

                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 8) {
                                    Button {
                                        subjectFilter = nil
                                    } label: {
                                        Text(isLower ? "ぜんぶ" : "全教科")
                                            .font(.caption.bold())
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 6)
                                            .background(subjectFilter == nil ? Color.redPen : Color.white, in: Capsule())
                                            .foregroundStyle(subjectFilter == nil ? .white : .primary)
                                    }
                                    ForEach(Subject.allCases) { s in
                                        Button {
                                            subjectFilter = s
                                        } label: {
                                            Text(s.rawValue)
                                                .font(.caption.bold())
                                                .padding(.horizontal, 12)
                                                .padding(.vertical, 6)
                                                .background(subjectFilter == s ? Color.black : Color.white, in: Capsule())
                                                .foregroundStyle(subjectFilter == s ? .white : .primary)
                                        }
                                    }
                                }
                            }

                            if let s = subjectFilter {
                                ScrollView(.horizontal, showsIndicators: false) {
                                    HStack(spacing: 6) {
                                        Text("教科書:")
                                            .font(.caption2.bold())
                                            .foregroundStyle(.secondary)
                                        let cur = selectedTextbook[s.rawValue] ?? publishers(for: s)[0]
                                        ForEach(publishers(for: s), id: \.self) { pub in
                                            Button {
                                                selectedTextbook[s.rawValue] = pub
                                                UserDefaults.standard.set(selectedTextbook, forKey: "marutsuke_ios_textbooks")
                                            } label: {
                                                Text(pub)
                                                    .font(.caption2.bold())
                                                    .padding(.horizontal, 8)
                                                    .padding(.vertical, 4)
                                                    .background(cur == pub ? Color.redPen.opacity(0.14) : Color.white, in: RoundedRectangle(cornerRadius: 8))
                                                    .foregroundStyle(cur == pub ? Color.redPen : .primary)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        .padding(14)
                        .officialGlassCard(cornerRadius: 18)

                        let unresolvedWrong = store.wrongBank.filter { !$0.resolved }
                        if !unresolvedWrong.isEmpty {
                            VStack(alignment: .leading, spacing: 6) {
                                Label("まちがえたところも教科書で復習（\(unresolvedWrong.count)件）", systemImage: "exclamationmark.bubble.fill")
                                    .font(.caption.weight(.black))
                                    .foregroundStyle(Color.redPen)
                                ScrollView(.horizontal, showsIndicators: false) {
                                    HStack(spacing: 8) {
                                        ForEach(unresolvedWrong.prefix(5)) { w in
                                            Button {
                                                userAnswers = [:]
                                                openHints = []
                                                results = nil
                                                bookMode = 0
                                                activeBook = booksForGrade.first(where: { $0.id == "textbook-wrong-review" })
                                                    ?? booksForGrade.first(where: { $0.subject == w.problem.subject })
                                            } label: {
                                                VStack(alignment: .leading, spacing: 2) {
                                                    Text("\(w.problem.subject.rawValue)：\(w.problem.unit)")
                                                        .font(.caption2.bold())
                                                        .foregroundStyle(Color.redPen)
                                                    Text(w.redPenTip)
                                                        .font(.system(size: 10))
                                                        .foregroundStyle(.secondary)
                                                        .lineLimit(1)
                                                }
                                                .padding(.horizontal, 10)
                                                .padding(.vertical, 6)
                                                .background(Color.white, in: RoundedRectangle(cornerRadius: 10))
                                                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.redPen.opacity(0.35), lineWidth: 1))
                                            }
                                            .buttonStyle(.plain)
                                        }
                                    }
                                }
                            }
                            .padding(12)
                            .officialGlassCard(cornerRadius: 16)
                        }

                        // 学習指導要領 単元選択UI ＋ 図解プレビュー
                        let activeSubj = subjectFilter ?? .math
                        let currUnits = CurriculumMasterCatalog.units(for: store.settings.grade, subject: activeSubj)
                        if !currUnits.isEmpty {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("\(store.settings.grade.rawValue) \(activeSubj.rawValue) の単元を選ぶ（学習指導要領準拠）")
                                    .font(.caption.weight(.black))
                                    .foregroundStyle(Color.redPen)
                                ScrollView(.horizontal, showsIndicators: false) {
                                    HStack(spacing: 8) {
                                        ForEach(currUnits) { u in
                                            let isChosen = (selectedUnitId ?? currUnits.first?.id) == u.id
                                            Button {
                                                selectedUnitId = u.id
                                            } label: {
                                                Text(u.unitName)
                                                    .font(.caption2.bold())
                                                    .padding(.horizontal, 10)
                                                    .padding(.vertical, 6)
                                                    .background(isChosen ? Color.redPen : Color.white, in: Capsule())
                                                    .foregroundStyle(isChosen ? .white : .primary)
                                                    .overlay(Capsule().stroke(isChosen ? Color.redPen : Color.black.opacity(0.12), lineWidth: 1))
                                            }
                                        }
                                    }
                                }
                                if let chosen = currUnits.first(where: { $0.id == (selectedUnitId ?? currUnits.first?.id) }) {
                                    VStack(alignment: .leading, spacing: 6) {
                                        if !chosen.keywords.isEmpty {
                                            Text("重要キーワード：\(chosen.keywords.joined(separator: " / "))")
                                                .font(.caption2.bold())
                                                .foregroundStyle(.secondary)
                                        }
                                        if !chosen.representativeTexts.isEmpty {
                                            Text("代表教材：\(chosen.representativeTexts.joined(separator: "・"))")
                                                .font(.caption2)
                                                .foregroundStyle(.secondary)
                                        }
                                        ForEach(chosen.summaryPoints, id: \.self) { pt in
                                            Text("• \(pt)")
                                                .font(.caption)
                                        }
                                        if let dk = chosen.diagramKind {
                                            TextbookDiagramView(kind: dk)
                                        }
                                    }
                                    .padding(10)
                                    .background(Color.white.opacity(0.9), in: RoundedRectangle(cornerRadius: 12))
                                }
                            }
                            .padding(12)
                            .officialGlassCard(cornerRadius: 16)
                        }

                        // 本棚グリッド
                        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 14) {
                            ForEach(booksForGrade) { book in
                                let colors = themeColors(for: book.subject, soft: isLower)
                                let isCleared = clearedIds.contains(book.id)
                                let pub = selectedTextbook[book.subject.rawValue] ?? publishers(for: book.subject)[0]

                                Button {
                                    userAnswers = [:]
                                    openHints = []
                                    results = nil
                                    bookMode = 0
                                    activeBook = book
                                } label: {
                                    VStack(alignment: .leading, spacing: 0) {
                                        ZStack(alignment: .bottomTrailing) {
                                            VStack(alignment: .leading, spacing: 6) {
                                                Text(book.subject.rawValue)
                                                    .font(.caption2.bold())
                                                    .padding(.horizontal, 7)
                                                    .padding(.vertical, 3)
                                                    .background(Color.white.opacity(0.24), in: Capsule())
                                                Spacer()
                                                Text("\(pub) 単元\(book.order)")
                                                    .font(.caption2)
                                                    .opacity(0.85)
                                                Text(isLower ? book.hiraganaTitle : book.title)
                                                    .font(.subheadline.weight(.black))
                                                    .multilineTextAlignment(.leading)
                                                    .lineLimit(2)
                                            }
                                            .foregroundStyle(.white)
                                            .frame(maxWidth: .infinity, minHeight: 112, alignment: .leading)
                                            .padding(12)
                                            .background(LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing))

                                            if isCleared {
                                                Text("よくでき\nました!")
                                                    .font(.system(size: 9, weight: .black))
                                                    .multilineTextAlignment(.center)
                                                    .foregroundStyle(.white)
                                                    .frame(width: 48, height: 48)
                                                    .background(Color.redPen, in: Circle())
                                                    .overlay(Circle().stroke(Color.yellow, lineWidth: 2))
                                                    .rotationEffect(.degrees(-10))
                                                    .padding(8)
                                            }
                                        }

                                        HStack {
                                            Text(isLower ? book.hiraganaSubtitle : book.subtitle)
                                                .font(.caption2)
                                                .foregroundStyle(.secondary)
                                                .lineLimit(1)
                                            Spacer()
                                            Text(isCleared ? "済" : "0%")
                                                .font(.caption2.bold())
                                                .foregroundStyle(Color.redPen)
                                        }
                                        .padding(10)
                                        .background(Color.white)
                                    }
                                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                                    .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(Color.black.opacity(0.08), lineWidth: 1))
                                    .shadow(color: .black.opacity(0.06), radius: 5, y: 2)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .padding(14)
                }
            }
            .navigationTitle("ドリル本棚")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(item: $activeBook) { book in
                NavigationStack {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 14) {
                            Picker("表示", selection: $bookMode) {
                                Text("📘 教科書まとめ").tag(0)
                                Text("✏️ 練習ドリル").tag(1)
                            }
                            .pickerStyle(.segmented)

                            Label("AI消費 0%（オフライン採点・教科書対応）", systemImage: "bolt.slash.fill")
                                .font(.caption.bold())
                                .foregroundStyle(.green)

                            if bookMode == 0 {
                                let pub = selectedTextbook[book.subject.rawValue] ?? publishers(for: book.subject)[0]
                                let lowerFlag = (store.settings.grade == .e1 || store.settings.grade == .e2)
                                RealTextbookReaderView(
                                    book: book,
                                    grade: store.settings.grade,
                                    publisher: pub,
                                    isLower: lowerFlag,
                                    onStartDrill: { bookMode = 1 }
                                )
                            } else {
                                ForEach(Array(book.questions.enumerated()), id: \.element.id) { idx, q in
                                VStack(alignment: .leading, spacing: 8) {
                                    HStack(alignment: .top) {
                                        Text("Q\(idx + 1). \(q.question)")
                                            .font(.subheadline.bold())
                                        Spacer()
                                        if let res = results, let ok = res[q.id] {
                                            Text(ok ? "○" : "×")
                                                .font(.title3.weight(.black))
                                                .foregroundStyle(ok ? Color.redPen : .secondary)
                                        }
                                    }

                                    if isWritableQuestion(subject: book.subject, question: q.question) {
                                        InlineHandwritingAnswerPad(
                                            title: book.subject == .math ? "✍️ 計算・答えを手書きする（書く問題）" : "✍️ 漢字・ことばを手書きする（書く問題）",
                                            recognizedText: Binding(
                                                get: { userAnswers[q.id] ?? "" },
                                                set: { userAnswers[q.id] = $0 }
                                            ),
                                            stepsText: nil
                                        )
                                    }

                                    TextField("こたえを入力（手書き認識も自動反映）", text: Binding(
                                        get: { userAnswers[q.id] ?? "" },
                                        set: { userAnswers[q.id] = $0 }
                                    ))
                                    .textFieldStyle(.roundedBorder)

                                    Button(openHints.contains(q.id) ? "ヒントをかくす" : "ヒントを見る") {
                                        if openHints.contains(q.id) { openHints.remove(q.id) }
                                        else { openHints.insert(q.id) }
                                    }
                                    .font(.caption2.bold())

                                    if openHints.contains(q.id) {
                                        Text("💡 \(q.hint)")
                                            .font(.caption)
                                            .padding(8)
                                            .frame(maxWidth: .infinity, alignment: .leading)
                                            .background(Color.yellow.opacity(0.15), in: RoundedRectangle(cornerRadius: 8))
                                    }

                                    if results != nil {
                                        Text("【正解】\(q.answer) — \(q.explanation)")
                                            .font(.caption)
                                            .foregroundStyle(.secondary)
                                    }
                                }
                                .padding(12)
                                .background(Color.white, in: RoundedRectangle(cornerRadius: 14))
                                .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.black.opacity(0.08), lineWidth: 1))
                            }

                            Button {
                                var map: [String: Bool] = [:]
                                var okCount = 0
                                for q in book.questions {
                                    let u = normalize(userAnswers[q.id] ?? "")
                                    let valid = ([q.answer] + q.accepted).map(normalize)
                                    let ok = !u.isEmpty && valid.contains(u)
                                    map[q.id] = ok
                                    if ok { okCount += 1 }
                                }
                                results = map
                                if okCount >= Int(ceil(Double(book.questions.count) * 0.66)) {
                                    clearedIds.insert(book.id)
                                    UserDefaults.standard.set(Array(clearedIds), forKey: "marutsuke_ios_cleared_drills")
                                    store.showToast("クリア！表紙に「よくできました！」シールが押されました！")
                                } else {
                                    store.showToast("\(okCount)/\(book.questions.count)問 正解！もう一度チャレンジしよう！")
                                }
                            } label: {
                                Text("丸つけする（AI消費 0%）")
                                    .font(.headline.bold())
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 12)
                                    .background(Color.redPen, in: RoundedRectangle(cornerRadius: 14))
                                    .foregroundStyle(.white)
                            }
                            }
                        }
                        .padding(16)
                    }
                    .navigationTitle(book.title)
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button("とじる") { activeBook = nil }
                        }
                    }
                }
            }
        }
    }
}

private struct RealTextbookReaderView: View {
    let book: NativeDrillBook
    let grade: GradeLevel
    let publisher: String
    let isLower: Bool
    let onStartDrill: () -> Void

    @State private var pageIndex: Int = 0

    private var unitsForBook: [ElementaryCurriculumUnit] {
        CurriculumMasterCatalog.units(for: grade, subject: book.subject)
    }

    private var totalPages: Int {
        unitsForBook.count + 3
    }

    private var paperColor: Color { Color(red: 0.992, green: 0.980, blue: 0.945) }
    private var inkAccent: Color {
        switch book.subject {
        case .math: return Color(red: 0.12, green: 0.42, blue: 0.85)
        case .japanese: return Color(red: 0.82, green: 0.22, blue: 0.22)
        case .english: return Color(red: 0.45, green: 0.28, blue: 0.78)
        case .science: return Color(red: 0.12, green: 0.56, blue: 0.34)
        case .social: return Color(red: 0.76, green: 0.45, blue: 0.12)
        }
    }

    var body: some View {
        let units = unitsForBook
        VStack(spacing: 12) {
            TabView(selection: $pageIndex) {
                textbookPageFrame(pageNumber: 1, headerTitle: isLower ? "もくじ・このがくねんでならうこと" : "目次・この学年で習う全単元（タップで移動）") {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("\(grade.rawValue) \(book.subject.rawValue)（\(publisher) 準拠・全\(totalPages)ページ）")
                            .font(.subheadline.weight(.black))
                            .foregroundStyle(inkAccent)
                        Text(isLower ? "1ねんかんで ならう たいせつな ことを ぜんぶ まとめているよ！" : "この学年で学習する全単元の目次です。項目をタップするとそのページへ移動します。")
                            .font(.caption)
                            .foregroundStyle(.secondary)

                        ScrollView {
                            VStack(alignment: .leading, spacing: 6) {
                                ForEach(Array(units.enumerated()), id: \.element.id) { idx, item in
                                    Button {
                                        withAnimation { pageIndex = idx + 1 }
                                    } label: {
                                        HStack(alignment: .top, spacing: 8) {
                                            Text("\(idx + 1)")
                                                .font(.caption2.weight(.black))
                                                .frame(width: 20, height: 20)
                                                .background(inkAccent.opacity(0.14), in: Circle())
                                                .foregroundStyle(inkAccent)
                                            VStack(alignment: .leading, spacing: 2) {
                                                Text(item.unitName)
                                                    .font(.caption.bold())
                                                    .foregroundStyle(.primary)
                                                    .multilineTextAlignment(.leading)
                                                    .fixedSize(horizontal: false, vertical: true)
                                                if !item.keywords.isEmpty {
                                                    Text(item.keywords.joined(separator: "・"))
                                                        .font(.system(size: 10))
                                                        .foregroundStyle(.secondary)
                                                }
                                            }
                                            Spacer()
                                            Text("p.\(idx + 2)")
                                                .font(.caption2.bold())
                                                .foregroundStyle(inkAccent)
                                        }
                                        .padding(.vertical, 2)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                    }
                }
                .tag(0)

                ForEach(Array(units.enumerated()), id: \.element.id) { idx, unit in
                    textbookPageFrame(pageNumber: idx + 2, headerTitle: isLower ? "第\(idx + 1)しょう：\(unit.unitName)" : "第\(idx + 1)章：\(unit.unitName)") {
                        ScrollView {
                            VStack(alignment: .leading, spacing: 10) {
                                HStack(spacing: 6) {
                                    Text(isLower ? "たいせつな まとめ" : "重要ポイントまとめ")
                                        .font(.caption.weight(.black))
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 3)
                                        .background(inkAccent, in: Capsule())
                                        .foregroundStyle(.white)
                                    Text("\(grade.rawValue) \(book.subject.rawValue)")
                                        .font(.caption.bold())
                                        .foregroundStyle(inkAccent)
                                }

                                if !unit.keywords.isEmpty {
                                    Text("キーワード：\(unit.keywords.joined(separator: " ／ "))")
                                        .font(.caption2.bold())
                                        .foregroundStyle(.secondary)
                                }
                                if !unit.representativeTexts.isEmpty {
                                    Text("代表教材：\(unit.representativeTexts.joined(separator: "・"))")
                                        .font(.caption2)
                                        .foregroundStyle(.secondary)
                                }

                                ForEach(Array(unit.summaryPoints.enumerated()), id: \.offset) { pIdx, pt in
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(isLower ? "ポイント \(pIdx + 1)" : "要領 \(pIdx + 1)")
                                            .font(.caption2.weight(.black))
                                            .foregroundStyle(inkAccent)
                                        Text(pt)
                                            .font(.caption)
                                            .foregroundStyle(.primary)
                                            .fixedSize(horizontal: false, vertical: true)
                                    }
                                    .padding(10)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .background(Color.white.opacity(0.92), in: RoundedRectangle(cornerRadius: 10))
                                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(inkAccent.opacity(0.28), lineWidth: 1))
                                }

                                if let diagram = unit.diagramKind {
                                    TextbookDiagramView(kind: diagram, accent: inkAccent)
                                }
                            }
                        }
                    }
                    .tag(idx + 1)
                }

                textbookPageFrame(pageNumber: units.count + 2, headerTitle: isLower ? "れいだいと かんがえかた" : "例題と考え方") {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 10) {
                            ForEach(Array(book.questions.enumerated()), id: \.element.id) { idx, q in
                                VStack(alignment: .leading, spacing: 6) {
                                    Text(isLower ? "れいだい \(idx + 1)" : "例題 \(idx + 1)")
                                        .font(.caption.weight(.black))
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 2)
                                        .background(Color.orange, in: Capsule())
                                        .foregroundStyle(.white)
                                    Text(q.question)
                                        .font(.subheadline.bold())
                                    Text("💡 \(isLower ? "かんがえかた" : "考え方")：\(q.hint)")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                    HStack(alignment: .top, spacing: 6) {
                                        Text(isLower ? "こたえ：" : "答え：")
                                            .font(.caption.weight(.black))
                                            .foregroundStyle(Color.redPen)
                                        Text("\(q.answer)（\(q.explanation)）")
                                            .font(.caption.bold())
                                            .foregroundStyle(Color.redPen)
                                            .fixedSize(horizontal: false, vertical: true)
                                    }
                                    .padding(8)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .background(Color.redPen.opacity(0.08), in: RoundedRectangle(cornerRadius: 8))
                                }
                                .padding(10)
                                .background(Color.white.opacity(0.92), in: RoundedRectangle(cornerRadius: 10))
                                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.orange.opacity(0.3), lineWidth: 1))
                            }
                        }
                    }
                }
                .tag(units.count + 1)

                textbookPageFrame(pageNumber: units.count + 3, headerTitle: isLower ? "かくにんしよう！" : "単元の確認と練習へ") {
                    VStack(alignment: .leading, spacing: 14) {
                        Text(isLower ? "この ページまで よめたら ばっちり！" : "全\(totalPages)ページの教科書を確認できました！")
                            .font(.headline.bold())
                            .foregroundStyle(inkAccent)
                        Text(isLower ? "つぎは れんしゅうドリルで ちからを ためしてみよう。AIは つかわないから なんかいでも できるよ！" : "次は練習ドリルで実際に問題を解いて定着させましょう。AI消費0%で何度でも練習できます。")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer()
                        Button {
                            onStartDrill()
                        } label: {
                            Label(isLower ? "れんしゅうドリルを はじめる →" : "理解できたら練習ドリルへ進む →", systemImage: "pencil.and.outline")
                                .font(.headline.bold())
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(Color.redPen, in: RoundedRectangle(cornerRadius: 14))
                                .foregroundStyle(.white)
                        }
                    }
                }
                .tag(units.count + 2)
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .frame(height: 460)

            HStack {
                Button {
                    withAnimation { pageIndex = max(0, pageIndex - 1) }
                } label: {
                    Label(isLower ? "まえのページ" : "前のページ", systemImage: "chevron.left")
                        .font(.caption.bold())
                }
                .disabled(pageIndex == 0)

                Spacer()
                Text("\(pageIndex + 1) / \(totalPages) ページ（横にめくれます）")
                    .font(.caption2.bold())
                    .foregroundStyle(.secondary)
                Spacer()

                Button {
                    withAnimation { pageIndex = min(totalPages - 1, pageIndex + 1) }
                } label: {
                    HStack(spacing: 4) {
                        Text(isLower ? "つぎのページ" : "次のページ")
                        Image(systemName: "chevron.right")
                    }
                    .font(.caption.bold())
                }
                .disabled(pageIndex >= totalPages - 1)
            }
            .padding(.horizontal, 6)
        }
    }

    private func textbookPageFrame<Content: View>(pageNumber: Int, headerTitle: String, @ViewBuilder content: () -> Content) -> some View {
        ZStack(alignment: .leading) {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .fill(paperColor)
                .shadow(color: .black.opacity(0.12), radius: 6, x: 2, y: 3)

            // 本の背表紙（左側の綴じ影）
            LinearGradient(colors: [Color.black.opacity(0.14), Color.clear], startPoint: .leading, endPoint: .trailing)
                .frame(width: 18)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))

            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(headerTitle)
                        .font(.caption.weight(.black))
                        .foregroundStyle(inkAccent)
                    Spacer()
                    Text(publisher)
                        .font(.caption2.bold())
                        .padding(.horizontal, 7)
                        .padding(.vertical, 2)
                        .background(inkAccent.opacity(0.12), in: Capsule())
                        .foregroundStyle(inkAccent)
                }
                Divider().overlay(inkAccent.opacity(0.4))

                content()
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)

                HStack {
                    Spacer()
                    Text("- \(pageNumber) -")
                        .font(.caption2.monospacedDigit())
                        .foregroundStyle(.secondary)
                    Spacer()
                }
            }
            .padding(.leading, 22)
            .padding(.trailing, 16)
            .padding(.vertical, 14)
        }
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(inkAccent.opacity(0.25), lineWidth: 1.5)
        )
        .padding(.horizontal, 4)
    }

    private static func curriculumUnits(grade: GradeLevel, subject: Subject) -> [String] {
        switch (grade, subject) {
        case (.e1, .math):
            return [
                "なかまづくりと かず（1〜10のかぞえかた・かきかた）",
                "いくつと いくつ（5・6・7・8・9・10の ぶんかいと ごうせい）",
                "なんばんめ（まえから・うしろから・みぎ・ひだり）",
                "あわせて いくつ・ふえると いくつ（たしざん）",
                "のこりは いくつ・ちがいは いくつ（ひきざん）",
                "10より おおきい かず（11〜20・20までのたしざんひきざん）",
                "なんじ なんじはん・なんじ なんぷん（とけいの よみかた）",
                "おおきさくらべ（ながさ・かさ・ひろさ）",
                "かたちあそび（しかく・さんかく・まる・サイコロのかたち）",
                "3つの かずの けいさん（たしざんと ひきざんの まざった式）",
                "くりあがりの ある たしざん（8+5、7+6 など 10のまとまり）",
                "くりさがりの ある ひきざん（13-6、15-8 など 10からひく）",
                "おおきい かず（100までの かず・10のたばと バラ・なん十のけいさん）",
                "かたちづくり（いろいた・ぼうを つかった ずけい）"
            ]
        case (.e1, .japanese):
            return [
                "ひらがな 46もじの よみ・かき（ただしい しせい と えんぴつの もちかた）",
                "とくべつな おん（のばすおん・つまるおん「っ」・ねじれるおん「ゃゅょ」・だくおん）",
                "くっつきことば「は・を・へ」の つかいかた",
                "カタカナの よみ・かき（がいらいご・どうぶつの なきごえ）",
                "ことばあそび（はんたいことば・なかまのことば・しりとり）",
                "せつめいぶん（どうぶつの赤ちゃん・じどう車くらべ・うみのかくれんぼ）",
                "ものがたり（おおきなかぶ・くじらぐも・たぬきの糸車・ずうっと、ずっと、大すきだよ）",
                "小学1年生のかん字 80字（一〜十・山・川・木・日・月・火・水・金・土・人・目・耳・口・手・足 など）",
                "ぶんの くみたて（だれが・なにを・どうした）と さくぶん・にっき"
            ]
        case (.e2, .math):
            return [
                "ひょうと グラフ／とけいと 時こく・時間（午前・午後）",
                "たし算と ひき算の ひっ算（2けた・3けた・くり上がり・くり下がり）",
                "長さの たんい（cm・mm・1cm=10mm）と 1000までの数",
                "かさの たんい（L・dL・mL）",
                "かけ算九九（2〜9の段・かけ算のきまり・倍）",
                "10000までの数・100cm=1m・三角形と 四角形（直角・正方形・長方形・箱の形）",
                "分数（1/2・1/3・1/4）"
            ]
        case (.e2, .japanese):
            return [
                "小学2年生のかん字 160字（季節・方角・学校・自然・動きの漢字）",
                "主語と 述語・修飾語／ことばの なかま・にたことば・はんたいことば",
                "説明文（たんぽぽのちえ・どうぶつ園のじゅうい・おにごっこ）",
                "物語（スイミー・お手紙・かさこじぞう・ニャーゴ）",
                "メモをとる・順序をあらわすことば（まず・つぎに・さいごに）"
            ]
        case (.e3, .math), (.e4, .math), (.e5, .math), (.e6, .math):
            return [
                "整数のしくみ・大きな数・がい数（四捨五入）",
                "かけ算・わり算のひっ算（2けた×2けた・あまりのあるわり算）",
                "小数と 分数（通分・約分・分数の四則計算）",
                "図形（二等辺三角形・正三角形・角の大きさ・平行と垂直・円と球）",
                "面積・体積（正方形・長方形・三角形・平行四辺形・台形・円の面積）",
                "単位量あたりの大きさ・速さ・割合と 百分率（％）・比と 比例"
            ]
        case (.j1, .math), (.j2, .math), (.j3, .math):
            return [
                "正の数・負の数（加法・減法・乗法・除法・累乗）",
                "文字式・多項式の計算・因数分解・平方根",
                "一次方程式・連立方程式・二次方程式と 文章題",
                "比例と反比例・一次関数・二次関数 y=ax²",
                "平面図形・平行線と角・三角形の合同・相似・三平方の定理",
                "データの活用・確率・標本調査"
            ]
        default:
            return [
                "\(grade.rawValue) \(subject.rawValue) の基本事項と重要用語",
                "単元別の重要ポイント・公式・ルール",
                "教科書例題の考え方と解き方手順",
                "定期テスト・実力テスト頻出パターンのまとめ"
            ]
        }
    }
}

private func isWritableQuestion(subject: Subject, question: String) -> Bool {
    if subject == .math { return true }
    let writeKeywords = ["漢字", "かん字", "書いて", "書きなさい", "かきなさい", "書こう", "計算", "=", "+", "×", "÷", "＋", "−"]
    return writeKeywords.contains(where: { question.contains($0) })
}

private struct InlineHandwritingAnswerPad: View {
    @EnvironmentObject var store: AppStore
    let title: String
    @Binding var recognizedText: String
    var stepsText: Binding<String>? = nil

    @State private var strokes: [DrawnStroke] = []
    @State private var isRecognizing: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title)
                .font(.caption2.weight(.black))
                .foregroundStyle(Color.redPen)

            HandwritingCanvasView(strokes: $strokes)
                .frame(height: 185)

            Button {
                guard !strokes.isEmpty,
                      let imgData = HandwritingCanvasView.renderToJPEG(strokes: strokes) else {
                    store.showToast("先に手書きで書いてください")
                    return
                }
                isRecognizing = true
                Task {
                    let lines = await store.recognizeTextLines(from: imgData)
                    let joined = lines.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines)
                    if !joined.isEmpty {
                        if let stepsText, lines.count > 1 {
                            stepsText.wrappedValue = joined
                        }
                        if let lastLine = lines.last {
                            let clean = lastLine.components(separatedBy: "=").last?
                                .trimmingCharacters(in: .whitespacesAndNewlines) ?? lastLine
                            recognizedText = clean.isEmpty ? joined : clean
                        } else {
                            recognizedText = joined
                        }
                        store.showToast("手書きを読み取りました：\(recognizedText)")
                    } else {
                        store.showToast("文字を読み取れませんでした。大きくはっきり書いてみてください")
                    }
                    isRecognizing = false
                }
            } label: {
                HStack(spacing: 6) {
                    if isRecognizing {
                        ProgressView().scaleEffect(0.8)
                    } else {
                        Image(systemName: "text.viewfinder")
                    }
                    Text(isRecognizing ? "手書きを解読中..." : "書いた文字を認識して入力")
                }
                .font(.caption.bold())
                .frame(maxWidth: .infinity)
                .padding(.vertical, 7)
                .background(Color.redPen.opacity(0.12), in: RoundedRectangle(cornerRadius: 8))
                .foregroundStyle(Color.redPen)
            }
            .disabled(isRecognizing)
        }
        .padding(8)
        .background(Color(red: 0.99, green: 0.98, blue: 0.96), in: RoundedRectangle(cornerRadius: 10))
    }
}
