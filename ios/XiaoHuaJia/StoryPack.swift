import CryptoKit
import Foundation

/// 故事书的内容包：一个网页加配音，由 tools/export-stories.js 打好。
/// App 自带一份；从网上取过更新的，就用同步来的那份。都先存到本机再打开，没网也能听。
enum StoryPack {
    struct Manifest: Codable, Equatable {
        struct File: Codable, Equatable {
            let name: String
            let size: Int
            let sha256: String
        }
        let version: Int
        let files: [File]
    }

    static var bundledFolder: URL {
        guard let root = Bundle.main.resourceURL else { fatalError("缺少资源文件夹") }
        return root.appendingPathComponent("stories", isDirectory: true)
    }

    /// 同步来的放这里，每个版本一个目录。
    static var syncedRoot: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("stories", isDirectory: true)
    }

    static func manifest(in folder: URL) -> Manifest? {
        guard let data = try? Data(contentsOf: folder.appendingPathComponent("stories.json")) else { return nil }
        return try? JSONDecoder().decode(Manifest.self, from: data)
    }

    /// 现在该用哪个文件夹：版本最新、文件齐全的那个。
    static func current(synced root: URL = syncedRoot) -> URL {
        let folders = (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        let own = manifest(in: bundledFolder)?.version ?? 0
        let best = folders.compactMap { folder in manifest(in: folder).map { (folder, $0) } }
            .filter { $0.1.version > own && isWhole($0.1, in: $0.0) }
            .max { $0.1.version < $1.1.version }
        return best?.0 ?? bundledFolder
    }

    private static func isWhole(_ manifest: Manifest, in folder: URL) -> Bool {
        manifest.files.allSatisfy { file in
            let path = folder.appendingPathComponent(file.name).path
            return (try? FileManager.default.attributesOfItem(atPath: path)[.size] as? Int) == file.size
        }
    }

    /// 网上的更新就取回来。每个文件都核对，全对了才换上。返回有没有更新。
    static func fetch(_ fetch: ContentSync.Fetch, to root: URL = syncedRoot) async throws -> Bool {
        let data = try await fetch("/stories.json")
        let fresh = try JSONDecoder().decode(Manifest.self, from: data)
        let now = current(synced: root), have = manifest(in: now)
        guard fresh.version > have?.version ?? 0 else { return false }
        guard fresh.files.contains(where: { $0.name == "index.html" }), fresh.files.allSatisfy({ isPlain($0.name) }) else {
            throw ContentStore.Problem.broken("故事的清单不对")
        }
        let files = FileManager.default
        let draft = root.appendingPathComponent("draft", isDirectory: true)
        try? files.removeItem(at: draft)
        try files.createDirectory(at: draft, withIntermediateDirectories: true)
        defer { try? files.removeItem(at: draft) }
        for file in fresh.files {
            if have?.files.contains(file) == true { // 没变的不用再传
                try files.copyItem(at: now.appendingPathComponent(file.name), to: draft.appendingPathComponent(file.name))
                continue
            }
            let body = try await fetch("/stories/\(file.name)")
            let hash = SHA256.hash(data: body).map { String(format: "%02x", $0) }.joined()
            guard body.count == file.size, hash == file.sha256 else { throw ContentStore.Problem.broken("故事没有传完整") }
            try body.write(to: draft.appendingPathComponent(file.name))
        }
        try data.write(to: draft.appendingPathComponent("stories.json"))
        let home = root.appendingPathComponent(String(fresh.version), isDirectory: true)
        try? files.removeItem(at: home)
        try files.moveItem(at: draft, to: home)
        for old in (try? files.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        where ![home.lastPathComponent, now.lastPathComponent].contains(old.lastPathComponent) { // 她可能正开着现在这份，下次再删
            try? files.removeItem(at: old)
        }
        return true
    }

    /// 只收小写字母、数字和横线命名的网页文件，不能带路径。
    private static func isPlain(_ name: String) -> Bool {
        name.range(of: "^[a-z0-9-]+\\.(html|js)$", options: .regularExpression) != nil
    }

    // MARK: 她捏的样子和涂的颜色

    static var saveFile: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("story.json")
    }

    /// 没存过，或者存坏了，就从头来。
    static func saved(at file: URL = saveFile) -> String {
        guard let data = try? Data(contentsOf: file), isSave(data), let text = String(data: data, encoding: .utf8) else { return "{}" }
        return text
    }

    static func save(_ text: String, to file: URL = saveFile) {
        let data = Data(text.utf8)
        guard isSave(data) else { return }
        do { try data.write(to: file, options: .atomic) } catch { NSLog("故事存档失败：\(error)") }
    }

    private static func isSave(_ data: Data) -> Bool {
        data.count < 200_000 && (try? JSONSerialization.jsonObject(with: data)) is [String: Any]
    }
}
