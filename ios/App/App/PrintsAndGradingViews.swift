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
                    Text("秋田県高校入試・模試対策")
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

            // AIゲージ（%）表示バー（7日ごとに100%回復・0%になってもオフライン採点で継続）
            let pct = store.aiGaugeRemainingPercent
            Button {
                showPlanSheet = true
            } label: {
                VStack(spacing: 5) {
                    HStack(spacing: 6) {
                        Label("AIゲージ \(pct)%", systemImage: "bolt.fill")
                            .font(.caption2.bold())
                            .foregroundStyle(pct == 0 ? Color.secondary : (pct < 30 ? Color.orange : Color.blue))
                        Text(store.aiGaugeTierLabel)
                            .font(.caption2.bold())
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(Color.blue.opacity(0.1), in: Capsule())
                            .foregroundStyle(.blue)
                        Spacer()
                        Text(pct == 0 ? "0%消費モードで継続中" : "あと\(store.aiGaugeDaysUntilReset)日で100%回復")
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
                    VStack(alignment: .leading, spacing: 4) {
                        Text(pr.title)
                            .font(.subheadline.bold())
                            .foregroundStyle(.black)
                        Text("\(store.settings.schoolName.isEmpty ? "秋田県入試対策プリント" : store.settings.schoolName) \(store.settings.className)  氏名：\(store.settings.studentName)")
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
                    Text("画像から直接読み取って採点した問題")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)
                    ForEach(Array(externalResults.enumerated()), id: \.element.id) { idx, r in
                        HStack(alignment: .top, spacing: 10) {
                            RedPenMarkView(mark: r.mark, size: 30)
                            VStack(alignment: .leading, spacing: 3) {
                                Text("画像問\(idx + 1)：\(r.detectedQuestion ?? "画像内の問題")")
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
            }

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
        let circles = results.filter { $0.mark == .circle }.count
        let triangles = results.filter { $0.mark == .triangle }.count
        let maxScore = pr.problems.count * 10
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
    @State private var pickerItem: PhotosPickerItem?
    @State private var selectedImageData: Data?
    @State private var showCamera: Bool = false
    @State private var strokes: [DrawnStroke] = []
    @State private var messyDecipherMode: Bool = true
    @State private var isGrading: Bool = false
    @State private var showPlanSheet: Bool = false

    private var latestPrint: DailyPrint {
        store.weeklyPrints.first(where: { $0.id == printItem.id }) ?? printItem
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(latestPrint.title)
                            .font(.headline.bold())
                        Text("汚い文字・急いで書いたクセ字・斜めの写真でも、文脈から爆速で解読して赤ペン添削します。")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }

                    // 採点対象の問題リストをその場で確認できるように表示
                    DisclosureGroup("採点する問題を確認する（全 \(latestPrint.problems.count) 問）") {
                        VStack(alignment: .leading, spacing: 8) {
                            ForEach(Array(latestPrint.problems.prefix(15).enumerated()), id: \.element.id) { idx, prob in
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("問\(idx + 1) [\(prob.subject.rawValue)] \(prob.unit)")
                                        .font(.caption.bold())
                                        .foregroundStyle(Color.redPen)
                                    Text(prob.question)
                                        .font(.caption)
                                        .foregroundStyle(.primary)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(8)
                                .background(Color.white.opacity(0.65), in: RoundedRectangle(cornerRadius: 8))
                            }
                        }
                        .padding(.top, 6)
                    }
                    .font(.subheadline.bold())
                    .padding(12)
                    .officialGlassCard(cornerRadius: 14)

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
                                Text("Gemini AI高精度解読＆回数無制限はプレミアム（7日パス ¥250〜）で解放")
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
                            let imgData: Data? = {
                                if mode == .canvas {
                                    return HandwritingCanvasView.renderToJPEG(strokes: strokes)
                                }
                                return selectedImageData ?? latestPrint.imageJPEGData
                            }()
                            await store.gradePrint(
                                printId: printItem.id,
                                imageData: imgData,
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
            .navigationTitle("赤ペンAI採点")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("閉じる") { dismiss() }
                }
            }
            .sheet(isPresented: $showCamera) {
                CameraImagePicker { data in
                    selectedImageData = data
                }
            }
            .sheet(isPresented: $showPlanSheet) {
                ApplePayPlanSheet()
                    .environmentObject(store)
            }
            .onChange(of: pickerItem) { _, newVal in
                guard let newVal else { return }
                Task {
                    if let data = try? await newVal.loadTransferable(type: Data.self) {
                        selectedImageData = data
                    }
                }
            }
        }
    }

    private var photoInputSection: some View {
        VStack(spacing: 12) {
            HStack(spacing: 10) {
                PhotosPicker(selection: $pickerItem, matching: .images) {
                    Label("写真を選ぶ", systemImage: "photo.on.rectangle")
                        .font(.subheadline.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .officialGlassCard(cornerRadius: 14)
                }

                if UIImagePickerController.isSourceTypeAvailable(.camera) {
                    Button {
                        showCamera = true
                    } label: {
                        Label("カメラで撮影", systemImage: "camera.fill")
                            .font(.subheadline.bold())
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .officialGlassCard(cornerRadius: 14)
                    }
                }
            }

            if let data = selectedImageData ?? latestPrint.imageJPEGData,
               let uiImg = UIImage(data: data)
            {
                GeometryReader { geo in
                    ZStack(alignment: .topLeading) {
                        Image(uiImage: uiImg)
                            .resizable()
                            .scaledToFit()
                            .frame(width: geo.size.width, height: 230)
                            .clipShape(RoundedRectangle(cornerRadius: 14))

                        ForEach(latestPrint.redPenAnnotations ?? []) { pin in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(pin.label)
                                    .font(.caption2.weight(.black))
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(Color.redPen, in: Capsule())
                                    .foregroundStyle(.white)
                                Text(pin.comment)
                                    .font(.system(size: 10, weight: .bold))
                                    .padding(4)
                                    .background(.white.opacity(0.92), in: RoundedRectangle(cornerRadius: 6))
                                    .foregroundStyle(Color.redPen)
                            }
                            .position(
                                x: max(60, min(geo.size.width - 60, geo.size.width * pin.xRatio)),
                                y: max(30, min(200, 230 * pin.yRatio))
                            )
                        }
                    }
                }
                .frame(height: 230)
            } else {
                VStack(spacing: 6) {
                    Image(systemName: "doc.viewfinder")
                        .font(.largeTitle)
                        .foregroundStyle(Color.redPen)
                    Text("プリントの写真を選ぶか、そのまま採点ボタンを押して試せます")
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

            ForEach(Array(results.prefix(15).enumerated()), id: \.element.id) { idx, r in
                let matchedProb = latestPrint.problems.first(where: { $0.id == r.problemId })
                HStack(alignment: .top, spacing: 10) {
                    RedPenMarkView(mark: r.mark, size: 30)
                    VStack(alignment: .leading, spacing: 3) {
                        if let prob = matchedProb {
                            Text("問\(idx + 1) [\(prob.subject.rawValue)] \(prob.unit)")
                                .font(.caption.bold())
                                .foregroundStyle(.secondary)
                            Text(prob.question)
                                .font(.caption)
                                .lineLimit(2)
                        } else if let dq = r.detectedQuestion, !dq.isEmpty {
                            Text("問\(idx + 1)（画像から読み取った問題）")
                                .font(.caption.bold())
                                .foregroundStyle(Color.redPen)
                            Text(dq)
                                .font(.caption)
                                .lineLimit(3)
                        } else {
                            Text("問\(idx + 1)")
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
                    }
                }
                .padding(10)
                .officialGlassCard(cornerRadius: 12)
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
