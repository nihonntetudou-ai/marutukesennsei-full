import SwiftUI

@main
struct MarutsukeSenseiApp: App {
    @StateObject private var store = AppStore()
    @State private var selectedTab: Int = 0

    var body: some Scene {
        WindowGroup {
            ZStack(alignment: .top) {
                TabView(selection: $selectedTab) {
                    Tab("プリント", systemImage: "doc.text.fill", value: 0) {
                        PrintsTabView(selectedTab: $selectedTab)
                    }

                    Tab("本棚", systemImage: "books.vertical.fill", value: 5) {
                        BookshelfTabView()
                    }

                    Tab("まちがい集", systemImage: "arrow.counterclockwise.circle.fill", value: 1) {
                        WrongBookTabView()
                    }
                    .badge(store.wrongBank.filter { !$0.resolved }.count)

                    Tab("月間成績表", systemImage: "chart.bar.xaxis", value: 2) {
                        MonthlyReportTabView(selectedTab: $selectedTab)
                    }

                    Tab("勉強法・ノート", systemImage: "book.pages.fill", value: 3) {
                        AdviceAndNotesTabView()
                    }

                    Tab("設定・プラン", systemImage: "gearshape.fill", value: 4) {
                        SettingsAndPlanTabView()
                    }
                }
                .tint(Color.redPen)
                .environmentObject(store)

                if let toast = store.toastMessage {
                    Text(toast)
                        .font(.subheadline.bold())
                        .padding(.horizontal, 18)
                        .padding(.vertical, 10)
                        .officialGlassCard(cornerRadius: 22)
                        .shadow(color: .black.opacity(0.12), radius: 8, y: 3)
                        .padding(.top, 8)
                        .transition(.move(edge: .top).combined(with: .opacity))
                        .zIndex(100)
                }
            }
            .preferredColorScheme(.light)
            .animation(.spring(response: 0.35, dampingFraction: 0.8), value: store.toastMessage)
        }
    }
}
