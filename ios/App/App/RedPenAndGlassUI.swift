import SwiftUI
import UIKit

extension Color {
    static let redPen = Color(red: 230 / 255, green: 57 / 255, blue: 70 / 255) // #E63946
    static let hanamaruGold = Color(red: 245 / 255, green: 158 / 255, blue: 11 / 255)
    static let paperBg = Color(red: 250 / 255, green: 249 / 255, blue: 246 / 255)
    static let notebookWarmBg = Color(red: 250 / 255, green: 248 / 255, blue: 244 / 255)
}

// 清潔感と落ち着きのある方眼ノート調ライト背景（全タブ統一）
struct NotebookBackdropView: View {
    var body: some View {
        ZStack {
            Color.notebookWarmBg
            Canvas { ctx, size in
                let step: CGFloat = 24
                var grid = Path()
                var x: CGFloat = 0
                while x < size.width {
                    grid.move(to: CGPoint(x: x, y: 0))
                    grid.addLine(to: CGPoint(x: x, y: size.height))
                    x += step
                }
                var y: CGFloat = 0
                while y < size.height {
                    grid.move(to: CGPoint(x: 0, y: y))
                    grid.addLine(to: CGPoint(x: size.width, y: y))
                    y += step
                }
                ctx.stroke(grid, with: .color(Color.gray.opacity(0.08)), lineWidth: 0.7)
            }
            LinearGradient(
                colors: [
                    Color.redPen.opacity(0.045),
                    Color.clear,
                    Color.blue.opacity(0.03)
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        }
        .ignoresSafeArea()
    }
}

// Apple公式のシステムマテリアル（iOS 26+ .glassEffect）を適用するモディファイア
struct OfficialGlassCardModifier: ViewModifier {
    var cornerRadius: CGFloat = 20

    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content
                .glassEffect(.regular, in: .rect(cornerRadius: cornerRadius))
        } else {
            content
                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
        }
    }
}

extension View {
    func officialGlassCard(cornerRadius: CGFloat = 20) -> some View {
        modifier(OfficialGlassCardModifier(cornerRadius: cornerRadius))
    }
}

// MARK: - 赤ペン描画アニメーション（◯ / △ / × / 花まる）

struct RedPenCircleShape: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        let w = rect.width
        let h = rect.height
        p.move(to: CGPoint(x: w * 0.54, y: h * 0.14))
        p.addCurve(
            to: CGPoint(x: w * 0.86, y: h * 0.55),
            control1: CGPoint(x: w * 0.80, y: h * 0.12),
            control2: CGPoint(x: w * 0.90, y: h * 0.34)
        )
        p.addCurve(
            to: CGPoint(x: w * 0.42, y: h * 0.86),
            control1: CGPoint(x: w * 0.82, y: h * 0.78),
            control2: CGPoint(x: w * 0.62, y: h * 0.90)
        )
        p.addCurve(
            to: CGPoint(x: w * 0.16, y: h * 0.38),
            control1: CGPoint(x: w * 0.20, y: h * 0.82),
            control2: CGPoint(x: w * 0.11, y: h * 0.58)
        )
        p.addCurve(
            to: CGPoint(x: w * 0.58, y: h * 0.18),
            control1: CGPoint(x: w * 0.21, y: h * 0.19),
            control2: CGPoint(x: w * 0.40, y: h * 0.14)
        )
        return p
    }
}

struct RedPenTriangleShape: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.midX, y: rect.minY + rect.height * 0.15))
        p.addLine(to: CGPoint(x: rect.maxX - rect.width * 0.14, y: rect.maxY - rect.height * 0.16))
        p.addLine(to: CGPoint(x: rect.minX + rect.width * 0.14, y: rect.maxY - rect.height * 0.16))
        p.closeSubpath()
        return p
    }
}

struct RedPenMarkView: View {
    let mark: MarkStatus
    var size: CGFloat = 38
    @State private var progress: CGFloat = 0

    var body: some View {
        ZStack {
            switch mark {
            case .circle:
                RedPenCircleShape()
                    .trim(from: 0, to: progress)
                    .stroke(Color.redPen, style: StrokeStyle(lineWidth: 3.6, lineCap: .round))
            case .triangle:
                RedPenTriangleShape()
                    .trim(from: 0, to: progress)
                    .stroke(Color.hanamaruGold, style: StrokeStyle(lineWidth: 3.6, lineCap: .round, lineJoin: .round))
            case .cross:
                Path { p in
                    p.move(to: CGPoint(x: size * 0.22, y: size * 0.22))
                    p.addLine(to: CGPoint(x: size * 0.78, y: size * 0.78))
                    p.move(to: CGPoint(x: size * 0.78, y: size * 0.22))
                    p.addLine(to: CGPoint(x: size * 0.22, y: size * 0.78))
                }
                .trim(from: 0, to: progress)
                .stroke(Color.redPen, style: StrokeStyle(lineWidth: 3.6, lineCap: .round))
            }
        }
        .frame(width: size, height: size)
        .onAppear {
            progress = 0
            withAnimation(.easeOut(duration: 0.55)) {
                progress = 1
            }
        }
        .onChange(of: mark) { _, _ in
            progress = 0
            withAnimation(.easeOut(duration: 0.45)) {
                progress = 1
            }
        }
    }
}

struct HanamaruStampView: View {
    @State private var appeared = false

    var body: some View {
        VStack(spacing: 2) {
            ZStack {
                ForEach(0..<8, id: \.self) { idx in
                    Circle()
                        .stroke(Color.redPen, lineWidth: 2.5)
                        .frame(width: 24, height: 24)
                        .offset(y: -22)
                        .rotationEffect(.degrees(Double(idx) * 45))
                }
                Circle()
                    .fill(Color.hanamaruGold.opacity(0.15))
                    .frame(width: 48, height: 48)
                Circle()
                    .stroke(Color.hanamaruGold, lineWidth: 3)
                    .frame(width: 44, height: 44)
                Text("花")
                    .font(.system(size: 22, weight: .black, design: .rounded))
                    .foregroundStyle(Color.redPen)
            }
            .frame(width: 74, height: 74)
            .scaleEffect(appeared ? 1.0 : 0.5)
            .rotationEffect(.degrees(appeared ? -6 : -18))
            .opacity(appeared ? 1 : 0)

            Text("たいへんよくできました")
                .font(.caption2.bold())
                .foregroundStyle(Color.redPen)
        }
        .onAppear {
            withAnimation(.spring(response: 0.45, dampingFraction: 0.65)) {
                appeared = true
            }
        }
    }
}

// MARK: - 直接手書き入力キャンバス（指・Apple Pencil対応）

struct DrawnStroke: Identifiable {
    let id = UUID()
    var points: [CGPoint]
    var isEraser: Bool
}

struct HandwritingCanvasView: View {
    @Binding var strokes: [DrawnStroke]
    @State private var currentPoints: [CGPoint] = []
    @State private var isEraser: Bool = false

    var body: some View {
        VStack(spacing: 8) {
            HStack {
                Button {
                    isEraser = false
                } label: {
                    Label("黒ペン", systemImage: "pencil.tip")
                        .font(.caption.bold())
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(isEraser ? Color.secondary.opacity(0.15) : Color.primary.opacity(0.88))
                        .foregroundStyle(isEraser ? Color.primary : Color.white)
                        .clipShape(Capsule())
                }

                Button {
                    isEraser = true
                } label: {
                    Label("消しゴム", systemImage: "eraser")
                        .font(.caption.bold())
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(isEraser ? Color.primary.opacity(0.88) : Color.secondary.opacity(0.15))
                        .foregroundStyle(isEraser ? Color.white : Color.primary)
                        .clipShape(Capsule())
                }

                Spacer()

                Button {
                    strokes.removeAll()
                } label: {
                    Label("全消去", systemImage: "arrow.counterclockwise")
                        .font(.caption.bold())
                        .foregroundStyle(Color.redPen)
                }
            }

            GeometryReader { geo in
                Canvas { ctx, size in
                    // ノート罫線
                    var grid = Path()
                    var y: CGFloat = 32
                    while y < size.height {
                        grid.move(to: CGPoint(x: 0, y: y))
                        grid.addLine(to: CGPoint(x: size.width, y: y))
                        y += 32
                    }
                    ctx.stroke(grid, with: .color(Color.gray.opacity(0.22)), lineWidth: 1)

                    for stroke in strokes {
                        drawStroke(stroke.points, eraser: stroke.isEraser, in: &ctx)
                    }
                    if !currentPoints.isEmpty {
                        drawStroke(currentPoints, eraser: isEraser, in: &ctx)
                    }
                }
                .background(Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(Color.gray.opacity(0.35), lineWidth: 1.5)
                )
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { val in
                            let pt = CGPoint(
                                x: min(max(0, val.location.x), geo.size.width),
                                y: min(max(0, val.location.y), geo.size.height)
                            )
                            currentPoints.append(pt)
                        }
                        .onEnded { _ in
                            strokes.append(DrawnStroke(points: currentPoints, isEraser: isEraser))
                            currentPoints.removeAll()
                        }
                )
            }
            .frame(height: 220)
        }
    }

    private func drawStroke(_ pts: [CGPoint], eraser: Bool, in ctx: inout GraphicsContext) {
        guard let first = pts.first else { return }
        var p = Path()
        p.move(to: first)
        for pt in pts.dropFirst() {
            p.addLine(to: pt)
        }
        ctx.stroke(
            p,
            with: .color(eraser ? .white : .black),
            style: StrokeStyle(lineWidth: eraser ? 18 : 2.8, lineCap: .round, lineJoin: .round)
        )
    }

    static func renderToJPEG(strokes: [DrawnStroke], size: CGSize = CGSize(width: 900, height: 600)) -> Data? {
        guard !strokes.isEmpty else { return nil }
        let allPts = strokes.flatMap(\.points)
        let maxX = max(allPts.map(\.x).max() ?? 340, 340)
        let maxY = max(allPts.map(\.y).max() ?? 220, 220)
        let scaleX = (size.width - 80) / maxX
        let scaleY = (size.height - 80) / maxY
        let scale = min(scaleX, scaleY)

        let format = UIGraphicsImageRendererFormat()
        format.scale = 2.0
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        let img = renderer.image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            for st in strokes {
                guard let first = st.points.first else { continue }
                let bez = UIBezierPath()
                bez.lineCapStyle = .round
                bez.lineJoinStyle = .round
                bez.lineWidth = st.isEraser ? 28 : 5.5
                bez.move(to: CGPoint(x: first.x * scale + 40, y: first.y * scale + 40))
                for pt in st.points.dropFirst() {
                    bez.addLine(to: CGPoint(x: pt.x * scale + 40, y: pt.y * scale + 40))
                }
                (st.isEraser ? UIColor.white : UIColor.black).setStroke()
                bez.stroke()
            }
        }
        return img.jpegData(compressionQuality: 0.9)
    }
}
