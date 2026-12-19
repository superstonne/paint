import UIKit

/// 解析 tools/export-pages.js 输出的路径：只含绝对坐标的 M L Q C Z，用空格分隔。
enum PathParser {
    static func parse(_ text: String) -> CGPath {
        let path = CGMutablePath()
        let tokens = text.split(separator: " ")
        var i = 0
        func point() -> CGPoint {
            guard i + 1 < tokens.count, let x = Double(tokens[i]), let y = Double(tokens[i + 1]) else {
                i += 2
                return .zero
            }
            i += 2
            return CGPoint(x: x, y: y)
        }
        while i < tokens.count {
            let command = tokens[i]
            i += 1
            switch command {
            case "M":
                path.move(to: point())
            case "L":
                path.addLine(to: point())
            case "Q":
                let control = point()
                let end = point()
                path.addQuadCurve(to: end, control: control)
            case "C":
                let c1 = point()
                let c2 = point()
                let end = point()
                path.addCurve(to: end, control1: c1, control2: c2)
            case "Z":
                path.closeSubpath()
            default:
                assertionFailure("不认识的路径命令 \(command)")
            }
        }
        return path
    }
}

/// 一张画纸。内置矢量页由形状拼成，regions 从后往前叠；图片页（内置光栅或家长导入）存在 folder 里。
final class Page: Identifiable {
    let id: String
    let name: String
    let category: String
    let regions: [CGPath]
    let lines: CGPath
    let ink: CGPath
    /// 画好后怎么动，以及哪些块是背景、主角、前景。由 tools/parts.js 分好。
    let kind: String
    let parts: [Part]
    private let folder: URL?
    private let sourceImage: URL?
    private var cachedTrace: TracedArt?

    struct Part {
        let role: String
        let regions: [Int]
        let lines, ink: CGPath
    }

    private struct Raw: Decodable {
        struct Part: Decodable {
            let role: String
            let regions: [Int]
            let lines, ink: String
        }
        let id, name, cat, kind: String
        let regions: [String]
        let lines, ink: String
        let parts: [Part]
    }

    private struct RasterRaw: Decodable {
        let id, name, cat, image: String
        let regions: Int?
    }

    private init(_ raw: Raw) {
        id = raw.id
        name = raw.name
        category = raw.cat
        regions = raw.regions.map(PathParser.parse)
        lines = PathParser.parse(raw.lines)
        ink = PathParser.parse(raw.ink)
        kind = raw.kind
        parts = raw.parts.map {
            Part(role: $0.role, regions: $0.regions, lines: PathParser.parse($0.lines), ink: PathParser.parse($0.ink))
        }
        folder = nil
        sourceImage = nil
    }

    init(id: String, name: String, folder: URL, regionCount: Int, category: String = PageCategory.mine.rawValue, sourceImage: URL? = nil) {
        importedRegions = regionCount
        self.id = id
        self.name = name
        self.folder = folder
        self.category = category
        self.sourceImage = sourceImage
        regions = []
        lines = CGMutablePath()
        ink = CGMutablePath()
        kind = "bounce"
        parts = []
    }

    /// 能填色的块数，用来算进度。图片画纸在导入时数好。
    var regionCount: Int { folder == nil ? regions.count : importedRegions }
    private var importedRegions = 1

    /// 图片画纸的线条和分块，打开时才读。内置矢量画纸返回 nil。
    func loadTrace() -> TracedArt? {
        if let cachedTrace { return cachedTrace }
        if let folder, let art = TracedArt.read(from: folder) {
            cachedTrace = art
            importedRegions = art.regionCount
            return art
        }
        if let cache = Self.traceCache(for: id), let art = TracedArt.read(from: cache) {
            cachedTrace = art
            importedRegions = art.regionCount
            return art
        }
        // 还没预计算时，用源 PNG 现场描线，结果缓存在临时目录，下次打开就快了。
        guard let sourceImage, let image = UIImage(contentsOfFile: sourceImage.path),
              let art = TracedArt.trace(image) else { return nil }
        cachedTrace = art
        importedRegions = art.regionCount
        if let cache = Self.traceCache(for: id) { try? art.write(to: cache) }
        return art
    }

    private static func traceCache(for id: String) -> URL? {
        FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first?
            .appendingPathComponent("RasterPages", isDirectory: true)
            .appendingPathComponent(id, isDirectory: true)
    }

    static let all: [Page] = {
        guard let url = Bundle.main.url(forResource: "pages", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let raw = try? JSONDecoder().decode([Raw].self, from: data)
        else { fatalError("缺少 pages.json") }
        return raw.map(Page.init)
    }()

    /// 内置光栅画纸。加页只需往 Resources/raster 放 PNG，并在 raster-pages.json 写一条。
    static let bundled: [Page] = {
        guard let url = Bundle.main.url(forResource: "raster-pages", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let raw = try? JSONDecoder().decode([RasterRaw].self, from: data),
              let root = Bundle.main.resourceURL?.appendingPathComponent("raster", isDirectory: true)
        else { return [] }
        return raw.map { item in
            let folder = root.appendingPathComponent(item.id, isDirectory: true)
            let cached = traceCache(for: item.id)
            let ready = FileManager.default.fileExists(atPath: folder.appendingPathComponent("labels.bin").path)
                ? folder : (cached ?? folder)
            return Page(id: item.id, name: item.name, folder: ready, regionCount: item.regions ?? 1,
                        category: item.cat, sourceImage: root.appendingPathComponent(item.image))
        }
    }()

    /// 家长加的画纸，包括已经从图库里藏起来、但画册里还在用的。
    @MainActor static var imported: [Page] = []

    @MainActor static func find(_ id: String) -> Page {
        all.first { $0.id == id } ?? bundled.first { $0.id == id } ?? imported.first { $0.id == id } ?? all[0]
    }

    /// 手指落在最上面的哪一块；落在背景上返回 nil。
    func hit(_ p: CGPoint) -> Int? {
        regions.lastIndex { $0.contains(p, using: .winding) }
    }

    /// 首页卡片用的缩略图，线条比画纸上粗一些。
    @MainActor lazy var thumbnail: UIImage? = {
        guard let context = Paper.makeContext(scale: 0.55) else { return nil } // 画纸有几十张，小一点省内存
        if folder != nil {
            let linesURL = folder?.appendingPathComponent("lines.png")
            let cached = Self.traceCache(for: id)?.appendingPathComponent("lines.png")
            let path: String?
            if let linesURL, FileManager.default.fileExists(atPath: linesURL.path) {
                path = linesURL.path
            } else if let cached, FileManager.default.fileExists(atPath: cached.path) {
                path = cached.path
            } else {
                path = nil
            }
            let lines = path.flatMap { UIImage(contentsOfFile: $0)?.cgImage } ?? loadTrace()?.lines
            guard let lines else { return nil }
            context.interpolationQuality = .high
            context.draw(lines, in: Paper.bounds(context))
        } else {
            Paper.drawLines(self, in: context, scale: 0.55, width: 8)
        }
        return context.makeImage().map { UIImage(cgImage: $0) }
    }()
}

enum PageCategory: String, CaseIterable, Identifiable {
    case all, mine, hero, ultraman, kaiju, dino, space, house, world, count, animal, go, nature, food
    var id: String { rawValue }
    var name: String {
        switch self {
        case .all: return "全部"
        case .mine: return "我的图"
        case .hero: return "英雄怪兽"
        case .ultraman: return "奥特曼"
        case .kaiju: return "奥特怪兽"
        case .dino: return "恐龙"
        case .space: return "星球"
        case .house: return "房子"
        case .world: return "世界"
        case .count: return "数一数"
        case .animal: return "动物"
        case .go: return "车和船"
        case .nature: return "大自然"
        case .food: return "好吃的"
        }
    }
    /// 孩子不识字，看图认分类。图案借用贴纸。
    var icon: (sticker: String, color: String) {
        switch self {
        case .all: return ("rainbow", "#ff3b30")
        case .mine: return ("heart", "#ff3b30")
        case .hero: return ("bolt", "#ffd60a")
        case .ultraman: return ("crown", "#ff3b30")
        case .kaiju: return ("mushroom", "#34c759")
        case .dino: return ("dino", "#34c759")
        case .space: return ("rocket", "#0a84ff")
        case .house: return ("house", "#ff9f0a")
        case .world: return ("globe", "#34c759")
        case .count: return ("star", "#ffd60a")
        case .animal: return ("paw", "#a2845e")
        case .go: return ("car", "#ff3b30")
        case .nature: return ("flower", "#ff8fa3")
        case .food: return ("cake", "#ff8fa3")
        }
    }
    /// 空白画纸在每个分类里都排第一。
    func pages(mine: [Page]) -> [Page] {
        let builtIn = (Page.all + Page.bundled).filter { self == .all || $0.category == rawValue || $0.id == "blank" }
        guard self == .all || self == .mine else { return builtIn }
        return Array(builtIn.prefix(1)) + mine + Array(builtIn.dropFirst())
    }
}

struct PaintColor: Identifiable {
    let name: String
    let hex: String
    var id: String { hex }

    /// 打开就看到的那一盒。
    static var all: [PaintColor] { ColorBox.all[0].colors }

    /// 单个字的颜色念成“红色”，“南瓜”这类念成“南瓜色”，孩子才知道说的是颜色。
    static func spokenName(_ hex: String) -> String {
        guard let name = ColorBox.all.lazy.flatMap(\.colors).first(where: { $0.hex == hex })?.name else { return "" }
        return name.hasSuffix("色") ? name : name + "色"
    }
}

/// 一盒 14 种颜色。一次只显示一盒，按钮就不用变小。
struct ColorBox: Identifiable {
    let id: String
    let name: String
    let colors: [PaintColor]

    static let all: [ColorBox] = [
        .init(id: "vivid", name: "鲜艳", colors: [
            .init(name: "红", hex: "#ff3b30"), .init(name: "橙", hex: "#ff9f0a"),
            .init(name: "黄", hex: "#ffd60a"), .init(name: "草绿", hex: "#8fd14f"),
            .init(name: "绿", hex: "#34c759"), .init(name: "天蓝", hex: "#5ac8fa"),
            .init(name: "蓝", hex: "#0a84ff"), .init(name: "紫", hex: "#a259e6"),
            .init(name: "粉", hex: "#ff8fa3"), .init(name: "肤色", hex: "#ffd9b8"),
            .init(name: "棕", hex: "#a2845e"), .init(name: "灰", hex: "#8e8e93"),
            .init(name: "黑", hex: "#1c1c1e"), .init(name: "白", hex: "#ffffff"),
        ]),
        .init(id: "candy", name: "糖果", colors: [
            .init(name: "浅红", hex: "#ffb3ba"), .init(name: "蜜桃", hex: "#ffcba4"),
            .init(name: "奶油黄", hex: "#fff3a3"), .init(name: "嫩绿", hex: "#d4f0a5"),
            .init(name: "薄荷", hex: "#a8e6cf"), .init(name: "冰蓝", hex: "#b5e8f7"),
            .init(name: "雾蓝", hex: "#a9c9ff"), .init(name: "淡紫", hex: "#c9b6f2"),
            .init(name: "泡泡糖", hex: "#f5b8e8"), .init(name: "桃红", hex: "#ff6fae"),
            .init(name: "珊瑚", hex: "#ff7f6b"), .init(name: "湖绿", hex: "#40d0c2"),
            .init(name: "蓝紫", hex: "#7f7bff"), .init(name: "奶茶", hex: "#e4d4c0"),
        ]),
        .init(id: "nature", name: "自然", colors: [
            .init(name: "深红", hex: "#b3261e"), .init(name: "南瓜", hex: "#d9601a"),
            .init(name: "芥末黄", hex: "#e0a800"), .init(name: "橄榄", hex: "#7a8f2a"),
            .init(name: "森林绿", hex: "#1e7a3c"), .init(name: "孔雀绿", hex: "#0f6e78"),
            .init(name: "深蓝", hex: "#1d4e9e"), .init(name: "葡萄紫", hex: "#4b2e83"),
            .init(name: "酒红", hex: "#8e2a5b"), .init(name: "驼色", hex: "#c98f5a"),
            .init(name: "咖啡", hex: "#6b4226"), .init(name: "沙色", hex: "#f2c9a1"),
            .init(name: "深灰", hex: "#4a4a4f"), .init(name: "银灰", hex: "#c9ced6"),
        ]),
    ]
}

extension UIColor {
    convenience init(hex: String) {
        let value = UInt32(hex.dropFirst(), radix: 16) ?? 0
        self.init(red: CGFloat(value >> 16 & 0xff) / 255, green: CGFloat(value >> 8 & 0xff) / 255,
                  blue: CGFloat(value & 0xff) / 255, alpha: 1)
    }
}
