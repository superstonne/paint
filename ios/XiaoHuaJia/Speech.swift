import AVFoundation
import UIKit

/// 朗读。每一句都是提前配好的真人般的声音，由 tools/voice.py 生成，不联网，也不用系统朗读。
/// iPad 静音时不出声，和提示音一样。
@MainActor
final class Speech: NSObject, AVAudioPlayerDelegate {
    /// 固定的几句。只说要干什么，怎么做由画面提示。
    enum Line: String, CaseIterable {
        case good1 = "画好啦，真漂亮！"
        case good2 = "画好啦，你真棒！"
        case good3 = "画好啦，太好看了！"
        case good4 = "画好啦，颜色选得真好！"
        case good5 = "画好啦，好厉害呀！"
        case good6 = "画好啦，我好喜欢！"
        case again = "接着画，还是画张新的？"
        case trace = "跟着小球描一描！"
        case unfinished = "还没描完呢！"
        case traced = "描好啦！来涂颜色吧！"
        case replay = "看，你是这样画的！"
        case mirrorOn = "对称画！"
        case mirrorOff = "对称画关掉啦！"
        case speechOn = "我来念给你听！"
        case newPages = "新画纸来啦！"
        case updated = "更新好啦！"
        case mine = "我的画"
        case play = "来和它玩！"
    }

    var enabled = true {
        didSet { if !enabled { stop() } }
    }
    /// 最近一次念的内容，测试用。
    private(set) var last: String?
    private var waiting: [URL] = []
    private var player: AVAudioPlayer?

    /// 马上念，几段接着念。上一句没念完就打断，孩子连着点时只听到最后一个。
    func say(_ parts: String...) {
        let parts = parts.filter { !$0.isEmpty }
        guard enabled, !parts.isEmpty else { return }
        last = parts.joined()
        stop()
        guard !UIAccessibility.isVoiceOverRunning else { return }
        waiting = parts.compactMap { VoicePack.clip(for: $0) }
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: .mixWithOthers)
        playNext()
    }

    func say(_ line: Line) { say(line.rawValue) }

    /// 英文词在声音清单里前面带 en:，免得和中文混在一起。
    static func english(_ word: String?) -> String { word.map { "en:" + $0 } ?? "" }

    /// 听音找画用的整句，配音和英语游戏里是同一批：Where is the cat? / It's a cat! / 小猫在哪儿？
    /// 还没配过的新词只念单词，不会没声音。
    static func whereIs(_ word: String) -> String { sentence("en:find-", word) }
    static func itIs(_ word: String) -> String { sentence("en:its-", word) }
    static func whereIsInChinese(_ word: String) -> String { sentence("zh:find-", word) }

    private static func sentence(_ kind: String, _ word: String) -> String {
        let line = kind + word.replacingOccurrences(of: " ", with: "-")
        return VoicePack.clip(for: line) == nil ? english(word) : line
    }

    /// 马上安静，要换别的来说话了。
    func hush() { stop() }

    private func stop() {
        waiting = []
        player?.delegate = nil
        player?.stop()
        player = nil
    }

    private func playNext() {
        while !waiting.isEmpty {
            guard let next = try? AVAudioPlayer(contentsOf: waiting.removeFirst()) else { continue }
            next.delegate = self
            player = next
            if next.play() { return }
        }
        player = nil
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor [weak self] in
            guard let self, self.player != nil else { return }
            self.playNext()
        }
    }

    static let numbers = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"]
    private static let praises: [Line] = [.good1, .good2, .good3, .good4, .good5, .good6]

    func praise(_ page: Page, then line: Line? = nil) {
        let word = (Self.praises.randomElement() ?? .good1).rawValue
        say(page.id == "blank" ? "" : page.spokenName, word, line?.rawValue ?? "")
    }
}

extension Page {
    /// 念出来的名字。“1 一只霸王龙”只念“一只霸王龙”，“中国 长城”中间停一下。
    /// 自己加的图名字不固定，统一念“我的画”。
    var spokenName: String {
        if id.hasPrefix("my-") { return Speech.Line.mine.rawValue }
        if id == "bary" { return "众爪龙" } // 重爪龙的“重”容易念成重复的“重”
        let words = name.split(separator: " ")
        if words.count > 1, Int(words[0]) != nil { return words.dropFirst().joined() }
        return words.count > 1 ? words.joined(separator: "，") : name
    }
}

/// 配好的声音：App 自带一份，从网上取来的新画纸也会带上新的。
enum VoicePack {
    struct Clip: Codable, Equatable {
        let file: String
        let size: Int
    }

    static let bundledFolder = (Bundle.main.resourceURL ?? URL(fileURLWithPath: "/")).appendingPathComponent("voices", isDirectory: true)
    static var syncedFolder: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("voices", isDirectory: true)
    }
    static let bundled = index(in: bundledFolder)
    private static var synced = index(in: syncedFolder)

    private static func index(in folder: URL) -> [String: Clip] {
        guard let data = try? Data(contentsOf: folder.appendingPathComponent("voices.json")) else { return [:] }
        return (try? JSONDecoder().decode([String: Clip].self, from: data)) ?? [:]
    }

    static func clip(for text: String) -> URL? {
        for (index, folder) in [(synced, syncedFolder), (bundled, bundledFolder)] {
            guard let clip = index[text] else { continue }
            let file = folder.appendingPathComponent(clip.file)
            if FileManager.default.fileExists(atPath: file.path) { return file }
        }
        return nil
    }

    /// 取回这里还没有的声音。取到一半断了，已经取好的留着，下次接着取。
    static func fetch(_ fetch: ContentSync.Fetch, to folder: URL = syncedFolder) async throws -> Int {
        let list = try JSONDecoder().decode([String: Clip].self, from: await fetch("/voices.json"))
        var have = index(in: folder)
        let missing = list.filter { bundled[$0.key] != $0.value && have[$0.key] != $0.value }
        guard !missing.isEmpty else { return 0 }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for (text, clip) in missing.sorted(by: { $0.key < $1.key }) {
            guard clip.file.range(of: "^[0-9a-f]{16}\\.mp3$", options: .regularExpression) != nil else {
                throw ContentStore.Problem.broken("声音的清单不对")
            }
            let data = try await fetch("/voices/\(clip.file)")
            guard data.count == clip.size else { throw ContentStore.Problem.broken("声音没有传完整") }
            try data.write(to: folder.appendingPathComponent(clip.file), options: .atomic)
            have[text] = clip
            try JSONEncoder().encode(have).write(to: folder.appendingPathComponent("voices.json"), options: .atomic)
        }
        if folder == syncedFolder { // 孩子点东西时主线程正在读，换也在主线程换
            let done = have
            await MainActor.run { synced = done }
        }
        return missing.count
    }
}
