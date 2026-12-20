import SwiftUI

@main
struct XiaoHuaJiaApp: App {
    @StateObject private var model = Demo.makeModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .environmentObject(model.store)
                .environmentObject(model.library)
        }
    }
}

struct RootView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.scenePhase) private var phase
    private let clock = Timer.publish(every: 5, on: .main, in: .common).autoconnect()

    var body: some View {
        GeometryReader { geometry in
            content
                .frame(width: geometry.size.width, height: geometry.size.height)
                .environment(\.unit, min(geometry.size.width / 1024, geometry.size.height / 768))
        }
        .ignoresSafeArea()
        .foregroundColor(model.theme.text)
        .environment(\.theme, model.theme)
        .statusBarHidden()
        .persistentSystemOverlays(.hidden)
        .defersSystemGestures(on: .all)
        .task {
            guard !Demo.isOn else { return }
            EnglishPack.removeStories()
            await model.syncIfStale()
        } // 打开时、回到前台时，悄悄看看有没有新画纸
        .onReceive(clock) { _ in
            if phase == .active { model.tick(seconds: 5) }
        }
        .onChange(of: phase) { phase in
            if phase == .active {
                model.tick(seconds: 0)
                if !Demo.isOn {
                    Task { await model.syncIfStale() }
                }
            } else {
                model.enterBackground()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.didReceiveMemoryWarningNotification)) { _ in
            model.engine?.history.releaseMemory()
        }
    }

    private var content: some View {
        ZStack {
            model.theme.background
            if model.theme.isNight { Stars() }
            screen
            if let overlay = model.overlay {
                model.theme.veil
                    .onTapGesture { if overlay == .again { model.overlay = nil } } // 点空白处就是不选了
                    .transition(.opacity)
                panel(overlay).transition(.scale(scale: 0.9).combined(with: .opacity))
            }
            if model.overlay == .done { Confetti() }
        }
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: model.overlay)
        .animation(.easeInOut(duration: 0.5), value: model.theme)
    }

    @ViewBuilder private var screen: some View {
        switch model.screen {
        case .home, .world, .album:
            VStack(spacing: 0) {
                if model.screen == .home { HomeView() }
                else if model.screen == .world { WorldView() }
                else { AlbumView() }
                MainTabs()
            }
        case .english:
            EnglishView()
        case .draw:
            if let engine = model.engine { DrawView(engine: engine).id(engine.artID) }
        }
    }

    @ViewBuilder private func panel(_ overlay: Overlay) -> some View {
        switch overlay {
        case .done: DoneView()
        case .parent: ParentView()
        case .rest: RestView()
        case .pages: PagesView()
        case .again: AgainView()
        }
    }
}

/// 云端截图用：启动参数 `-demo home|meadow|words|draw|done|album|parent|rest|pages|photo|dino|scene|progress|again|stickers|space|house|world|play|englishcat|knock -demoLook day|night` 直接打开某个画面。
/// 作品放在临时目录，不碰孩子的画册。
@MainActor
enum Demo {
    /// 截图和测试时不去网上取东西。
    static var isOn: Bool {
        UserDefaults.standard.string(forKey: "demo") != nil || ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
            || NSClassFromString("XCTestCase") != nil
    }

    static func makeModel() -> AppModel {
        UndoHistory.clearFiles()
        let args = UserDefaults.standard
        guard let target = args.string(forKey: "demo") else { return AppModel() }
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("demo-" + UUID().uuidString, isDirectory: true)
        let model = AppModel(store: ArtStore(root: folder.appendingPathComponent("arts", isDirectory: true)),
                             library: PageLibrary(root: folder.appendingPathComponent("pages", isDirectory: true)),
                             defaults: UserDefaults(suiteName: "demo") ?? .standard)
        model.soundOn = false
        model.speech.enabled = false // 只关声音，界面照常显示朗读按钮
        model.look = args.string(forKey: "demoLook") == "night" ? .night : .day
        if target == "home" { return model }
        if ["meadow", "words"].contains(target) {
            for id in AppModel.gang {
                model.start(Page.find(id))
                if let engine = model.engine { colour(engine) }
                model.finish()
                model.overlay = nil
            }
            model.go(target == "words" ? .album : .world)
            model.showWords = target == "words"
            return model
        }
        if target.hasPrefix("english") || target == "knock" { // 用画好的五张玩；englishtrex 玩霸王龙
            let first = target.count > 7 ? String(target.dropFirst(7)) : "cat"
            for id in AppModel.gang.filter({ $0 != first }) + (target == "knock" ? [] : [first]) {
                model.start(Page.find(id))
                guard let engine = model.engine else { continue }
                colour(engine)
                model.finish()
                model.overlay = nil
            }
            model.speechOn = true // 朗读开着才能玩；模拟器里听不到没关系
            if target == "knock" {
                model.go(.home)
                UserDefaults(suiteName: "demo")?.removeObject(forKey: "knocked")
                model.knockIfDue(now: Date().addingTimeInterval(86400))
            } else {
                model.playFinished()
            }
            return model
        }
        if target == "parent" {
            model.overlay = .parent
            return model
        }
        if target == "play" { // 一直循环，方便截图看动作
            model.start(Page.find(args.string(forKey: "demoPage") ?? "trex"))
            if let engine = model.engine {
                engine.color = "#bfe6ff"
                engine.fill(at: CGPoint(x: 790, y: 300))
                colour(engine)
            }
            model.finish()
            model.stage?.loops = true
            return model
        }
        if target == "pages" || target == "photo" {
            Task {
                for id in ["rocket", "bear"] { _ = await model.library.add(snapshot(of: Page.find(id))) }
                if target == "pages" {
                    model.overlay = .pages
                } else if let page = model.library.pages.first {
                    model.start(page)
                    if let engine = model.engine { paint(engine) }
                }
            }
            return model
        }
        model.start(Page.find("cat"))
        if let engine = model.engine { paint(engine) }
        switch target {
        case "done": model.finish()
        case "rest": model.overlay = .rest
        case "magic": // 每种魔法笔画一笔，再打开选笔的面板
            model.start(Page.find("blank"))
            guard let engine = model.engine else { break }
            for (i, kind) in MagicKind.allCases.enumerated() {
                engine.magic = kind
                let x: CGFloat = i.isMultiple(of: 2) ? 60 : 440, y = 70 + CGFloat(i / 2) * 115
                line(engine, .magic, ["#ff3b30", "#0a84ff", "#ff3b30", "#ff8fa3", "#ffd60a", "#a259e6", "#0a84ff", "#ff9f0a"][i],
                     [CGPoint(x: x, y: y), CGPoint(x: x + 150, y: y + 35), CGPoint(x: x + 300, y: y)])
            }
            model.pick(color: "#ff8fa3")
            model.pick(tool: .magic)
            model.pick(magic: .flower)
            model.pick(tool: .magic)
        case "trace", "traced": // 描到一半；描完变成画，再涂两块颜色
            model.start(Page.find("t-snail"))
            model.pick(color: "#0a84ff")
            guard let engine = model.engine, let points = engine.guide?.strokes.first else { break }
            let end = target == "trace" ? points.count * 3 / 5 : points.count
            for (a, b) in zip(points, points.prefix(end).dropFirst()) { engine.follow(from: a, to: b) }
            if target == "traced" {
                model.traced(.allDone)
                fill(engine, "#34c759", [CGPoint(x: 560, y: 460)])
                fill(engine, "#ffd60a", [CGPoint(x: 590, y: 310)])
            }
        case "tracing":
            model.go(.home)
            model.category = .named("trace")
        case "replay": // 回放到一半
            model.finish()
            model.toggleReplay()
        case "mirror": // 打开对称画，只在左边画
            model.start(Page.find("butterfly"))
            model.toggleMirror()
            guard let engine = model.engine else { break }
            fill(engine, "#ff8fa3", [CGPoint(x: 250, y: 180)])
            fill(engine, "#5ac8fa", [CGPoint(x: 270, y: 420)])
            engine.magic = .flower
            line(engine, .magic, "#a259e6", [CGPoint(x: 60, y: 560), CGPoint(x: 160, y: 500), CGPoint(x: 330, y: 560)])
            engine.magic = .bead
            line(engine, .magic, "#ff9f0a", [CGPoint(x: 60, y: 60), CGPoint(x: 200, y: 40), CGPoint(x: 350, y: 60)])
        case "back": // 画完靠后的一张回图库，应该停在它旁边
            model.start(PageCategory.named("dino").pages(mine: []).last ?? Page.find("trex"))
            model.category = .named("dino")
            model.go(.home)
        case "album": model.go(.album)
        case "dino":
            model.go(.home)
            model.category = .named("dino")
        case "progress", "again":
            model.finish()
            model.overlay = nil
            for (id, count) in [("trex", 12), ("trike", 30), ("stego", 5)] {
                model.start(Page.find(id))
                guard let engine = model.engine else { continue }
                for i in 0..<count { // 在画纸上均匀点一些位置
                    engine.color = PaintColor.all[i % 9].hex
                    engine.fill(at: CGPoint(x: 90 + (i * 137) % 640, y: 130 + (i * 89) % 380))
                }
                if id == "trike" { model.finish() }
                model.overlay = nil
                model.go(.home)
            }
            model.category = .named(target == "again" ? "all" : "dino")
            if target == "again" { model.tap(Page.find("cat")) }
        case "space", "house", "world", "ultraman", "kaiju", "sea", "fairy", "hanzi":
            model.go(.home)
            model.category = .named(target)
        case "stickers":
            for (i, kind) in StickerKind.all.prefix(6).enumerated() {
                engine(model, sticks: kind.id, color: ColorBox.all[1].colors[i + 5].hex,
                       at: CGPoint(x: 90 + CGFloat(i) * 120, y: i.isMultiple(of: 2) ? 70 : 170))
            }
            model.pick(colorBox: 1)
            model.pick(color: "#ff6fae")
            model.pick(tool: .star)
        case "scene": model.start(Page.find("trex"))
        default: model.pick(color: "#34c759")
        }
        return model
    }

    /// 每一块都涂上颜色。
    static func colour(_ engine: PaperEngine) {
        for (i, region) in engine.page.regions.enumerated() {
            engine.color = PaintColor.all[(i * 3 + 1) % 10].hex
            let box = region.boundingBoxOfPath
            engine.fill(at: CGPoint(x: box.midX, y: box.midY))
        }
    }

    private static func engine(_ model: AppModel, sticks kind: String, color: String, at p: CGPoint) {
        guard let engine = model.engine else { return }
        engine.tool = .star
        engine.stickerKind = kind
        engine.color = color
        engine.begin(at: p)
        engine.end()
    }

    /// 模拟用相机拍一张纸上的线稿：发黄的纸，一角有阴影。
    static func snapshot(of page: Page) -> UIImage {
        let size = CGSize(width: 1200, height: 900), box = CGRect(origin: .zero, size: size)
        return UIGraphicsImageRenderer(size: size).image { context in
            UIColor(red: 0.93, green: 0.9, blue: 0.82, alpha: 1).setFill()
            context.fill(box)
            if let lines = Paper.makeContext(scale: 1.5) {
                Paper.drawLines(page, in: lines, scale: 1.5, width: 6)
                lines.makeImage().map { UIImage(cgImage: $0).draw(in: box) }
            }
            let colors = [UIColor.black.withAlphaComponent(0.45).cgColor, UIColor.clear.cgColor] as CFArray
            if let shade = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 1]) {
                context.cgContext.drawLinearGradient(shade, start: CGPoint(x: 1200, y: 900), end: CGPoint(x: 300, y: 200), options: [])
            }
        }
    }

    /// 给小猫涂色，每种工具都用一遍。
    static func paint(_ engine: PaperEngine) {
        fill(engine, "#ff9f0a", [CGPoint(x: 400, y: 230), CGPoint(x: 270, y: 140), CGPoint(x: 530, y: 140)])
        fill(engine, "#ff8fa3", [CGPoint(x: 285, y: 385), CGPoint(x: 515, y: 385), CGPoint(x: 300, y: 160),
                                 CGPoint(x: 498, y: 160), CGPoint(x: 400, y: 362)])
        line(engine, .star, "#ffd60a", [CGPoint(x: 90, y: 480), CGPoint(x: 230, y: 560)])
        line(engine, .magic, "#ff3b30", [CGPoint(x: 640, y: 90), CGPoint(x: 700, y: 130),
                                           CGPoint(x: 690, y: 190), CGPoint(x: 750, y: 240)])
        line(engine, .crayon, "#34c759", [CGPoint(x: 335, y: 490), CGPoint(x: 385, y: 505), CGPoint(x: 335, y: 520)])
        line(engine, .pen, "#0a84ff", [CGPoint(x: 80, y: 120), CGPoint(x: 140, y: 70), CGPoint(x: 200, y: 130)])
        engine.tool = .fill
    }

    static func fill(_ engine: PaperEngine, _ color: String, _ points: [CGPoint]) {
        engine.color = color
        for p in points { engine.fill(at: p) }
    }

    static func line(_ engine: PaperEngine, _ tool: Tool, _ color: String, _ points: [CGPoint]) {
        engine.tool = tool
        engine.color = color
        engine.begin(at: points[0])
        for (a, b) in zip(points, points.dropFirst()) {
            for i in 1...12 {
                let t = CGFloat(i) / 12
                engine.move(to: CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t))
            }
        }
        engine.end()
    }
}
