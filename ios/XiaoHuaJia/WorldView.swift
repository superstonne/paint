import SwiftUI

struct MainTabs: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        HStack(spacing: 0) {
            tab(.home, "涂色", "paintpalette")
            tab(.world, "我的世界", "globe.asia.australia")
            tab(.album, "我的画册", "book")
        }
        .padding(.bottom, 10 * u)
        .background(theme.panel)
        .overlay(alignment: .top) { Divider() }
    }

    private func tab(_ target: Screen, _ title: String, _ symbol: String) -> some View {
        let active = model.screen == target
        return Button {
            guard !active else { return }
            model.speech.hush()
            model.go(target)
        } label: {
            VStack(spacing: 3 * u) {
                Image(systemName: symbol).font(.system(size: 25 * u))
                Text(title).font(.round(15 * u))
            }
            .foregroundColor(active ? theme.accent : theme.secondary)
            .frame(maxWidth: .infinity, minHeight: 66 * u)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(active ? .isSelected : [])
    }
}

/// 住在草地上的一张画：抠出来的主角，和它会的动作。
final class MeadowFigure {
    let image: UIImage
    let kind: String
    /// 抠不出主角的画整张贴上去，修成圆角。
    let isWhole: Bool

    init(image: UIImage, kind: String, isWhole: Bool) {
        self.image = image
        self.kind = kind
        self.isWhole = isWhole
    }
}

extension Meadow {
    /// 抠一张要打开整幅画，来回切换时不重复做。内存紧张时系统会自己清掉。
    @MainActor private static let figures = NSCache<NSString, MeadowFigure>()

    @MainActor static func figure(_ art: Art, store: ArtStore) -> MeadowFigure? {
        let key = "\(art.id) \(art.updated.timeIntervalSinceReferenceDate)" as NSString
        if let ready = figures.object(forKey: key) { return ready }
        guard let made = makeFigure(art, store: store) else { return nil }
        figures.setObject(made, forKey: key)
        return made
    }

    @MainActor private static func makeFigure(_ art: Art, store: ArtStore) -> MeadowFigure? {
        let page = Page.find(art.page)
        guard !page.parts.isEmpty, page.id == art.page,
              let show = Performance(store.open(art)), !show.actors.isEmpty else {
            return store.thumbnail(art).map { MeadowFigure(image: $0, kind: "bounce", isWhole: true) }
        }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let size = CGSize(width: 640, height: 480)
        let image = UIGraphicsImageRenderer(size: size, format: format).image { _ in
            let frame = CGRect(origin: .zero, size: size)
            // 前景是海底、草地这些，跟着主角一起晃会很怪，留在画纸上
            for actor in show.actors { UIImage(cgImage: actor.image).draw(in: frame) }
        }
        return MeadowFigure(image: trim(image), kind: show.kind, isWhole: false)
    }

    /// 裁掉四周透明的地方，每张画才一样大，脚也都踩在草地上。
    @MainActor private static func trim(_ image: UIImage) -> UIImage {
        let wide = 160, high = 120
        guard let full = image.cgImage, let small = Paper.makeContext(width: wide, height: high) else { return image }
        small.draw(full, in: CGRect(x: 0, y: 0, width: wide, height: high))
        guard let data = small.data else { return image }
        let bytes = data.assumingMemoryBound(to: UInt8.self), row = small.bytesPerRow
        var left = wide, right = -1, top = high, bottom = -1
        for y in 0..<high {
            for x in 0..<wide where bytes[y * row + x * 4 + 3] > 8 { // 蓝绿红透明，第四个是透明度
                left = min(left, x)
                right = max(right, x)
                top = min(top, y)
                bottom = max(bottom, y)
            }
        }
        guard right >= left, bottom >= top else { return image }
        let k = CGFloat(full.width) / CGFloat(wide)
        let box = CGRect(x: CGFloat(left) * k, y: CGFloat(top) * k,
                         width: CGFloat(right - left + 1) * k, height: CGFloat(bottom - top + 1) * k)
        return full.cropping(to: box).map { UIImage(cgImage: $0) } ?? image
    }
}

/// 刚刚轮到谁做什么动作。
private struct MeadowCue: Equatable {
    let id: String
    let mood: MeadowMood
    let start = Date()
}

struct WorldView: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var store: ArtStore
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var round = ListeningRound()
    @State private var selected: String?
    @State private var dragged: String?
    @State private var cue: MeadowCue?
    @State private var asked: String?
    /// 小手正指着答案。
    @State private var isPointing = false
    @State private var talk: Task<Void, Never>?
    @GestureState private var offset = CGSize.zero

    private var slots: [String] {
        Array(model.meadowIDs.dropFirst(model.worldPage * Meadow.capacity).prefix(Meadow.capacity))
    }
    private var visible: [Art] {
        let ids = Set(slots)
        return store.completed.filter { ids.contains($0.id) }
    }
    private var words: Set<String> {
        Set(visible.compactMap { EnglishPack.word($0.page) })
    }

    var body: some View {
        GeometryReader { geo in
            ZStack {
                Image("Meadow").resizable()
                    .overlay(theme.isNight ? Color.hex("#10143a").opacity(0.65) : Color.clear)
                    .accessibilityHidden(true)
                if theme.isNight { Stars().allowsHitTesting(false) }
                if slots.isEmpty {
                    VStack(spacing: 18 * u) {
                        Text("画好第一张画，它就会住进来").font(.round(23 * u))
                        PillButton(title: "去画画", icon: "pen", isMain: true) { model.go(.home) }
                    }
                    .padding(30 * u).background(theme.panel, in: RoundedRectangle(cornerRadius: 26 * u))
                } else {
                    ForEach(visible) { art in
                        resident(art, slot: slots.firstIndex(of: art.id) ?? 0, size: geo.size)
                    }
                    if isPointing, let spot = answer {
                        PointingHand()
                            .position(Meadow.point(spot, in: geo.size))
                            .offset(x: geo.size.width * 0.07, y: geo.size.height * 0.1)
                            .allowsHitTesting(false)
                            .zIndex(3)
                    }
                    paging
                }
                VStack {
                    toolbar.padding(22 * u)
                    Spacer()
                }
            }
        }
        .onDisappear { talk?.cancel() }
    }

    /// 答案在第几个位置。同一个词有两张时，指靠前的那张。
    private var answer: Int? {
        guard let target = round.target else { return nil }
        return slots.firstIndex { id in
            visible.contains { $0.id == id && EnglishPack.word($0.page) == target }
        }
    }

    private var toolbar: some View {
        HStack(spacing: 12 * u) {
            Text("我的世界").font(.round(24 * u))
                .padding(.horizontal, 19 * u).frame(height: 58 * u)
                .background(theme.panel, in: Capsule())
            Spacer()
            if let target = round.target {
                control("speaker.wave.2.fill", target) { question(target) }
                control("xmark", "结束") { reset() }
            } else if model.englishOn && model.speechOn {
                if !model.guestsIfDue().isEmpty {
                    control("door.left.hand.open", "敲门") { model.knockIfDue() }
                }
                if let art = visible.first(where: { $0.id == selected }),
                   EnglishPack.word(art.page) != nil {
                    control("hand.tap", "和它玩") { model.play(art) }
                }
                if words.count >= 2 {
                    control("ear", "听音找画") { ask() }.modifier(Beckon())
                }
            }
        }
    }

    private func control(_ image: String, _ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: image).font(.round(19 * u))
                .padding(.horizontal, 18 * u).frame(minHeight: 58 * u)
                .background(theme.panel, in: Capsule())
        }.buttonStyle(SquishStyle())
    }

    private var paging: some View {
        HStack {
            if model.worldPage > 0 { arrow(-1) }
            Spacer()
            if (model.worldPage + 1) * Meadow.capacity < model.meadowIDs.count { arrow(1) }
        }.padding(.horizontal, 12 * u)
    }

    private func arrow(_ direction: Int) -> some View {
        Button {
            reset()
            model.worldPage += direction
        } label: {
            Image(systemName: direction < 0 ? "chevron.left" : "chevron.right")
                .font(.system(size: 25 * u, weight: .bold))
                .frame(width: 56 * u, height: 56 * u).background(theme.panel, in: Circle())
        }
        .accessibilityLabel(Text(direction < 0 ? "上一片草地" : "下一片草地"))
    }

    private func resident(_ art: Art, slot: Int, size: CGSize) -> some View {
        let picked = selected == art.id
        let moving = dragged == art.id && offset != .zero
        return MeadowSticker(art: art, seed: Double(slot) / Double(Meadow.capacity),
                             cue: cue?.id == art.id ? cue : nil, isCalm: round.target != nil)
            .frame(width: size.width * 0.26, height: size.height * 0.29)
            .contentShape(Rectangle())
            .overlay(alignment: .topTrailing) {
                ZStack {
                    if picked && round.found { RightBadge().transition(.scale.combined(with: .opacity)) }
                }
                .animation(reduced ? nil : .spring(response: 0.35, dampingFraction: 0.5), value: round.found)
            }
            .onTapGesture { tap(art) }
            .gesture(DragGesture(minimumDistance: 12, coordinateSpace: .global)
                .updating($offset) { value, state, _ in state = value.translation }
                .onChanged { _ in dragged = art.id }
                .onEnded { value in
                    dragged = nil
                    if let index = Meadow.destination(slot, translation: value.translation,
                                                      count: Meadow.capacity, size: size) {
                        model.place(art.id, at: index)
                    } else if hypot(value.translation.width, value.translation.height) < 44 {
                        tap(art) // 孩子点的时候手指常会滑一下
                    }
                })
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(Page.find(art.page).name))
            .accessibilityAddTraits(picked ? [.isButton, .isSelected] : .isButton)
            .accessibilityAction { tap(art) }
            .position(Meadow.point(slot, in: size))
            .offset(moving ? offset : .zero)
            .zIndex(moving ? 2 : picked ? 1 : 0)
    }

    private func reset() {
        talk?.cancel()
        model.speech.hush()
        round = ListeningRound()
        selected = nil
        cue = nil
        isPointing = false
    }

    private func ask() {
        reset()
        round.start(words: words, avoiding: asked)
        guard let target = round.target else { return }
        asked = target
        question(target)
    }

    /// 问 “Where is the cat?”。一直没动静就再问一遍，还是没有，小手来指，补一句中文。
    private func question(_ target: String, after first: String = "", delay: Double = 0) {
        talk?.cancel()
        let chinese = round.needsChinese ? Speech.whereIsInChinese(target) : ""
        talk = Task { @MainActor in
            guard await pause(delay) else { return }
            model.speech.say(first, Speech.whereIs(target), chinese)
            guard await pause(first.isEmpty ? 7 : 9) else { return }
            model.speech.say(Speech.whereIs(target))
            guard await pause(6) else { return }
            isPointing = true
            model.speech.say(Speech.whereIs(target), Speech.whereIsInChinese(target))
        }
    }

    /// 等几秒。中间换了题、离开了这一页，或者该休息了，就不往下说。
    private func pause(_ seconds: Double) async -> Bool {
        try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
        return !Task.isCancelled && model.screen == .world && model.overlay == nil
    }

    private func tap(_ art: Art) {
        talk?.cancel()
        model.speech.hush() // 先响提示音，再说话，不叠在一起
        selected = art.id
        let target = round.target
        let word = model.englishOn && model.speechOn ? EnglishPack.word(art.page) : nil
        switch round.choose(word) {
        case .right:
            cue = MeadowCue(id: art.id, mood: .yes)
            isPointing = false
            model.sound.right()
            let line = word.map { Speech.itIs($0) } ?? ""
            talk = Task { @MainActor in
                guard await pause(0.6) else { return }
                model.speech.say(line)
            }
        case .wrong:
            cue = MeadowCue(id: art.id, mood: .no)
            isPointing = isPointing || round.needsHand
            model.sound.wrong()
            // 先说清楚点到的是谁，再问一遍
            question(target ?? "", after: word.map { Speech.itIs($0) } ?? Page.find(art.page).spokenName, delay: 0.6)
        case .free:
            cue = MeadowCue(id: art.id, mood: .act)
            model.sound.tone(560, 0.09, volume: 0.1)
            model.speech.say(word.map { Speech.english($0) } ?? Page.find(art.page).spokenName)
        }
    }
}

/// 答对了：绿底白勾，和英语游戏里一样。点错了什么都不贴，画自己摇摇头。
private struct RightBadge: View {
    @Environment(\.unit) private var u

    var body: some View {
        Image(systemName: "checkmark")
            .font(.system(size: 34 * u, weight: .heavy))
            .foregroundColor(.white)
            .frame(width: 66 * u, height: 66 * u)
            .background(Circle().fill(Color.hex("#34c759")))
            .overlay(Circle().strokeBorder(Color.white, lineWidth: 5 * u))
            .shadow(color: Color.black.opacity(0.25), radius: 5 * u, y: 3 * u)
            .accessibilityLabel("找对了")
    }
}

/// 一下一下点着答案的小手。
private struct PointingHand: View {
    @Environment(\.unit) private var u
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var isDown = false

    var body: some View {
        Image(systemName: "hand.point.up.left.fill")
            .font(.system(size: 76 * u))
            .foregroundColor(.white)
            .shadow(color: Color.black.opacity(0.55), radius: 3 * u, y: 2 * u)
            .scaleEffect(isDown ? 0.86 : 1, anchor: .topLeading)
            .offset(x: isDown ? -10 * u : 8 * u, y: isDown ? -10 * u : 8 * u)
            .onAppear {
                guard !reduced else { return }
                withAnimation(.easeInOut(duration: 0.45).repeatForever(autoreverses: true)) { isDown = true }
            }
            .accessibilityHidden(true)
    }
}

private struct MeadowSticker: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var store: ArtStore
    @Environment(\.accessibilityReduceMotion) private var reduced
    let art: Art
    let seed: Double
    let cue: MeadowCue?
    let isCalm: Bool
    @State private var figure: MeadowFigure?

    var body: some View {
        GeometryReader { geo in
            ZStack {
                if let figure {
                    moving(figure, in: geo.size)
                        .transition(reduced ? .identity : .scale(scale: 0.6, anchor: .bottom).combined(with: .opacity))
                }
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
        .task(id: art.updated) {
            await Task.yield()
            guard !Task.isCancelled else { return }
            let made = Meadow.figure(art, store: store)
            withAnimation(reduced ? nil : .spring(response: 0.45, dampingFraction: 0.6)) { figure = made }
        }
    }

    private func moving(_ figure: MeadowFigure, in size: CGSize) -> some View {
        let isPaused = reduced || model.overlay != nil
        return TimelineView(.animation(minimumInterval: 1.0 / 30, paused: isPaused)) { line in
            picture(figure, pose(figure, at: line.date), in: size)
        }
    }

    private func pose(_ figure: MeadowFigure, at now: Date) -> MeadowPose {
        guard !reduced else { return MeadowPose() }
        return Meadow.pose(figure.kind, at: now.timeIntervalSinceReferenceDate, seed: seed, isCalm: isCalm,
                           mood: cue?.mood, since: cue.map { now.timeIntervalSince($0.start) } ?? 0)
    }

    private func picture(_ figure: MeadowFigure, _ pose: MeadowPose, in size: CGSize) -> some View {
        let image = figure.image.size, high = size.height * 0.94
        let k = min(size.width / max(1, image.width), high / max(1, image.height))
        let width = image.width * k, height = image.height * k
        let lift = max(0, 1 + pose.y) // 跳得越高，地上的影子越小
        return ZStack(alignment: .bottom) {
            Ellipse()
                .fill(Color.black.opacity(0.16 * Double(lift)))
                .frame(width: width * 0.72 * lift, height: size.height * 0.08 * lift)
                .offset(x: pose.x * size.height, y: size.height * 0.02)
            Image(uiImage: figure.image)
                .resizable()
                .frame(width: width, height: height)
                .clipShape(RoundedRectangle(cornerRadius: figure.isWhole ? 14 : 0))
                .scaleEffect(x: pose.wide, y: pose.tall, anchor: .bottom)
                .rotationEffect(.radians(Double(pose.turn)), anchor: Meadow.floats(figure.kind) ? .center : .bottom)
                .offset(x: pose.x * size.height, y: pose.y * size.height)
        }
        .frame(width: size.width, height: size.height, alignment: .bottom)
    }
}
