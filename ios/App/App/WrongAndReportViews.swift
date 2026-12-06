import Charts
import SwiftUI
import UIKit

// MARK: - まちがい集（忘却曲線リベンジ & A4復習プリント）
struct WrongBookTabView: View {
    @EnvironmentObject var store: AppStore

    enum FilterMode: String, CaseIterable, Identifiable {
        case unresolved = "未クリア"
        case revenge = "3日・7日リベンジ"
        case all = "すべて"
        var id: String { rawValue }
    }

    @State private var filter: FilterMode = .unresolved
    @State private var chatTarget: ProblemItem?
    @State private var chatTip: String?
    @State private var similarTarget: ProblemItem?
    @State private var showPlanSheet: Bool = false

    private var filteredItems: [WrongProblemRecord] {
        switch filter {
        case .unresolved:
            return store.wrongBank.filter { !$0.resolved }
        case .revenge:
            return store.wrongBank.filter { $0.isDueForRevenge }
        case .all:
            return store.wrongBank
        }
    }

    private var dueCount: Int {
        store.wrongBank.filter { $0.isDueForRevenge }.count
    }

    var body: some View {
        NavigationStack {
            ZStack {
                NotebookBackdropView()

                ScrollView {
                    VStack(spacing: 14) {
                        if dueCount > 0 {
                            HStack(spacing: 10) {
                                Image(systemName: "bell.badge.fill")
                                    .font(.title3)
                                    .foregroundStyle(Color.redPen)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("エビングハウス忘却曲線リベンジ通知")
                                        .font(.subheadline.bold())
                                    Text("3日後・7日後の復習タイミングを迎えた問題が \(dueCount) 問あります！")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                            }
                            .padding(14)
                            .officialGlassCard(cornerRadius: 16)
                        }

                        Picker("フィルター", selection: $filter) {
                            ForEach(FilterMode.allCases) { f in
                                Text(f.rawValue).tag(f)
                            }
                        }
                        .pickerStyle(.segmented)

                        if !filteredItems.isEmpty {
                            Button {
                                PrintPDFService.printWrongReview(filteredItems, settings: store.settings)
                            } label: {
                                Label("表示中の \(filteredItems.count) 問をA4復習プリントで印刷", systemImage: "printer.fill")
                                    .font(.subheadline.bold())
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 12)
                                    .background(Color.redPen, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                                    .foregroundStyle(.white)
                            }
                        }

                        if filteredItems.isEmpty {
                            VStack(spacing: 10) {
                                Image(systemName: "checkmark.seal.fill")
                                    .font(.system(size: 42))
                                    .foregroundStyle(Color.hanamaruGold)
                                Text("該当するまちがい問題はありません！")
                                    .font(.headline.bold())
                                Text("プリントを赤ペン採点すると、△・×だった問題が自動でここにストックされ、3日後・7日後に再出題されます。")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                    .multilineTextAlignment(.center)
                            }
                            .padding(28)
                            .frame(maxWidth: .infinity)
                            .officialGlassCard(cornerRadius: 18)
                        } else {
                            LazyVStack(spacing: 12) {
                                ForEach(filteredItems) { item in
                                    wrongCard(item)
                                }
                            }
                        }
                    }
                    .padding(14)
                }
            }
            .navigationTitle("まちがい集")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(item: $chatTarget) { prob in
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
        }
    }

    private func wrongCard(_ item: WrongProblemRecord) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                RedPenMarkView(mark: item.mark, size: 28)
                Text(item.problem.subject.rawValue)
                    .font(.caption2.bold())
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(Color.blue.opacity(0.12), in: Capsule())
                    .foregroundStyle(.blue)
                Text(item.mistakeTag.rawValue)
                    .font(.caption2.bold())
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(Color.redPen.opacity(0.12), in: Capsule())
                    .foregroundStyle(Color.redPen)
                Spacer()
                Text(item.forgettingBadgeText)
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(item.isDueForRevenge ? Color.redPen : .secondary)
            }

            Text(item.problem.unit)
                .font(.subheadline.bold())

            Text(item.problem.question)
                .font(.body)

            Text("赤ペンメモ：\(item.redPenTip)")
                .font(.caption.bold())
                .foregroundStyle(Color.redPen)

            DisclosureGroup("正解と解説を確認する") {
                VStack(alignment: .leading, spacing: 4) {
                    Text("【正解】\(item.problem.answer)")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)
                    Text(item.problem.explanation)
                        .font(.caption)
                }
                .padding(.top, 4)
            }
            .font(.caption.bold())

            HStack(spacing: 8) {
                Button {
                    if store.currentUser.hasActivePro {
                        similarTarget = item.problem
                    } else {
                        showPlanSheet = true
                    }
                } label: {
                    Label(
                        store.currentUser.hasActivePro ? "類題練習" : "類題(Pro)",
                        systemImage: store.currentUser.hasActivePro ? "sparkles" : "lock.fill"
                    )
                        .font(.caption.bold())
                        .padding(.horizontal, 10)
                        .padding(.vertical, 7)
                        .background(Color.purple.opacity(0.14), in: Capsule())
                        .foregroundStyle(.purple)
                }

                Button {
                    if store.currentUser.hasActivePro {
                        chatTip = item.redPenTip
                        chatTarget = item.problem
                    } else {
                        showPlanSheet = true
                    }
                } label: {
                    Label(
                        store.currentUser.hasActivePro ? "先生に質問" : "質問(Pro)",
                        systemImage: store.currentUser.hasActivePro ? "bubble.left.fill" : "lock.fill"
                    )
                        .font(.caption.bold())
                        .padding(.horizontal, 10)
                        .padding(.vertical, 7)
                        .background(Color.orange.opacity(0.15), in: Capsule())
                        .foregroundStyle(.orange)
                }

                Spacer()

                Button {
                    store.toggleWrongResolved(item.id)
                } label: {
                    Label(item.resolved ? "クリア済み" : "クリアにする", systemImage: item.resolved ? "checkmark.circle.fill" : "circle")
                        .font(.caption.bold())
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .background(item.resolved ? Color.green.opacity(0.18) : Color.redPen, in: Capsule())
                        .foregroundStyle(item.resolved ? .green : .white)
                }
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }
}

// MARK: - 月間成績表（Swift Charts グラフ・予想点シミュレーター・画像共有）
struct MonthlyReportTabView: View {
    @EnvironmentObject var store: AppStore
    @Binding var selectedTab: Int
    @State private var useSampleWhenEmpty: Bool = true
    @State private var renderedShareImage: Image?
    @State private var showPlanSheet: Bool = false

    struct SubjectScorePoint: Identifiable {
        let id = UUID()
        let subject: String
        let accuracy: Int
    }

    struct WeekTrendPoint: Identifiable {
        let id = UUID()
        let label: String
        let accuracy: Int
    }

    struct MistakeCountPoint: Identifiable {
        let id = UUID()
        let tag: String
        let count: Int
    }

    private var gradedPrints: [DailyPrint] {
        store.weeklyPrints.filter { $0.status == "採点済み" && !($0.gradingResults ?? []).isEmpty }
    }

    private var showingSample: Bool {
        gradedPrints.isEmpty && useSampleWhenEmpty
    }

    private var summaryMetrics: (days: Int, totalQ: Int, accuracy: Int, hanamaru: Int) {
        if showingSample {
            return (days: 14, totalQ: 85, accuracy: 82, hanamaru: 10)
        }
        let days = gradedPrints.count
        let allRes = gradedPrints.flatMap { $0.gradingResults ?? [] }
        let circles = allRes.filter { $0.mark == .circle }.count
        let acc = allRes.isEmpty ? 0 : Int(round(Double(circles) / Double(allRes.count) * 100))
        let hana = gradedPrints.filter { $0.hanamaruEarned == true }.count
        return (days, allRes.count, acc, hana)
    }

    private var subjectData: [SubjectScorePoint] {
        if showingSample {
            return [
                SubjectScorePoint(subject: "国語", accuracy: 86),
                SubjectScorePoint(subject: "算数・数学", accuracy: 78),
                SubjectScorePoint(subject: "英語", accuracy: 84),
                SubjectScorePoint(subject: "理科", accuracy: 80),
                SubjectScorePoint(subject: "社会", accuracy: 82)
            ]
        }
        return Subject.allCases.map { subj in
            var total = 0
            var ok = 0
            for pr in gradedPrints {
                for prob in pr.problems where prob.subject == subj {
                    if let g = pr.gradingResults?.first(where: { $0.problemId == prob.id }) {
                        total += 1
                        if g.mark == .circle { ok += 1 }
                    }
                }
            }
            let pct = total == 0 ? 0 : Int(round(Double(ok) / Double(total) * 100))
            return SubjectScorePoint(subject: subj.rawValue, accuracy: pct)
        }
    }

    private var weeklyTrendData: [WeekTrendPoint] {
        if showingSample {
            return [
                WeekTrendPoint(label: "第1週", accuracy: 71),
                WeekTrendPoint(label: "第2週", accuracy: 76),
                WeekTrendPoint(label: "第3週", accuracy: 80),
                WeekTrendPoint(label: "今週", accuracy: 85)
            ]
        }
        return gradedPrints.enumerated().map { idx, pr in
            let res = pr.gradingResults ?? []
            let ok = res.filter { $0.mark == .circle }.count
            let pct = res.isEmpty ? 0 : Int(round(Double(ok) / Double(res.count) * 100))
            return WeekTrendPoint(label: "Day\(pr.dayIndex)", accuracy: pct)
        }
    }

    private var mistakeData: [MistakeCountPoint] {
        if showingSample {
            return [
                MistakeCountPoint(tag: MistakeTag.calculation.rawValue, count: 5),
                MistakeCountPoint(tag: MistakeTag.careless.rawValue, count: 6),
                MistakeCountPoint(tag: MistakeTag.misreading.rawValue, count: 2),
                MistakeCountPoint(tag: MistakeTag.knowledge.rawValue, count: 3)
            ]
        }
        return MistakeTag.allCases.compactMap { tag in
            let cnt = store.wrongBank.filter { $0.mistakeTag == tag }.count
            return cnt > 0 ? MistakeCountPoint(tag: tag.rawValue, count: cnt) : nil
        }
    }

    private var simulatorScores: (current500: Int, potential500: Int) {
        let base = summaryMetrics.accuracy * 5
        let carelessRatio: Int = {
            let totalM = max(1, mistakeData.reduce(0) { $0 + $1.count })
            let carelessM = mistakeData.filter { $0.tag == MistakeTag.calculation.rawValue || $0.tag == MistakeTag.careless.rawValue }
                .reduce(0) { $0 + $1.count }
            return Int(round(Double(carelessM) / Double(totalM) * 45))
        }()
        return (min(500, base), min(500, base + max(20, carelessRatio)))
    }

    private var worstUnits: [String] {
        if showingSample {
            return ["一次方程式（移項の符号）", "電流とオームの法則（単位）", "資料読み取り記述（理由表現）"]
        }
        var counts: [String: Int] = [:]
        for w in store.wrongBank where !w.resolved {
            counts[w.problem.unit, default: 0] += 1
        }
        let sorted = counts.sorted { $0.value > $1.value }.prefix(3).map { $0.key }
        return sorted.isEmpty ? ["弱点単元なし（順調です！）"] : sorted
    }

    var body: some View {
        NavigationStack {
            ZStack {
                NotebookBackdropView()

                ScrollView {
                    VStack(spacing: 14) {
                        if gradedPrints.isEmpty {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("サンプル成績プレビュー中")
                                        .font(.caption.bold())
                                        .foregroundStyle(Color.redPen)
                                    Text("プリントを1枚採点すると実データに自動で切り替わります")
                                        .font(.caption2)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                                Toggle("", isOn: $useSampleWhenEmpty)
                                    .labelsHidden()
                                    .tint(Color.redPen)
                            }
                            .padding(12)
                            .officialGlassCard(cornerRadius: 14)
                        }

                        summaryGrid

                        if store.currentUser.hasActivePro {
                            simulatorCard
                            subjectChartCard
                            trendAndMistakeCard
                            weakTopicsCard
                            teacherCommentCard

                            if let shareImg = renderedShareImage {
                                ShareLink(
                                    item: shareImg,
                                    preview: SharePreview("\(store.settings.studentName)さんの月間成績表", image: shareImg)
                                ) {
                                    Label("保護者・LINEへ成績カードを画像で共有", systemImage: "square.and.arrow.up")
                                        .font(.subheadline.bold())
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 13)
                                        .background(Color.redPen, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                                        .foregroundStyle(.white)
                                }
                            }
                        } else {
                            VStack(spacing: 12) {
                                Image(systemName: "crown.fill")
                                    .font(.largeTitle)
                                    .foregroundStyle(Color.hanamaruGold)
                                Text("詳細グラフ・500点予想シミュレーター・成績カード共有はプレミアム限定")
                                    .font(.subheadline.bold())
                                    .multilineTextAlignment(.center)
                                Text("無料プランでは上の基本サマリー（日数・解答数・正答率・花まる数）を確認できます。5教科分析や失点原因グラフ、画像共有は7日短期パス（¥250）または月額・年額プランで解放されます。")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                    .multilineTextAlignment(.center)
                                Button {
                                    showPlanSheet = true
                                } label: {
                                    Text("7日パス ¥250〜 で詳細分析を解放")
                                        .font(.subheadline.bold())
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 12)
                                        .background(Color.redPen, in: RoundedRectangle(cornerRadius: 14))
                                        .foregroundStyle(.white)
                                }
                            }
                            .padding(18)
                            .officialGlassCard(cornerRadius: 18)
                        }
                    }
                    .padding(14)
                }
            }
            .navigationTitle("月間成績表")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear { refreshShareCard() }
            .onChange(of: store.weeklyPrints) { _, _ in refreshShareCard() }
            .onChange(of: useSampleWhenEmpty) { _, _ in refreshShareCard() }
            .sheet(isPresented: $showPlanSheet) {
                ApplePayPlanSheet()
                    .environmentObject(store)
            }
        }
    }

    private var summaryGrid: some View {
        let m = summaryMetrics
        return LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
            metricTile(title: "学習日数", value: "\(m.days)日", icon: "calendar", tint: .blue)
            metricTile(title: "総解答数", value: "\(m.totalQ)問", icon: "pencil.and.list.clipboard", tint: .indigo)
            metricTile(title: "正答率", value: "\(m.accuracy)%", icon: "chart.line.uptrend.xyaxis", tint: Color.redPen)
            metricTile(title: "花まる獲得", value: "\(m.hanamaru)回", icon: "rosette", tint: Color.hanamaruGold)
        }
    }

    private func metricTile(title: String, value: String, icon: String, tint: Color) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Label(title, systemImage: icon)
                .font(.caption.bold())
                .foregroundStyle(tint)
            Text(value)
                .font(.title2.weight(.black))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var simulatorCard: some View {
        let sim = simulatorScores
        return VStack(alignment: .leading, spacing: 8) {
            Label("\(store.settings.targetExam.mockTitle)・5教科500点満点シミュレーター", systemImage: "sparkles.rectangle.stack.fill")
                .font(.subheadline.bold())
                .foregroundStyle(Color.redPen)

            HStack(spacing: 14) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("現在の推定得点")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Text("\(sim.current500) 点")
                        .font(.title3.weight(.black))
                }

                Image(systemName: "arrow.right.circle.fill")
                    .foregroundStyle(Color.hanamaruGold)

                VStack(alignment: .leading, spacing: 2) {
                    Text("計算・ケアレスミスゼロ達成時")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Text("\(sim.potential500) 点（+\(sim.potential500 - sim.current500)点伸びしろ！）")
                        .font(.title3.weight(.black))
                        .foregroundStyle(Color.redPen)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var subjectChartCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("5教科別 正答率バランス")
                .font(.subheadline.bold())

            Chart(subjectData) { pt in
                BarMark(
                    x: .value("教科", pt.subject),
                    y: .value("正答率", pt.accuracy)
                )
                .foregroundStyle(Color.redPen.gradient)
                .cornerRadius(6)
                .annotation(position: .top) {
                    Text("\(pt.accuracy)%")
                        .font(.caption2.bold())
                }
            }
            .chartYScale(domain: 0...100)
            .frame(height: 180)
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var trendAndMistakeCard: some View {
        VStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 10) {
                Text("学習推移グラフ")
                    .font(.subheadline.bold())

                Chart(weeklyTrendData) { pt in
                    AreaMark(
                        x: .value("期間", pt.label),
                        y: .value("正答率", pt.accuracy)
                    )
                    .foregroundStyle(Color.redPen.opacity(0.16))

                    LineMark(
                        x: .value("期間", pt.label),
                        y: .value("正答率", pt.accuracy)
                    )
                    .foregroundStyle(Color.redPen)
                    .symbol(Circle())
                }
                .chartYScale(domain: 0...100)
                .frame(height: 150)
            }
            .padding(14)
            .officialGlassCard(cornerRadius: 16)

            if !mistakeData.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    Text("失点原因の内訳（赤ペン分析）")
                        .font(.subheadline.bold())

                    Chart(mistakeData) { item in
                        SectorMark(
                            angle: .value("件数", item.count),
                            innerRadius: .ratio(0.55),
                            angularInset: 2
                        )
                        .foregroundStyle(by: .value("原因", item.tag))
                    }
                    .frame(height: 170)
                }
                .padding(14)
                .officialGlassCard(cornerRadius: 16)
            }
        }
    }

    private var weakTopicsCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("重点復習単元 ワースト3")
                    .font(.subheadline.bold())
                Spacer()
                Button("まちがい集へ") {
                    selectedTab = 1
                }
                .font(.caption.bold())
                .foregroundStyle(Color.redPen)
            }

            ForEach(Array(worstUnits.enumerated()), id: \.offset) { idx, unit in
                HStack(spacing: 8) {
                    Text("\(idx + 1)")
                        .font(.caption.weight(.black))
                        .frame(width: 22, height: 22)
                        .background(Color.redPen, in: Circle())
                        .foregroundStyle(.white)
                    Text(unit)
                        .font(.subheadline)
                    Spacer()
                }
            }
        }
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    private var teacherCommentCard: some View {
        let m = summaryMetrics
        let msg = store.personaText(
            gentle: "\(store.settings.studentName)さん、今月もコツコツ頑張りましたね！正答率\(m.accuracy)%はとても立派です。ケアレスミスを直せばさらに大きく伸びますよ！",
            cool: "正答率\(m.accuracy)%、総解答\(m.totalQ)問。失点の大半は手順確認で防げるミスだ。ワースト単元を3日後・7日後に確実に潰そう。",
            passionate: "\(store.settings.studentName)さん、素晴らしい努力だ！！花まる\(m.hanamaru)回獲得！あと一歩の見直しで目標点は必ず突破できるぞ！！"
        )
        return VStack(alignment: .leading, spacing: 6) {
            Label("\(store.settings.teacherPersona.label)からの総評", systemImage: "person.wave.2.fill")
                .font(.caption.bold())
                .foregroundStyle(Color.redPen)
            Text(msg)
                .font(.subheadline)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .officialGlassCard(cornerRadius: 16)
    }

    @MainActor
    private func refreshShareCard() {
        let m = summaryMetrics
        let sim = simulatorScores
        let subjs = subjectData
        let mistakes = mistakeData
        let totalMistakes = max(1, mistakes.reduce(0) { $0 + $1.count })
        let weaks = worstUnits

        let card = VStack(alignment: .leading, spacing: 14) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("丸つけ先生 月間成績レポート")
                        .font(.headline.weight(.black))
                        .foregroundStyle(Color.redPen)
                    Text("\(store.settings.studentName) さん（\(store.settings.grade.rawValue)・\(store.settings.difficulty.rawValue)）")
                        .font(.subheadline.bold())
                        .foregroundStyle(.black)
                }
                Spacer()
                Text("花まる \(m.hanamaru)回")
                    .font(.caption.weight(.black))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Color.hanamaruGold.opacity(0.22), in: Capsule())
                    .foregroundStyle(Color.redPen)
            }

            HStack(spacing: 10) {
                shareStatBox(title: "学習日数", value: "\(m.days)日")
                shareStatBox(title: "総解答数", value: "\(m.totalQ)問")
                shareStatBox(title: "正答率", value: "\(m.accuracy)%")
            }

            // 5教科別正答率 棒グラフ
            VStack(alignment: .leading, spacing: 6) {
                Text("5教科バランス グラフ")
                    .font(.caption.bold())
                    .foregroundStyle(.black)
                ForEach(subjs) { pt in
                    HStack(spacing: 8) {
                        Text(pt.subject)
                            .font(.caption2.bold())
                            .frame(width: 66, alignment: .leading)
                            .foregroundStyle(.black)
                        ZStack(alignment: .leading) {
                            RoundedRectangle(cornerRadius: 4)
                                .fill(Color.gray.opacity(0.16))
                                .frame(width: 190, height: 12)
                            RoundedRectangle(cornerRadius: 4)
                                .fill(Color.redPen)
                                .frame(width: max(6, 190 * CGFloat(pt.accuracy) / 100.0), height: 12)
                        }
                        Text("\(pt.accuracy)%")
                            .font(.caption2.bold())
                            .frame(width: 36, alignment: .trailing)
                            .foregroundStyle(Color.redPen)
                    }
                }
            }
            .padding(10)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 12))

            // 500点予想シミュレーターバー
            VStack(alignment: .leading, spacing: 6) {
                Text("\(store.settings.targetExam.mockTitle) 5教科予想点（500点満点）")
                    .font(.caption.bold())
                    .foregroundStyle(.black)
                HStack {
                    Text("現在 \(sim.current500)点")
                        .font(.caption.bold())
                    Spacer()
                    Text("ケアレスゼロ時 \(sim.potential500)点（+\(sim.potential500 - sim.current500)点）")
                        .font(.caption.weight(.black))
                        .foregroundStyle(Color.redPen)
                }
                ZStack(alignment: .leading) {
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color.gray.opacity(0.16))
                        .frame(width: 300, height: 14)
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color.hanamaruGold.opacity(0.6))
                        .frame(width: 300 * CGFloat(sim.potential500) / 500.0, height: 14)
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color.redPen)
                        .frame(width: 300 * CGFloat(sim.current500) / 500.0, height: 14)
                }
            }
            .padding(10)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 12))

            // 失点原因内訳グラフ
            if !mistakes.isEmpty {
                VStack(alignment: .leading, spacing: 5) {
                    Text("失点原因の内訳（赤ペン分析）")
                        .font(.caption.bold())
                        .foregroundStyle(.black)
                    ForEach(mistakes) { item in
                        let pct = Int(round(Double(item.count) / Double(totalMistakes) * 100))
                        HStack(spacing: 6) {
                            Text(item.tag)
                                .font(.caption2)
                                .frame(width: 110, alignment: .leading)
                                .foregroundStyle(.black)
                            RoundedRectangle(cornerRadius: 3)
                                .fill(Color.orange)
                                .frame(width: max(8, 140 * CGFloat(pct) / 100.0), height: 9)
                            Spacer()
                            Text("\(pct)%")
                                .font(.caption2.bold())
                                .foregroundStyle(.secondary)
                        }
                    }
                }
                .padding(10)
                .background(Color.white, in: RoundedRectangle(cornerRadius: 12))
            }

            VStack(alignment: .leading, spacing: 3) {
                Text("重点復習単元：\(weaks.joined(separator: " ／ "))")
                    .font(.caption2.bold())
                    .foregroundStyle(.black)
            }
        }
        .padding(18)
        .frame(width: 360, alignment: .leading)
        .background(Color.paperBg)

        let renderer = ImageRenderer(content: card)
        renderer.scale = 2.0
        if let uiImg = renderer.uiImage {
            renderedShareImage = Image(uiImage: uiImg)
        }
    }

    private func shareStatBox(title: String, value: String) -> some View {
        VStack(spacing: 2) {
            Text(title)
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(.gray)
            Text(value)
                .font(.subheadline.weight(.black))
                .foregroundStyle(.black)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 8)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 10))
    }
}
