import SwiftUI

/// 上面导航，右边颜色，下面工具，中间是画纸。白天和夜间位置相同。
struct DrawView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let engine: PaperEngine

    var body: some View {
        VStack(spacing: 0) {
            navigation.frame(height: 80 * u)
            HStack(spacing: 20 * u) {
                VStack(spacing: 0) {
                    paper.frame(maxWidth: .infinity, maxHeight: .infinity)
                    Dock().frame(height: 112 * u)
                }
                Palette()
            }
        }
        .padding(.horizontal, 24 * u)
    }

    private var navigation: some View {
        ZStack {
            Text(engine.page.name).font(.round(18.5 * u)).foregroundColor(theme.secondary)
            HStack(spacing: 12 * u) {
                BackButton()
                Spacer()
                PressButton(name: "撤销一步", action: { model.undo() }) {
                    Icon(name: "undo", size: 27 * u)
                        .frame(width: 64 * u, height: 64 * u)
                        .surface(Circle())
                }
                Button {
                    model.finish()
                } label: {
                    HStack(spacing: 9 * u) {
                        Icon(name: "check", size: 28 * u)
                        Text("画好了").font(.round(18.5 * u))
                    }
                    .foregroundColor(theme.onAccent)
                    .padding(.horizontal, 22 * u)
                    .frame(height: 64 * u)
                    .background(Capsule().fill(theme.accent))
                }
                .buttonStyle(SquishStyle())
            }
        }
    }

    private var paper: some View {
        let shape = RoundedRectangle(cornerRadius: 28 * u, style: .continuous)
        let glow = theme.isNight ? Color.hex("#8c96ff").opacity(0.32) : Color.black.opacity(0.1)
        return PaperHost(engine: engine) { tool, changed in
            model.touched(tool: tool, changed: changed)
        }
        // 夜间把白纸压暗一点点，只影响显示，不影响保存的颜色
        .overlay(theme.background.opacity(theme.isNight ? 0.06 : 0).allowsHitTesting(false))
        .clipShape(shape)
        .aspectRatio(4 / 3, contentMode: .fit)
        .background(shape.fill(Color.white).shadow(color: glow, radius: 26 * u, y: theme.isNight ? 0 : 14 * u))
    }
}

private struct Dock: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    private struct Thickness: Identifiable {
        let name: String
        let size: CGFloat
        let dot: CGFloat
        var id: String { name }
    }

    private static let sizes = [
        Thickness(name: "细", size: 12, dot: 10),
        Thickness(name: "中", size: 26, dot: 19),
        Thickness(name: "粗", size: 46, dot: 30),
    ]

    var body: some View {
        HStack(spacing: 4 * u) {
            ForEach(Tool.allCases) { tool in
                let on = model.tool == tool
                PressButton(name: tool.name, isSelected: on, action: { model.pick(tool: tool) }) {
                    Icon(name: tool.rawValue, size: 37 * u, fill: .hex(model.color))
                        .foregroundColor(on ? theme.onSelected : theme.text)
                        .frame(width: 84 * u, height: 78 * u)
                        .background(chip(on, radius: 32 * u))
                }
            }
            Rectangle()
                .fill(theme.secondary.opacity(0.35))
                .frame(width: 1, height: 38 * u)
                .padding(.horizontal, 8 * u)
            ForEach(Self.sizes) { item in
                let on = model.size == item.size
                PressButton(name: item.name, isSelected: on, action: { model.pick(size: item.size) }) {
                    Circle()
                        .fill(on ? theme.onSelected : theme.text)
                        .frame(width: item.dot * u, height: item.dot * u)
                        .frame(width: 62 * u, height: 78 * u)
                        .background(chip(on, radius: 30 * u))
                }
            }
        }
        .padding(6 * u)
        .surface(RoundedRectangle(cornerRadius: 38 * u, style: .continuous))
    }

    private func chip(_ on: Bool, radius: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: radius, style: .continuous).fill(on ? theme.selected : Color.clear)
    }
}

/// 两列颜色。可点范围 84×84，比看到的圆大一圈。
private struct Palette: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        VStack(spacing: 0) {
            ForEach(0..<(PaintColor.all.count / 2), id: \.self) { row in
                HStack(spacing: 0) {
                    swatch(PaintColor.all[row * 2])
                    swatch(PaintColor.all[row * 2 + 1])
                }
            }
        }
        .padding(8 * u)
        .surface(RoundedRectangle(cornerRadius: 38 * u, style: .continuous))
    }

    private func swatch(_ item: PaintColor) -> some View {
        let on = model.color == item.hex
        return PressButton(name: item.name, isSelected: on, action: { model.pick(color: item.hex) }) {
            Circle()
                .fill(Color.hex(item.hex))
                .overlay(Circle().strokeBorder(outline(item), lineWidth: 1.5))
                .frame(width: 62 * u, height: 62 * u)
                .background(Circle().fill(on ? theme.ringGap : Color.clear).padding(-3.5 * u))
                .background(Circle().fill(on ? theme.ring : Color.clear).padding(-7 * u))
                .scaleEffect(on ? 1.06 : 1)
                .animation(.spring(response: 0.25, dampingFraction: 0.6), value: on)
                .frame(width: 84 * u, height: 84 * u)
        }
    }

    /// 白色在白底上、黑色在夜空里需要描边才看得清。
    private func outline(_ item: PaintColor) -> Color {
        if item.hex == Paper.white { return .hex("#c7c7cc") }
        if theme.isNight && item.hex == "#1c1c1e" { return Color.white.opacity(0.5) }
        return .clear
    }
}
