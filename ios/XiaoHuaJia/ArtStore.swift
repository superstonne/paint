import UIKit

struct Art: Codable, Identifiable, Equatable {
    let id: String
    let page: String
    var fills: [String: String]
    var hasBrush: Bool
    var updated: Date
}

/// 作品存在 App 自己的文件夹里，每张一个目录：art.json、brush.png、thumb.jpg。
@MainActor
final class ArtStore: ObservableObject {
    @Published private(set) var arts: [Art] = []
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
    }

    private func folder(_ id: String) -> URL { root.appendingPathComponent(id, isDirectory: true) }

    /// 截图在主线程做，压缩和写盘放到后台。没动过的画纸不存。
    func save(_ engine: PaperEngine) {
        let known = arts.contains { $0.id == engine.artID }
        guard !engine.isDrawing, known || !engine.isBlank else { return }
        let art = Art(id: engine.artID, page: engine.page.id, fills: engine.fills,
                      hasBrush: engine.hasBrush, updated: Date())
        let brush = engine.brushImage(), thumb = engine.composed(scale: 0.8), folder = folder(art.id)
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
                try JSONEncoder().encode(art).write(to: folder.appendingPathComponent("art.json"), options: .atomic)
            } catch {
                NSLog("保存作品失败：\(error)")
                return
            }
            DispatchQueue.main.async {
                // 写盘期间画册可能已被清空
                guard FileManager.default.fileExists(atPath: folder.path) else { return }
                self.arts.removeAll { $0.id == art.id }
                self.arts.insert(art, at: 0)
            }
        }
    }

    /// 等后台写完，App 退到后台前调用。
    func flush() { queue.sync {} }

    func open(_ art: Art, history: UndoHistory? = nil) -> PaperEngine {
        flush()
        let brush = art.hasBrush
            ? UIImage(contentsOfFile: folder(art.id).appendingPathComponent("brush.png").path)?.cgImage : nil
        return PaperEngine(artID: art.id, page: .find(art.page), fills: art.fills, brushImage: brush, history: history)
    }

    func thumbnail(_ art: Art) -> UIImage? {
        UIImage(contentsOfFile: folder(art.id).appendingPathComponent("thumb.jpg").path)
    }

    func removeAll() {
        flush()
        for art in arts { try? FileManager.default.removeItem(at: folder(art.id)) }
        arts = []
    }
}
