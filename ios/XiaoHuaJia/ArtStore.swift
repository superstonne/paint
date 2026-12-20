import UIKit

struct Art: Codable, Identifiable, Equatable {
    let id: String
    let page: String
    var fills: [String: String]
    var hasBrush: Bool
    var updated: Date
    // 后加的几项，旧作品里没有
    var painted: [String]?
    var isDone: Bool?
    var stickers: [Sticker]?
    var traced: Bool?

    var isBlank: Bool { fills.isEmpty && !hasBrush && (stickers ?? []).isEmpty && traced != true }
}

/// 一张画纸画到哪了，图库里用来显示。
struct PageProgress: Equatable {
    /// 最近画的那张。
    let latest: Art
    /// 碰过的色块占比，0 到 1。
    let fraction: Double
    /// 点过“画好了”。只要有一张画好过就算。
    let isDone: Bool
}

/// 作品存在 App 自己的文件夹里，每张一个目录：art.json、brush.png、thumb.jpg。
@MainActor
final class ArtStore: ObservableObject {
    @Published private(set) var arts: [Art] = [] {
        didSet { progress = Self.progress(of: arts) }
    }
    // 只引用原作，续画、清空和重新安装内容不产生第二套作品数据。
    var completed: [Art] { arts.filter { $0.isDone == true && !$0.isBlank } }

    var vocabulary: [Art] {
        Meadow.uniqueWords(completed) { EnglishPack.word($0.page) }
    }

    /// 按画纸编号查进度，没画过的不在里面。空白画纸不算。
    private(set) var progress: [String: PageProgress] = [:]
    /// 还没写完盘的缩略图。
    private var fresh: [String: UIImage] = [:]
    private let root: URL
    private let queue = DispatchQueue(label: "art-store")

    init(root: URL? = nil) {
        self.root = root ?? FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Artworks", isDirectory: true)
        try? FileManager.default.createDirectory(at: self.root, withIntermediateDirectories: true)
        let folders = (try? FileManager.default.contentsOfDirectory(at: self.root, includingPropertiesForKeys: nil)) ?? []
        arts = folders.compactMap { folder in
            guard let data = try? Data(contentsOf: folder.appendingPathComponent("art.json")) else { return nil }
            return try? JSONDecoder().decode(Art.self, from: data)
        }
        .sorted { $0.updated > $1.updated }
        progress = Self.progress(of: arts)
    }

    private static func progress(of arts: [Art]) -> [String: PageProgress] {
        var result: [String: PageProgress] = [:]
        for (id, group) in Dictionary(grouping: arts.filter { $0.page != "blank" && !$0.isBlank }, by: \.page) {
            guard let latest = group.max(by: { $0.updated < $1.updated }) else { continue }
            let painted = Set(latest.painted ?? Array(latest.fills.keys)).subtracting(["bg"])
            let total = max(1, Page.find(id).regionCount)
            result[id] = PageProgress(latest: latest, fraction: min(1, Double(painted.count) / Double(total)),
                                      isDone: group.contains { $0.isDone == true })
        }
        return result
    }

    private func folder(_ id: String) -> URL { root.appendingPathComponent(id, isDirectory: true) }

    /// 截图在主线程做，压缩和写盘放到后台。没动过的画纸不存。
    func save(_ engine: PaperEngine) {
        let known = arts.contains { $0.id == engine.artID }
        guard !engine.isDrawing, known || !engine.isBlank else { return }
        let art = Art(id: engine.artID, page: engine.page.id, fills: engine.fills,
                      hasBrush: engine.hasBrush, updated: Date(),
                      painted: engine.painted.sorted(), isDone: engine.isDone,
                      stickers: engine.stickers, traced: engine.isTraced ? true : nil)
        let brush = engine.brushImage(), thumb = engine.composed(scale: 0.8), folder = folder(art.id), log = engine.log
        // 先更新列表，图库马上就能看到；写盘在后台慢慢来
        fresh[art.id] = thumb
        arts = [art] + arts.filter { $0.id != art.id }
        queue.async {
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let brushFile = folder.appendingPathComponent("brush.png")
                if let brush, let data = UIImage(cgImage: brush).pngData() {
                    try data.write(to: brushFile, options: .atomic)
                } else {
                    try? FileManager.default.removeItem(at: brushFile)
                }
                try thumb?.jpegData(compressionQuality: 0.85)?
                    .write(to: folder.appendingPathComponent("thumb.jpg"), options: .atomic)
                if let log { try JSONEncoder().encode(log).write(to: folder.appendingPathComponent("log.json"), options: .atomic) }
                try JSONEncoder().encode(art).write(to: folder.appendingPathComponent("art.json"), options: .atomic)
            } catch {
                NSLog("保存作品失败：\(error)")
                return
            }
            DispatchQueue.main.async {
                // 之后又存过一次的话，留着更新的那张
                if self.fresh[art.id] === thumb { self.fresh[art.id] = nil }
            }
        }
    }

    /// 画纸更新后重新算一遍进度。
    func refreshProgress() { arts = arts }

    /// 等后台写完，App 退到后台前调用。
    func flush() { queue.sync {} }

    func open(_ art: Art, history: UndoHistory? = nil) -> PaperEngine {
        flush()
        let brush = art.hasBrush
            ? UIImage(contentsOfFile: folder(art.id).appendingPathComponent("brush.png").path)?.cgImage : nil
        let log = (try? Data(contentsOf: folder(art.id).appendingPathComponent("log.json")))
            .flatMap { try? JSONDecoder().decode([DrawStep].self, from: $0) }
        return PaperEngine(artID: art.id, page: .find(art.page), fills: art.fills, brushImage: brush, history: history,
                           painted: art.painted ?? Array(art.fills.keys), isDone: art.isDone ?? false,
                           stickers: art.stickers ?? [], isTraced: true, log: log) // 能存下来的都是描完的
    }

    func thumbnail(_ art: Art) -> UIImage? {
        fresh[art.id] ?? UIImage(contentsOfFile: folder(art.id).appendingPathComponent("thumb.jpg").path)
    }

    func removeAll() {
        flush()
        for art in arts { try? FileManager.default.removeItem(at: folder(art.id)) }
        fresh = [:]
        arts = []
    }
}
