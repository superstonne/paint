import Foundation

/// 画纸、贴纸和分类，都在 content.json 里，由 tools/export-pages.js 导出。
/// App 自带一份；从网上取过更新的，就用同步来的那份。
enum ContentStore {
    struct Loaded {
        let version: Int
        let categories: [PageCategory]
        let pages: [Page]
        let stickers: [StickerKind]
        /// 后台下架的画纸和分类编号。只是不在图库里显示，孩子画过的照样能打开。
        let hidden: Set<String>
    }

    enum Problem: LocalizedError {
        case broken(String)
        var errorDescription: String? {
            switch self {
            case .broken(let reason): return "画纸文件有问题：\(reason)"
            }
        }
    }

    private struct Head: Decodable {
        let version: Int
        let categories: [PageCategory]
        let hidden: [String]?
    }

    static private(set) var current = load()

    static var syncedFile: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("content.json")
    }

    static let bundledData: Data = {
        guard let url = Bundle.main.url(forResource: "content", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { fatalError("缺少 content.json") }
        return data
    }()

    /// 同步来的文件坏了，或者比 App 自带的旧，就用自带的。
    static func load(synced file: URL = syncedFile) -> Loaded {
        let bundled: Loaded
        do { bundled = try parse(bundledData) } catch { fatalError("自带的画纸读不出来：\(error)") }
        guard let data = try? Data(contentsOf: file), let synced = try? parse(data),
              synced.version > bundled.version else { return bundled }
        return synced
    }

    /// 解析并检查。有一处不对就整份不要，不能让坏画纸把 App 弄崩。
    static func parse(_ data: Data) throws -> Loaded {
        let head = try JSONDecoder().decode(Head.self, from: data)
        let pages = try Page.decode(data), stickers = try StickerKind.decode(data)
        func need(_ ok: Bool, _ reason: String) throws { if !ok { throw Problem.broken(reason) } }
        try need(pages.first?.id == "blank" && pages.count > 1, "没有空白画纸")
        try need(Set(pages.map(\.id)).count == pages.count, "画纸编号重复")
        try need(Set(head.categories.map(\.id)).count == head.categories.count, "分类编号重复")
        try need(["all", "mine"].allSatisfy { id in head.categories.contains { $0.id == id } }, "缺少基本分类")
        try need(stickers.contains { !$0.isIconOnly }, "没有贴纸")
        for category in head.categories {
            try need(stickers.contains { $0.id == category.sticker }, "分类“\(category.name)”没有图标")
        }
        for page in pages where page.id != "blank" {
            try need(!page.regions.isEmpty, "“\(page.name)”没有能涂的地方")
            try need(page.parts.flatMap(\.regions).sorted() == Array(page.regions.indices), "“\(page.name)”分层不对")
        }
        return Loaded(version: head.version, categories: head.categories, pages: pages, stickers: stickers, hidden: Set(head.hidden ?? []))
    }

    static func isShown(_ page: Page) -> Bool {
        page.id == "blank" || !(current.hidden.contains(page.id) || current.hidden.contains(page.category))
    }

    /// 装上同步来的内容，返回新增画纸的编号。不比现在新就返回 nil。
    static func install(_ data: Data, to file: URL = syncedFile) throws -> [String]? {
        guard try JSONDecoder().decode(Head.self, from: data).version > current.version else { return nil } // 没更新就不用细看
        let fresh = try parse(data)
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: file, options: .atomic)
        let known = Set(current.pages.map(\.id))
        current = fresh
        return fresh.pages.filter { !known.contains($0.id) && isShown($0) }.map(\.id)
    }

    /// 测试用：回到 App 自带的内容。
    static func reset() { current = load(synced: URL(fileURLWithPath: "/none")) }
}

/// 画纸分类。图标借用贴纸图案，孩子不识字也能认。
struct PageCategory: Decodable, Identifiable, Equatable {
    let id: String
    let name: String
    let sticker: String
    let color: String

    static var all: PageCategory { named("all") }
    static var mine: PageCategory { named("mine") }

    static func named(_ id: String) -> PageCategory {
        let list = ContentStore.current.categories
        return list.first { $0.id == id } ?? list[0]
    }

    /// 图库里要显示的分类。没有画纸的不显示。
    static func visible(mine: [Page]) -> [PageCategory] {
        let used = Set((Page.all + Page.bundled).filter(ContentStore.isShown).map(\.category))
        return ContentStore.current.categories.filter { $0.id == "all" || (($0.id == "mine") ? !mine.isEmpty : used.contains($0.id)) }
    }

    /// 空白画纸在每个分类里都排第一。
    func pages(mine: [Page]) -> [Page] {
        let builtIn = (Page.all + Page.bundled).filter(ContentStore.isShown).filter { id == "all" || $0.category == id || $0.id == "blank" }
        guard id == "all" || id == "mine" else { return builtIn }
        return Array(builtIn.prefix(1)) + mine + Array(builtIn.dropFirst())
    }
}
