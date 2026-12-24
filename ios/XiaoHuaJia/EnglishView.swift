import SwiftUI
import WebKit

/// 她画好的一张画，交给英语游戏。图都是 data: 开头的，网页直接能用。
struct EnglishArt: Encodable, Equatable {
    static let scale: CGFloat = 1.25
    let page: String
    /// 填色和笔迹，没有线条。
    let image: String
    /// 贴在主角身上的贴纸，和贴在别处的。
    var body, scene: String?
    /// 画纸的底色。
    let bg: String

    @MainActor
    init?(_ engine: PaperEngine) {
        guard let paper = Paper.makeContext(scale: Self.scale) else { return nil }
        paper.interpolationQuality = .high
        paper.setFillColor(UIColor(hex: engine.fills["bg"] ?? Paper.white).cgColor)
        paper.fill(Paper.bounds(paper))
        for layer in [engine.fillImage(), engine.brushImage()].compactMap({ $0 }) { paper.draw(layer, in: Paper.bounds(paper)) }
        guard let jpeg = paper.makeImage().flatMap({ UIImage(cgImage: $0).jpegData(compressionQuality: 0.88) }) else { return nil }
        page = engine.page.id
        bg = engine.fills["bg"] ?? Paper.white
        image = "data:image/jpeg;base64," + jpeg.base64EncodedString()
        let regions = engine.page.parts.filter { $0.role != "back" }.flatMap(\.regions).map { engine.page.regions[$0] }
        let stuck = Dictionary(grouping: engine.stickers) { sticker in
            regions.contains { $0.contains(CGPoint(x: sticker.x, y: sticker.y), using: .winding) }
        }
        body = Self.layer(stuck[true])
        scene = Self.layer(stuck[false])
    }

    private static func layer(_ stickers: [Sticker]?) -> String? {
        guard let stickers, !stickers.isEmpty, let context = Paper.makeContext(scale: scale) else { return nil }
        Paper.usePaperSpace(context, scale: scale)
        for sticker in stickers { sticker.draw(in: context) }
        return context.makeImage().flatMap { UIImage(cgImage: $0).pngData() }.map { "data:image/png;base64," + $0.base64EncodedString() }
    }
}

/// 一次要玩的内容。play 是刚涂完，第一张是刚涂的；knock 是以前的画来敲门。
struct Lesson: Equatable {
    enum Start: String { case play, knock }
    let start: Start
    let arts: [EnglishArt]
}

/// 涂好的画活过来，玩英语。
struct EnglishView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.unit) private var u
    @State private var isReady = false

    var body: some View {
        ZStack(alignment: .topLeading) {
            if let lesson = model.lesson {
                EnglishHost(lesson: lesson, isResting: model.overlay != nil, mute: .init(sound: !model.soundOn, speech: !model.speechOn),
                            isNight: model.theme.isNight, onReady: { isReady = true }, onExit: { model.go(model.englishReturn) })
            }
            if !isReady { // 还没打开时也能退出去，不会卡在空白页
                ProgressView().scaleEffect(2).frame(maxWidth: .infinity, maxHeight: .infinity)
                BackButton().padding(24 * u)
            }
        }
    }
}

struct EnglishHost: UIViewRepresentable {
    let lesson: Lesson
    /// 休息提醒弹出来时，游戏也停下。
    let isResting: Bool
    let mute: EnglishPage.Mute
    let isNight: Bool
    let onReady: () -> Void
    let onExit: () -> Void

    func makeUIView(context: Context) -> EnglishPage {
        let page = EnglishPage(lesson: lesson, mute: mute, isNight: isNight, onExit: onExit)
        page.onReady = onReady
        return page
    }

    func updateUIView(_ page: EnglishPage, context: Context) {
        page.onExit = onExit
        page.onReady = onReady
        page.isResting = isResting
    }

    static func dismantleUIView(_ page: EnglishPage, coordinator: ()) { page.close() }
}

/// 装着英语游戏的网页。只打开游戏文件夹里的文件，别的地址一律不去。
final class EnglishPage: UIView, WKNavigationDelegate, WKScriptMessageHandler {
    struct Mute: Codable, Equatable {
        let sound, speech: Bool
    }

    let web: WKWebView
    var onExit: () -> Void
    var onReady: () -> Void = {}
    /// 网页说它打开了。
    private(set) var isReady = false
    private(set) var openCount = 0
    private var watch: Task<Void, Never>?
    var isResting = false {
        didSet {
            guard isResting != oldValue else { return }
            web.evaluateJavaScript("window.nap&&nap(\(isResting))")
            fallback.pause(isResting)
            if isResting { hearing.stop() } // 休息时不开着话筒
        }
    }
    private let folder: URL
    private let saveFile: URL
    /// “说”这一步：网页叫它听、叫它放录音。
    let hearing = Hearing()
    /// 还没配音的句子，网页叫它用系统的声音念。
    let fallback = Fallback()
    private var lastLevel = Date.distantPast

    init(folder: URL = EnglishPack.current(), saveFile: URL = EnglishPack.saveFile, lesson: Lesson, mute: Mute,
         isNight: Bool = false, onExit: @escaping () -> Void) {
        self.folder = folder
        self.saveFile = saveFile
        self.onExit = onExit
        let setup = WKWebViewConfiguration()
        setup.websiteDataStore = .nonPersistent() // 存档由 App 管
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.allowsInlineMediaPlayback = true
        // 网页开始运行前，先把她的画、上次的存档、静音和白天黑夜给它
        setup.userContentController.addUserScript(WKUserScript(
            source: "window.SAVED=\(Self.quoted(EnglishPack.saved(at: saveFile)));window.MUTE=\(Self.json(mute));"
                + "window.ARTS=\(Self.json(lesson.arts));window.START='\(lesson.start.rawValue)';window.LOOK='\(isNight ? "night" : "day")';"
                + "window.HEAR='\(Hearing.isAvailable ? "available" : "no")';window.NATIVE=2;", // 2：会带号回话、会用系统的声音念
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: setup)
        super.init(frame: .zero)
        web.configuration.userContentController.add(Relay(self), name: "english")
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        hearing.onLevel = { [weak self] level in // 话筒跟着她的声音亮，一秒十来次就够
            guard let self, level == 0 || Date().timeIntervalSince(self.lastLevel) > 0.08 else { return }
            self.lastLevel = Date()
            self.web.evaluateJavaScript("window.level&&level(\(String(format: "%.2f", level)))")
        }
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addSubview(web)
        open()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    /// 几秒内没打开就重开，最多试 5 次。
    private func open() {
        isReady = false
        openCount += 1
        web.loadFileURL(folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
        watch?.cancel()
        guard openCount < 5 else { return }
        watch = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 4_000_000_000)
            guard !Task.isCancelled, let self, !self.isReady else { return }
            self.web.stopLoading()
            self.open()
        }
    }

    /// 离开时马上静下来，并断开，免得留在内存里。
    func close() {
        watch?.cancel()
        hearing.stop()
        fallback.stop()
        web.evaluateJavaScript("window.nap&&nap(true)")
        web.configuration.userContentController.removeScriptMessageHandler(forName: "english")
        web.navigationDelegate = nil
    }

    private static func json<T: Encodable>(_ value: T) -> String {
        (try? JSONEncoder().encode(value)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
    }

    /// 变成网页里的字符串。
    private static func quoted(_ text: String) -> String {
        json(text).replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }

    // MARK: 网页说的话

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if let text = body["save"] as? String { EnglishPack.save(text, to: saveFile) }
        if body["exit"] as? Bool == true { onExit() }
        // 每次听都带着网页给的号回话，网页对不上号就不理，迟到的回话不会算到下一次头上
        if let word = body["listen"] as? String {
            let number = body["no"] as? Int ?? 0
            Task { [weak self] in
                guard let self else { return }
                let heard = await self.hearing.listen(for: word) { [weak self] in
                    self?.web.evaluateJavaScript("window.listening&&listening(\(number))")
                }
                let why = heard == nil ? "off" : "" // 不能听：网页就跳过“说”
                _ = try? await self.web.evaluateJavaScript("window.heard&&heard(\(Self.json(heard ?? [])),\(number),'\(why)');1")
            }
        }
        if let text = body["talk"] as? String {
            let number = body["no"] as? Int ?? 0, language = body["lang"] as? String ?? "en-US"
            fallback.say(text, language: language, pitch: (body["pitch"] as? NSNumber)?.floatValue ?? 1) { [weak self] in
                self?.web.evaluateJavaScript("window.talked&&talked(\(number))")
            }
        }
        if body["hushTalk"] as? Bool == true { fallback.stop() }
        if body["hush"] as? Bool == true { hearing.stop() }
        if body["playBack"] as? Bool == true {
            Task { [weak self] in
                guard let self else { return }
                await self.hearing.playBack()
                _ = try? await self.web.evaluateJavaScript("window.played&&played();1")
            }
        }
        if body["ready"] as? Bool == true {
            watch?.cancel()
            isReady = true
            onReady()
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        let target = action.request.url?.standardizedFileURL.path ?? ""
        let isOurs = action.request.url?.isFileURL == true && target.hasPrefix(folder.standardizedFileURL.path + "/")
        return isOurs ? .allow : .cancel
    }

    /// 内存紧张时系统会关掉网页，重新打开；听懂的词都存着。
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        hearing.stop()
        fallback.stop()
        openCount = 0
        open()
    }

    /// 网页控制器会一直抓着接收消息的对象，中间隔一层，页面才能正常释放。
    private final class Relay: NSObject, WKScriptMessageHandler {
        weak var page: EnglishPage?
        init(_ page: EnglishPage) { self.page = page }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            page?.userContentController(controller, didReceive: message)
        }
    }
}
