import SwiftUI

/// 白天是 A 留白，夜间是 C 夜空。布局完全一样，只换颜色。
struct Theme: Equatable {
    let isNight: Bool
    let background, text, secondary, accent, onAccent: Color
    let selected, onSelected, surface, edge, panel, track, ringGap, ring, veil: Color

    static let day = Theme(
        isNight: false, background: .hex("#f2f2f7"), text: .hex("#1c1c1e"), secondary: .hex("#6a6a70"),
        accent: .hex("#0064d6"), onAccent: .white, selected: .hex("#e0ecff"), onSelected: .hex("#0064d6"),
        surface: .white, edge: .clear, panel: .white, track: .hex("#e3e3e9"),
        ringGap: .white, ring: .hex("#1c1c1e"), veil: .black.opacity(0.36))

    static let night = Theme(
        isNight: true, background: .hex("#10143a"), text: .hex("#f4f5ff"), secondary: .hex("#b9beea"),
        accent: .hex("#ffd45e"), onAccent: .hex("#10143a"), selected: .hex("#ffd45e"), onSelected: .hex("#10143a"),
        surface: .white.opacity(0.1), edge: .white.opacity(0.18), panel: .hex("#1e2356"), track: .white.opacity(0.1),
        ringGap: .hex("#10143a"), ring: .hex("#ffd45e"), veil: .hex("#05071c").opacity(0.68))
}

extension Color {
    static func hex(_ value: String) -> Color { Color(uiColor: UIColor(hex: value)) }
}

private struct ThemeKey: EnvironmentKey { static let defaultValue = Theme.day }
private struct UnitKey: EnvironmentKey { static let defaultValue: CGFloat = 1 }

extension EnvironmentValues {
    var theme: Theme {
        get { self[ThemeKey.self] }
        set { self[ThemeKey.self] = newValue }
    }
    /// 1024×768 的屏幕上是 1，其余屏幕等比缩放。
    var unit: CGFloat {
        get { self[UnitKey.self] }
        set { self[UnitKey.self] = newValue }
    }
}

extension Font {
    /// 圆体中文。字体文件没打包时用系统字体。
    static func round(_ size: CGFloat) -> Font {
        let name = "ChironGoRoundTC-Bold"
        return UIFont(name: name, size: size) != nil
            ? .custom(name, fixedSize: size)
            : .system(size: size, weight: .bold, design: .rounded)
    }
}

/// 按钮和工具条的底：白天是白色加柔和阴影，夜间是半透明白加细描边。
struct Surface<S: InsettableShape>: ViewModifier {
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let shape: S

    func body(content: Content) -> some View {
        content.background(
            shape.fill(theme.surface)
                .overlay(shape.strokeBorder(theme.edge, lineWidth: 1))
                .shadow(color: Color.black.opacity(theme.isNight ? 0 : 0.08), radius: 10 * u, y: 5 * u))
    }
}

extension View {
    func surface<S: InsettableShape>(_ shape: S) -> some View { modifier(Surface(shape: shape)) }
}

struct SquishStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.93 : 1)
            .animation(.easeOut(duration: 0.16), value: configuration.isPressed)
    }
}

/// 手指一按下就响应的按钮。孩子点按时手指常会滑动，等抬起再判断会漏掉。
struct PressButton<Label: View>: View {
    let name: String
    var isSelected = false
    let action: () -> Void
    @ViewBuilder let label: () -> Label
    @GestureState private var isDown = false

    var body: some View {
        label()
            .contentShape(Rectangle())
            .scaleEffect(isDown ? 0.93 : 1)
            .animation(.easeOut(duration: 0.16), value: isDown)
            .gesture(DragGesture(minimumDistance: 0).updating($isDown) { _, state, _ in state = true })
            .onChange(of: isDown) { down in
                if down { action() }
            }
            .accessibilityElement()
            .accessibilityLabel(name)
            .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
            .accessibilityAction { action() }
    }
}

/// 按住 2 秒才触发，外圈显示进度。给家长区用。
struct HoldButton<Label: View>: View {
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let name: String
    let action: () -> Void
    @ViewBuilder let label: () -> Label
    @GestureState private var isDown = false
    @State private var progress: CGFloat = 0
    @State private var timer: Task<Void, Never>?

    var body: some View {
        label()
            .overlay(
                Circle().trim(from: 0, to: progress)
                    .stroke(theme.accent, style: StrokeStyle(lineWidth: 4.5 * u, lineCap: .butt))
                    .rotationEffect(.degrees(-90))
                    .padding(-5 * u))
            .contentShape(Circle())
            .gesture(DragGesture(minimumDistance: 0).updating($isDown) { _, state, _ in state = true })
            .onChange(of: isDown) { down in
                timer?.cancel()
                guard down else {
                    withAnimation(.easeOut(duration: 0.15)) { progress = 0 }
                    return
                }
                withAnimation(.linear(duration: 2)) { progress = 1 }
                timer = Task { @MainActor in
                    try? await Task.sleep(nanoseconds: 2_000_000_000)
                    guard !Task.isCancelled else { return }
                    action()
                }
            }
            .accessibilityElement()
            .accessibilityLabel(name)
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { action() }
    }
}

// MARK: 图标

/// 和网页原型同一套线条图标，数据在 icons.json。
struct Icon: View {
    let name: String
    let size: CGFloat
    var fill: Color = .clear

    private struct Part: Decodable {
        let d: String
        let fill: String?
        let stroke: String?
        let w: CGFloat?
    }

    private struct Drawing {
        let path: CGPath
        let isFilled: Bool
        let stroke: Color?
        let width: CGFloat
    }

    private static let library: [String: [Drawing]] = {
        guard let url = Bundle.main.url(forResource: "icons", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let raw = try? JSONDecoder().decode([String: [Part]].self, from: data)
        else { fatalError("缺少 icons.json") }
        return raw.mapValues { parts in
            parts.map { part in
                Drawing(path: PathParser.parse(part.d), isFilled: part.fill != nil,
                        stroke: part.stroke.map { Color.hex($0) }, width: part.w ?? 2)
            }
        }
    }()

    var body: some View {
        Canvas { context, canvas in
            let k = canvas.width / 24
            for part in Self.library[name] ?? [] {
                let path = Path(part.path).applying(CGAffineTransform(scaleX: k, y: k))
                if part.isFilled { context.fill(path, with: .color(fill)) }
                let style = StrokeStyle(lineWidth: part.width * k, lineCap: .round, lineJoin: .round)
                if let stroke = part.stroke {
                    context.stroke(path, with: .color(stroke), style: style)
                } else {
                    context.stroke(path, with: .foreground, style: style)
                }
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

/// 夜空里的几颗星星，位置固定，避开主要内容。
struct Stars: View {
    private struct Spot {
        let x, y, r: CGFloat
    }

    private static let spots = [
        Spot(x: 0.51, y: 0.06, r: 2), Spot(x: 0.63, y: 0.11, r: 1.5), Spot(x: 0.42, y: 0.15, r: 1.5),
        Spot(x: 0.98, y: 0.2, r: 2), Spot(x: 0.012, y: 0.38, r: 2), Spot(x: 0.986, y: 0.7, r: 2),
        Spot(x: 0.01, y: 0.8, r: 1.6), Spot(x: 0.06, y: 0.95, r: 2), Spot(x: 0.93, y: 0.96, r: 1.6),
    ]

    var body: some View {
        Canvas { context, size in
            for s in Self.spots {
                let box = CGRect(x: s.x * size.width - s.r, y: s.y * size.height - s.r, width: s.r * 2, height: s.r * 2)
                context.fill(Path(ellipseIn: box), with: .color(.white.opacity(0.6)))
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
