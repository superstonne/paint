import UIKit

enum Tool: String, CaseIterable, Identifiable {
    case fill, pen, crayon, magic, star, eraser
    var id: String { rawValue }
    var name: String {
        switch self {
        case .fill: return "填色"
        case .pen: return "画笔"
        case .crayon: return "蜡笔"
        case .magic: return "魔法笔"
        case .star: return "贴纸"
        case .eraser: return "橡皮"
        }
    }
}

/// 一张正在画的画：填色、笔迹、撤销。和界面无关，可以单独测试。
@MainActor
final class PaperEngine {
    static let scale: CGFloat = 2

    let artID: String
    let page: Page
    private let trace: TracedArt?
    var tool: Tool = .fill
    var color = PaintColor.all[0].hex
    var size: CGFloat = 26
    var stayInside = true
    var stickerKind = StickerKind.all[0].id
    var magic = MagicKind.rainbow
    /// 对称画：画一边，另一边自动出来。
    var isMirrored = false {
        didSet { if isMirrored != oldValue { onMirror?() } }
    }

    private(set) var fills: [String: String]
    private(set) var hasBrush: Bool
    /// 碰过哪些块，填色和画笔都算。
    private(set) var painted: Set<String>
    /// 点过“画好了”。
    var isDone: Bool
    var isDrawing: Bool { stroke != nil }
    /// 贴纸单独放在最上层，不会被线条盖住，也不受“不出线”影响。
    private(set) var stickers: [Sticker]
    var isBlank: Bool { fills.isEmpty && !hasBrush && stickers.isEmpty && !isTraced }
    /// 描线画纸还没描完时有值，这时不能涂色。
    private(set) var guide: TraceGuide?
    /// 虚线已经描完，变成真的画了。
    var isTraced: Bool { !page.trace.isEmpty && guide == nil }

    /// 填色变了；带坐标时从那个点晕开。
    var onFill: ((CGPoint?) -> Void)?
    var onBrush: (() -> Void)?
    var onStickers: (() -> Void)?
    var onMirror: (() -> Void)?
    /// 描线往前走了。
    var onTrace: ((TraceGuide.Progress) -> Void)?
    /// 完成了一次操作，该存了。
    var onEdit: (() -> Void)?

    /// 从空白开始的每一步，回放用。旧作品没有完整记录，是 nil。
    private(set) var log: [DrawStep]?
    /// 正在回放：不记录，也不留撤销。
    var isReplaying = false
    /// 正在画的这一笔走过的点。
    private var path: [Int] = []

    private let brush: CGContext?
    let history: UndoHistory
    private var stroke: Stroke?

    private struct Stroke {
        let key: String
        let before: CGImage?
        let stickersBefore: [Sticker]
        let isMirrored: Bool
        /// 下笔的那一块，和对称的另一边。
        let hit, twinHit: Int?
        /// 图片画纸的范围。
        var mask, twinMask: CGImage?
        /// 这一笔碰过的范围，画纸坐标。
        var touched: CGRect
        var last: CGPoint
        var mid: CGPoint
        var distance: CGFloat = 0
        var sinceStamp: CGFloat = 0
        let seed: UInt32
        var pen, twinPen: MagicPen?
    }

    init(artID: String, page: Page, fills: [String: String] = [:], brushImage: CGImage? = nil,
         history: UndoHistory? = nil,
         painted: [String] = [], isDone: Bool = false, stickers: [Sticker] = [], isTraced: Bool = false,
         log: [DrawStep]? = []) {
        self.log = log
        guide = isTraced ? nil : TraceGuide(page.trace, anyDirection: page.category == "trace" && !page.id.hasPrefix("num"))
        self.stickers = stickers
        self.painted = Set(painted)
        self.isDone = isDone
        self.artID = artID
        self.page = page
        trace = page.loadTrace()
        self.fills = fills
        hasBrush = brushImage != nil
        self.history = history ?? UndoHistory()
        brush = Paper.makeContext(scale: Self.scale)
        if let brushImage, let brush { brush.draw(brushImage, in: Paper.bounds(brush)) }
    }

    // MARK: 图像

    func fillImage() -> CGImage? {
        if let trace { return trace.fillImage(fills) }
        guard let context = Paper.makeContext(scale: Self.scale) else { return nil }
        Paper.drawFills(page, fills: fills, in: context, scale: Self.scale)
        return context.makeImage()
    }

    func brushImage() -> CGImage? { hasBrush || isDrawing ? brush?.makeImage() : nil }

    func lineImage() -> CGImage? {
        if let trace { return trace.lines }
        guard let context = Paper.makeContext(scale: Self.scale) else { return nil }
        Paper.drawLines(page, in: context, scale: Self.scale)
        return context.makeImage()
    }

    func stickerImage() -> CGImage? {
        guard !stickers.isEmpty, let context = Paper.makeContext(scale: Self.scale) else { return nil }
        Paper.usePaperSpace(context, scale: Self.scale)
        for sticker in stickers { sticker.draw(in: context) }
        return context.makeImage()
    }

    /// 合成完整作品。
    func composed(scale: CGFloat) -> UIImage? {
        guard let context = Paper.makeContext(scale: scale) else { return nil }
        context.interpolationQuality = .high
        for image in [fillImage(), brushImage(), lineImage(), stickerImage()].compactMap({ $0 }) {
            context.draw(image, in: Paper.bounds(context))
        }
        return context.makeImage().map { UIImage(cgImage: $0) }
    }

    // MARK: 描线

    /// 手指从 a 移到 b。一小步一小步走，画得快也不会漏。
    func follow(from a: CGPoint, to b: CGPoint) {
        guard guide != nil else { return }
        let steps = max(1, Int(hypot(b.x - a.x, b.y - a.y) / TraceGuide.step))
        var result = TraceGuide.Progress.still
        for i in 1...steps {
            let t = CGFloat(i) / CGFloat(steps)
            let now = guide?.follow(CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t)) ?? .still
            if now == .strokeDone || (now == .moved && result == .still) { result = now }
            if now == .allDone {
                guide = nil
                onTrace?(.allDone)
                onEdit?()
                return
            }
        }
        if result != .still { onTrace?(result) }
    }

    private func hit(_ p: CGPoint) -> Int? { trace?.region(at: p) ?? page.hit(p) }

    // MARK: 填色

    /// 返回是否真的改变了颜色。
    @discardableResult
    func fill(at p: CGPoint) -> Bool {
        guard guide == nil else { return false }
        let changing = keys(at: p, twin: isMirrored).filter { (fills[$0] ?? Paper.white) != color }
        guard !changing.isEmpty else { return false }
        if !isReplaying { history.push(.init(fills: changing.map { ($0, fills[$0]) }, painted: painted)) }
        record(DrawStep(tool: Tool.fill.rawValue, color: color, mirror: isMirrored ? true : nil, path: DrawStep.pack(p, 1)))
        for key in changing {
            painted.insert(key)
            fills[key] = color == Paper.white ? nil : color
            if color == Paper.white, !hasBrush { painted.remove(key) }
        }
        onFill?(p)
        onEdit?()
        return true
    }

    // MARK: 画线

    /// seed 决定魔法笔的随机花样，回放时用同一个就画得一样。
    func begin(at p: CGPoint, width: CGFloat = 1, seed: UInt32 = .random(in: 0...UInt32.max)) {
        guard stroke == nil, guide == nil, tool != .fill, let brush else { return }
        let hit = self.hit(p), twinHit = isMirrored ? self.hit(Self.across(p)) : nil
        stroke = Stroke(key: hit.map(String.init) ?? "bg", before: hasBrush && !isReplaying ? brush.makeImage() : nil,
                        stickersBefore: stickers, isMirrored: isMirrored, hit: hit, twinHit: twinHit,
                        touched: reach(p), last: p, mid: p, seed: seed)
        path = DrawStep.pack(p, width)

        if tool == .star {
            place(at: p)
            return
        }
        if let trace, stayInside, tool != .eraser {
            stroke?.mask = hit.flatMap { trace.mask($0) }
            stroke?.twinMask = twinHit.flatMap { trace.mask($0) }
        }
        brush.saveGState()
        // 只画一边时，整笔共用一个范围；对称画两边范围不同，每一小段单独设
        if !isMirrored { prepare(brush, hit: hit, mask: stroke?.mask) }
        if tool == .eraser { peel(near: p) }
        if tool == .magic {
            let pen = MagicPen(kind: magic, color: color, size: size, seed: seed)
            stroke?.pen = pen
            stroke?.twinPen = isMirrored ? pen : nil
        }
        segment(from: p, control: p, to: CGPoint(x: p.x + 0.01, y: p.y), width: width)
        onBrush?()
    }

    /// 换成画纸坐标，并限制在下笔的那一块里。
    private func prepare(_ brush: CGContext, hit: Int?, mask: CGImage?) {
        if let mask { brush.clip(to: Paper.bounds(brush), mask: mask) }
        Paper.usePaperSpace(brush, scale: Self.scale)
        if tool == .eraser {
            brush.setBlendMode(.clear)
        } else if stayInside, trace == nil {
            // 只留在下笔的那一块里，再挖掉叠在它上面的小块
            if let hit {
                brush.addPath(page.regions[hit])
                brush.clip()
            }
            for region in page.regions.dropFirst((hit ?? -1) + 1) {
                brush.addRect(CGRect(origin: .zero, size: Paper.size))
                brush.addPath(region)
                brush.clip(using: .evenOdd)
            }
        }
    }

    /// 画一次；对称画时在另一边再画一次，第二次的参数是 true。
    private func onPaper(_ draw: (CGContext, Bool) -> Void) {
        guard let brush, let s = stroke else { return }
        guard s.isMirrored else {
            draw(brush, false)
            return
        }
        for twin in [false, true] {
            brush.saveGState()
            prepare(brush, hit: twin ? s.twinHit : s.hit, mask: twin ? s.twinMask : s.mask)
            if twin { // 沿中线翻过去
                brush.translateBy(x: Paper.size.width, y: 0)
                brush.scaleBy(x: -1, y: 1)
            }
            draw(brush, twin)
            brush.restoreGState()
        }
    }

    static func across(_ p: CGPoint) -> CGPoint { CGPoint(x: Paper.size.width - p.x, y: p.y) }

    /// 点到的块。对称时带上另一边的；一边是背景、另一边不是，就只算点到的。
    private func keys(at p: CGPoint, twin: Bool) -> [String] {
        let key = hit(p).map(String.init) ?? "bg"
        guard twin else { return [key] }
        let other = hit(Self.across(p)).map(String.init) ?? "bg"
        return other != key && (other == "bg") == (key == "bg") ? [key, other] : [key]
    }

    /// width 是手写笔压感带来的粗细倍数，手指固定为 1。
    func move(to p: CGPoint, width: CGFloat = 1) {
        guard var s = stroke else { return }
        let d = hypot(p.x - s.last.x, p.y - s.last.y)
        guard d > 0 else { return }
        let mid = CGPoint(x: (p.x + s.last.x) / 2, y: (p.y + s.last.y) / 2)
        let from = s.mid, control = s.last
        s.distance += d
        s.touched = s.touched.union(reach(p))
        if s.isMirrored { s.touched = s.touched.union(reach(Self.across(p))) }
        s.sinceStamp += d
        s.last = p
        s.mid = mid
        if !isReplaying { path += DrawStep.pack(p, width) }
        if tool == .star {
            if s.sinceStamp > stickerRadius * 2.2 {
                s.sinceStamp = 0
                place(at: p)
            }
            stroke = s
            return
        }
        stroke = s
        if tool == .eraser { peel(near: p) }
        segment(from: from, control: control, to: mid, width: width)
    }

    /// 一批 move 之后调用一次，刷新画面。
    func flush() { onBrush?() }

    func end() {
        guard let s = stroke, let brush else { return }
        if tool == .star {
            stroke = nil
            history.push(.init(painted: painted, stickers: s.stickersBefore))
            record(DrawStep(tool: tool.rawValue, color: color, stickers: Array(stickers.dropFirst(s.stickersBefore.count))))
            onEdit?()
            return
        }
        segment(from: s.mid, control: s.mid, to: s.last, width: 1)
        onPaper { brush, twin in
            guard twin else {
                stroke?.pen?.finish(in: brush)
                return
            }
            stroke?.twinPen?.finish(in: brush)
        }
        brush.restoreGState()
        stroke = nil
        var step = UndoHistory.Step(brush: (BrushPatch(image: s.before, rect: pixels(s.touched)), hasBrush), painted: painted)
        if tool != .eraser {
            painted.insert(s.key)
            if s.isMirrored { painted.insert(s.twinHit.map(String.init) ?? "bg") }
        }
        let peeled = stickers.count != s.stickersBefore.count
        if peeled { step.stickers = s.stickersBefore }
        // 橡皮轻点一下：有贴纸就揭掉贴纸，没有就清掉这一块的填色，撤销时一步恢复
        if tool == .eraser, s.distance < 8, !peeled {
            for key in keys(at: s.last, twin: s.isMirrored) {
                guard let previous = fills[key] else { continue }
                step.fills.append((key, previous))
                fills[key] = nil
                painted.remove(key)
            }
            if !step.fills.isEmpty { onFill?(nil) }
        }
        if !isReplaying { history.push(step) }
        record(DrawStep(tool: tool.rawValue, color: color, size: size, stay: stayInside, mirror: s.isMirrored ? true : nil,
                        magic: tool == .magic ? magic.rawValue : nil, seed: tool == .magic ? s.seed : nil, path: path))
        path = []
        if tool != .eraser { hasBrush = true }
        onBrush?()
        onEdit?()
    }

    /// 放弃正在画的一笔，例如手掌先碰到屏幕、手写笔随后落下。
    func cancel() {
        guard let s = stroke, let brush else { return }
        stroke = nil
        if stickers != s.stickersBefore {
            stickers = s.stickersBefore
            onStickers?()
        }
        guard tool != .star else { return }
        brush.restoreGState()
        brush.clear(Paper.bounds(brush))
        if let before = s.before { brush.draw(before, in: Paper.bounds(brush)) }
        onBrush?()
    }

    /// 一个点上最粗的笔触能碰到的范围，宁大勿小。
    private func reach(_ p: CGPoint) -> CGRect {
        let r = size * 1.5 + 8
        return CGRect(x: p.x - r, y: p.y - r, width: r * 2, height: r * 2)
    }

    /// 画纸坐标换成位图坐标（原点在左下角），并裁到画纸以内。
    private func pixels(_ r: CGRect) -> CGRect {
        let k = Self.scale
        let flipped = CGRect(x: r.minX * k, y: (Paper.size.height - r.maxY) * k, width: r.width * k, height: r.height * k)
        return flipped.integral.intersection(CGRect(x: 0, y: 0, width: Paper.size.width * k, height: Paper.size.height * k))
    }

    // MARK: 撤销，不限步数

    @discardableResult
    func undo() -> Bool {
        guard stroke == nil, let step = history.pop() else { return false }
        if log?.isEmpty == false { log?.removeLast() }
        painted = step.painted
        if let old = step.stickers {
            stickers = old
            onStickers?()
        }
        if let old = step.brush, let brush {
            old.patch.restore(to: brush)
            hasBrush = old.hadBrush
            onBrush?()
        }
        if !step.fills.isEmpty {
            for old in step.fills { fills[old.key] = old.previous }
            onFill?(nil)
        }
        onEdit?()
        return true
    }

    // MARK: 回放

    private func record(_ step: DrawStep) {
        if !isReplaying { log?.append(step) }
    }

    /// 回放时把当时的贴纸原样贴上。
    func stick(_ sticker: Sticker) {
        stickers.append(sticker)
        onStickers?()
    }

    // MARK: 笔触

    private func segment(from: CGPoint, control: CGPoint, to: CGPoint, width: CGFloat) {
        onPaper { brush, twin in
            switch tool {
            case .crayon:
                crayon(in: brush, from: from, to: to, width: size * width)
                return
            case .magic:
                if twin {
                    stroke?.twinPen?.segment(in: brush, from: from, control: control, to: to, width: width)
                } else {
                    stroke?.pen?.segment(in: brush, from: from, control: control, to: to, width: width)
                }
                return
            case .eraser:
                brush.setLineWidth(size * 1.5)
                brush.setStrokeColor(Paper.ink)
            default:
                brush.setLineWidth(size * width)
                brush.setStrokeColor(UIColor(hex: color).cgColor)
            }
            brush.move(to: from)
            brush.addQuadCurve(to: to, control: control)
            brush.strokePath()
        }
    }

    /// 蜡笔：沿路径撒半透明的小颗粒。
    private func crayon(in brush: CGContext, from: CGPoint, to: CGPoint, width: CGFloat) {
        let steps = max(1, Int(hypot(to.x - from.x, to.y - from.y) / (width / 5)))
        let base = UIColor(hex: color)
        for k in 1...steps {
            let t = CGFloat(k) / CGFloat(steps)
            let x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t
            for _ in 0..<Int(width * 0.9) {
                let angle = CGFloat.random(in: 0..<(2 * .pi)), r = CGFloat.random(in: 0...1).squareRoot() * width / 2
                brush.setFillColor(base.withAlphaComponent(.random(in: 0.35...0.8)).cgColor)
                brush.fill(CGRect(x: x + cos(angle) * r, y: y + sin(angle) * r, width: 2.4, height: 2.4))
            }
        }
    }

    // MARK: 贴纸

    private var stickerRadius: CGFloat { size * 1.5 }

    private func place(at p: CGPoint) {
        let radius = stickerRadius * .random(in: 0.92...1.08), turn = CGFloat.random(in: -0.22...0.22)
        stickers.append(Sticker(kind: stickerKind, color: color, x: p.x, y: p.y, radius: radius, turn: turn))
        let other = Self.across(p)
        if isMirrored, abs(other.x - p.x) > radius { // 贴在正中间就只贴一张
            stickers.append(Sticker(kind: stickerKind, color: color, x: other.x, y: other.y, radius: radius, turn: -turn))
        }
        onStickers?()
    }

    /// 橡皮碰到的贴纸整张揭掉。
    private func peel(near p: CGPoint) {
        let count = stickers.count
        for spot in isMirrored ? [p, Self.across(p)] : [p] {
            stickers.removeAll { hypot($0.x - spot.x, $0.y - spot.y) < $0.radius * 0.75 + size * 0.4 }
        }
        if stickers.count != count { onStickers?() }
    }
}
