import SwiftUI
import WebKit

/// 听故事：把故事书铺满屏幕。
struct StoryView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.unit) private var u
    @State private var isReady = false

    var body: some View {
        ZStack(alignment: .topLeading) {
            Color.hex("#efe6d6")
            StoryHost(isResting: model.overlay != nil, mute: .init(sound: !model.soundOn, speech: !model.speechOn),
                      language: model.language, isNight: model.theme.isNight,
                      onReady: { isReady = true }, onExit: { model.go(.home) })
            if !isReady { // 还没打开时也能退出去，不会卡在空白页
                ProgressView().scaleEffect(2).frame(maxWidth: .infinity, maxHeight: .infinity)
                BackButton().padding(24 * u)
            }
        }
    }
}

struct StoryHost: UIViewRepresentable {
    /// 休息提醒弹出来时，故事也停下。
    let isResting: Bool
    let mute: StoryPage.Mute
    let language: LanguageSetting
    let isNight: Bool
    let onReady: () -> Void
    let onExit: () -> Void

    func makeUIView(context: Context) -> StoryPage {
        let page = StoryPage(mute: mute, language: language, isNight: isNight, onExit: onExit)
        page.onReady = onReady
        return page
    }

    func updateUIView(_ page: StoryPage, context: Context) {
        page.onExit = onExit
        page.onReady = onReady
        page.isResting = isResting
    }

    static func dismantleUIView(_ page: StoryPage, coordinator: ()) { page.close() }
}

/// 装着故事书的网页。只打开故事文件夹里的文件，别的地址一律不去。
final class StoryPage: UIView, WKNavigationDelegate, WKScriptMessageHandler {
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
        didSet { if isResting != oldValue { web.evaluateJavaScript("window.nap&&nap(\(isResting))") } }
    }
    private let folder: URL
    private let saveFile: URL

    init(folder: URL = StoryPack.current(), saveFile: URL = StoryPack.saveFile, mute: Mute,
         language: LanguageSetting = .chinese, isNight: Bool = false, onExit: @escaping () -> Void) {
        self.folder = folder
        self.saveFile = saveFile
        self.onExit = onExit
        let setup = WKWebViewConfiguration()
        setup.websiteDataStore = .nonPersistent() // 存档由 App 管
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.allowsInlineMediaPlayback = true
        // 网页开始运行前，先把上次的存档、静音、语言和白天黑夜给它
        setup.userContentController.addUserScript(WKUserScript(
            source: "window.SAVED=\(Self.quoted(StoryPack.saved(at: saveFile)));window.MUTE=\(Self.json(mute));"
                + "window.LANG='\(language.rawValue)';window.LOOK='\(isNight ? "night" : "day")';",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: setup)
        super.init(frame: .zero)
        web.configuration.userContentController.add(Relay(self), name: "story")
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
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
        web.evaluateJavaScript("window.nap&&nap(true);window.speechSynthesis&&speechSynthesis.cancel()")
        web.configuration.userContentController.removeScriptMessageHandler(forName: "story")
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
        if let text = body["save"] as? String { StoryPack.save(text, to: saveFile) }
        if body["exit"] as? Bool == true { onExit() }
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

    /// 内存紧张时系统会关掉网页，重新打开；涂过的都存着。
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        openCount = 0
        open()
    }

    /// 网页控制器会一直抓着接收消息的对象，中间隔一层，页面才能正常释放。
    private final class Relay: NSObject, WKScriptMessageHandler {
        weak var page: StoryPage?
        init(_ page: StoryPage) { self.page = page }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            page?.userContentController(controller, didReceive: message)
        }
    }
}
