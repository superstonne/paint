import SpriteKit
import SwiftUI

struct Panel<Content: View>: View {
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let title: String
    @ViewBuilder let content: () -> Content

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 38 * u, style: .continuous)
        VStack(spacing: 22 * u) {
            Text(title).font(.round(34 * u))
            content()
        }
        .padding(.horizontal, 38 * u)
        .padding(.vertical, 32 * u)
        .background(
            shape.fill(theme.panel)
                .overlay(shape.strokeBorder(theme.edge, lineWidth: 1))
                .shadow(color: Color.black.opacity(0.28), radius: 32 * u, y: 20 * u))
    }
}

struct PillButton: View {
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let title: String
    var icon: String?
    var isMain = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 10 * u) {
                if let icon { Icon(name: icon, size: 29 * u) }
                Text(title).font(.round(21 * u))
            }
            .foregroundColor(isMain ? theme.onAccent : theme.text)
            .padding(.horizontal, 30 * u)
            .frame(height: 72 * u)
            .background(Capsule().fill(isMain ? theme.accent : theme.track))
        }
        .buttonStyle(SquishStyle())
    }
}

struct DoneView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.unit) private var u

    var body: some View {
        Panel(title: model.engine?.isBlank == false ? "画好啦！已加入我的世界" : "画好啦！") {
            HStack(spacing: 26 * u) {
                if let image = model.finished {
                    picture(image).overlay(alignment: .bottomTrailing) {
                        if model.canReplay { replayButton.padding(12 * u) }
                    }
                }
                if !model.nextPages.isEmpty { NextPages() }
            }
            HStack(spacing: 16 * u) {
                PillButton(title: "接着画", icon: "pen") { model.overlay = nil }
                if model.engine?.isBlank == false {
                    PillButton(title: "去世界", isMain: !canPlay) {
                        model.overlay = nil
                        model.go(.world)
                    }
                }
                PillButton(title: "去图库", icon: "plus") {
                    model.overlay = nil
                    model.go(.home)
                }
                if canPlay {
                    PillButton(title: "和它玩", icon: "hand", isMain: true) { model.playFinished() }.modifier(Beckon())
                }
            }
        }
    }

    private var canPlay: Bool { model.engine.map { model.canPlay($0.page) } ?? false }

    /// 看看自己是怎么画出来的。
    private var replayButton: some View {
        PressButton(name: model.replay == nil ? "看我怎么画的" : "停下", action: { model.toggleReplay() }) {
            Icon(name: model.replay == nil ? "play" : "stop", size: 34 * u, fill: .white)
                .foregroundColor(.white)
                .frame(width: 72 * u, height: 72 * u)
                .background(Circle().fill(Color.hex("#34c759")))
                .overlay(Circle().strokeBorder(Color.white, lineWidth: 4 * u))
                .shadow(color: Color.black.opacity(0.25), radius: 6 * u, y: 3 * u)
        }
    }

    private func picture(_ image: UIImage) -> some View {
        Group {
            if let replay = model.replay {
                PaperHost(engine: replay.engine, onTouch: { _, _ in }).allowsHitTesting(false)
            } else if let stage = model.stage {
                SpriteView(scene: stage, preferredFramesPerSecond: 60)
                    .onTapGesture { stage.replay() }
            } else {
                Image(uiImage: image).resizable()
            }
        }
        .frame(width: 560 * u, height: 420 * u)
        .clipShape(RoundedRectangle(cornerRadius: 22 * u, style: .continuous))
        .shadow(color: Color.black.opacity(0.18), radius: 20 * u, y: 10 * u)
        .rotationEffect(.degrees(-1.5))
        .accessibilityLabel("刚画好的作品")
    }
}

/// 轻轻地一大一小，告诉不识字的孩子点这里。
struct Beckon: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isBig = false

    func body(content: Content) -> some View {
        content
            .scaleEffect(isBig ? 1.07 : 1)
            .onAppear {
                guard !reduceMotion else { return }
                withAnimation(.easeInOut(duration: 0.6).repeatForever(autoreverses: true)) { isBig = true }
            }
    }
}

struct RestView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        Panel(title: "让眼睛休息一下") {
            Text("看看窗外，喝点水。家长按住下面的小锁 2 秒可以继续。")
                .font(.system(size: 19 * u))
                .foregroundColor(theme.secondary)
            HoldButton(name: "家长按住两秒继续", action: { model.endRest() }) {
                Icon(name: "lock", size: 27 * u)
                    .frame(width: 64 * u, height: 64 * u)
                    .background(Circle().fill(theme.track))
            }
        }
    }
}

struct ParentView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    @State private var confirmClear = false

    var body: some View {
        Panel(title: "家长区") {
            VStack(spacing: 0) {
                row("画纸") {
                    HStack(spacing: 8 * u) {
                        note(model.syncMessage)
                        small("看看有没有新的", color: theme.text) { Task { await model.sync() } }
                            .disabled(model.isSyncing)
                            .opacity(model.isSyncing ? 0.4 : 1)
                        small("加画纸", color: theme.text) { model.overlay = .pages }
                    }
                }
                line
                row("外观") { Segments(options: LookSetting.allCases.map { Choice($0, $0.name) }, value: $model.look) }
                line
                row("音效") { Segments(options: [Choice(true, "开"), Choice(false, "关")], value: $model.soundOn) }
                line
                row("朗读") { Segments(options: [Choice(true, "开"), Choice(false, "关")], value: $model.speechOn) }
                line
                row("玩英语") {
                    HStack(spacing: 10 * u) {
                        note(model.englishOn ? EnglishPack.note() ?? "画好一张，点“和它玩”" : nil)
                        Segments(options: [Choice(true, "开"), Choice(false, "关")], value: $model.englishOn)
                    }
                }
                line
                row("涂色不出线") { Segments(options: [Choice(true, "开"), Choice(false, "关")], value: $model.stayInside) }
                line
                row("休息提醒") {
                    Segments(options: [Choice(0, "关"), Choice(10, "10 分钟"), Choice(20, "20 分钟"), Choice(30, "30 分钟")],
                             value: $model.restMinutes)
                }
                line
                row("画册") { clearControl }
            }
            .frame(width: 640 * u)
            Text("彩虹那张的英文改编自 Ursula Nafula 的 The Rainbow，African Storybook，CC BY 4.0")
                .font(.system(size: 12 * u)).foregroundColor(theme.secondary)
            PillButton(title: "回去画画", isMain: true) { model.overlay = nil }
        }
    }

    @ViewBuilder private var clearControl: some View {
        if confirmClear {
            HStack(spacing: 8 * u) {
                small("确定清空", color: .hex(theme.isNight ? "#ff9d96" : "#c9241b")) {
                    model.clearAlbum()
                    confirmClear = false
                }
                small("不清了", color: theme.text) { confirmClear = false }
            }
        } else {
            HStack(spacing: 8 * u) {
                note(model.exportMessage)
                small("存到相册", color: theme.text) { Task { await model.exportArts() } }
                    .disabled(model.isExporting)
                    .opacity(model.isExporting ? 0.4 : 1)
                small("清空全部作品", color: theme.secondary) { confirmClear = true }
            }
        }
    }

    @ViewBuilder private func note(_ text: String?) -> some View {
        if let text {
            Text(text).font(.system(size: 14 * u)).foregroundColor(theme.secondary)
                .lineLimit(2).multilineTextAlignment(.trailing)
        }
    }

    private var line: some View {
        Rectangle().fill(theme.secondary.opacity(0.28)).frame(height: 1)
    }

    private func row<Control: View>(_ title: String, @ViewBuilder control: () -> Control) -> some View {
        HStack {
            Text(title).font(.round(18.5 * u))
            Spacer()
            control()
        }
        .frame(height: 57 * u)
    }

    private func small(_ title: String, color: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.round(16 * u))
                .foregroundColor(color)
                .padding(.horizontal, 20 * u)
                .frame(height: 50 * u)
                .background(RoundedRectangle(cornerRadius: 18 * u, style: .continuous).fill(theme.track))
        }
        .buttonStyle(SquishStyle())
    }
}

struct Choice<Value: Hashable>: Identifiable {
    let value: Value
    let title: String
    var id: Value { value }

    init(_ value: Value, _ title: String) {
        self.value = value
        self.title = title
    }
}

private struct Segments<Value: Hashable>: View {
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let options: [Choice<Value>]
    @Binding var value: Value

    var body: some View {
        HStack(spacing: 2 * u) {
            ForEach(options) { option in
                let on = option.value == value
                Button {
                    value = option.value
                } label: {
                    Text(option.title)
                        .font(.round(16 * u))
                        .foregroundColor(textColor(on))
                        .padding(.horizontal, 18 * u)
                        .frame(height: 44 * u)
                        .background(
                            RoundedRectangle(cornerRadius: 15 * u, style: .continuous)
                                .fill(chipColor(on))
                                .shadow(color: Color.black.opacity(on ? 0.14 : 0), radius: 2 * u, y: 1 * u))
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(4 * u)
        .background(RoundedRectangle(cornerRadius: 18 * u, style: .continuous).fill(theme.track))
    }

    private func textColor(_ on: Bool) -> Color {
        guard on else { return theme.secondary }
        return theme.isNight ? theme.onAccent : theme.text
    }

    private func chipColor(_ on: Bool) -> Color {
        guard on else { return .clear }
        return theme.isNight ? theme.accent : theme.panel
    }
}

/// 画好后撒的彩纸，约 2.6 秒。系统开了“减弱动态效果”就不撒。
struct Confetti: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var start = Date()
    @State private var pieces = (0..<90).map { _ in Piece() }

    private struct Piece {
        let x = CGFloat.random(in: 0...1)
        let y = CGFloat.random(in: -0.45 ... -0.03)
        let drift = CGFloat.random(in: -90...90)
        let speed = CGFloat.random(in: 120...360)
        let size = CGFloat.random(in: 7...16)
        let spin = CGFloat.random(in: 0...6)
        let color = Color.hex(PaintColor.all[Int.random(in: 0..<9)].hex)
    }

    var body: some View {
        if !reduceMotion {
            TimelineView(.animation) { timeline in
                let t = CGFloat(timeline.date.timeIntervalSince(start))
                Canvas { context, size in
                    guard t < 2.6 else { return }
                    for p in pieces {
                        var c = context
                        c.opacity = Double(min(1, (2.6 - t) / 0.4))
                        c.translateBy(x: p.x * size.width + p.drift * t,
                                      y: p.y * size.height + p.speed * t + 110 * t * t)
                        c.rotate(by: .radians(Double(p.spin + t * 7)))
                        let box = CGRect(x: -p.size / 2, y: -p.size / 3, width: p.size, height: p.size * 0.66)
                        c.fill(Path(box), with: .color(p.color))
                    }
                }
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}
