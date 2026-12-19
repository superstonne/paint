import UIKit

enum Tool: String, CaseIterable, Identifiable {
    case fill, pen, crayon, rainbow, star, eraser
    var id: String { rawValue }
    var name: String {
        switch self {
        case .fill: return "填色"
        case .pen: return "画笔"
        case .crayon: return "蜡笔"
        case .rainbow: return "彩虹笔"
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

    private(set) var fills: [String: String]
    private(set) var hasBrush: Bool
    /// 碰过哪些块，填色和画笔都算。
    private(set) var painted: Set<String>
    /// 点过“画好了”。
    var isDone: Bool
    var isDrawing: Bool { stroke != nil }
    /// 贴纸单独放在最上层，不会被线条盖住，也不受“不出线”影响。
    private(set) var stickers: [Sticker]
    var isBlank: Bool { fills.isEmpty && !hasBrush && stickers.isEmpty }

    /// 填色变了；带坐标时从那个点晕开。
    var onFill: ((CGPoint?) -> Void)?
    var onBrush: (() -> Void)?
    var onStickers: (() -> Void)?
    /// 完成了一次操作，该存了。
    var onEdit: (() -> Void)?

    private let brush: CGContext?
    let history: UndoHistory
    private var stroke: Stroke?

    private struct Stroke {
        let key: String
        let before: CGImage?
        let stickersBefore: [Sticker]
        /// 这一笔碰过的范围，画纸坐标。
        var touched: CGRect
        var last: CGPoint
        var mid: CGPoint
        var distance: CGFloat = 0
        var sinceStamp: CGFloat = 0
        let hue = CGFloat.random(in: 0..<360)
    }

    init(artID: String, page: Page, fills: [String: String] = [:], brushImage: CGImage? = nil,
         history: UndoHistory? = nil,
         painted: [String] = [], isDone: Bool = false, stickers: [Sticker] = []) {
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
        for sticker in stickers {
            context.saveGState()
            context.translateBy(x: sticker.x, y: sticker.y)
            context.rotate(by: sticker.turn)
            context.scaleBy(x: sticker.radius / 50, y: sticker.radius / 50)
            StickerKind.find(sticker.kind).draw(in: context, color: sticker.color)
            context.restoreGState()
        }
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

    private func hit(_ p: CGPoint) -> Int? { trace?.region(at: p) ?? page.hit(p) }

    // MARK: 填色

    /// 返回是否真的改变了颜色。
    @discardableResult
    func fill(at p: CGPoint) -> Bool {
        let key = hit(p).map(String.init) ?? "bg"
        let previous = fills[key]
        guard (previous ?? Paper.white) != color else { return false }
        history.push(.init(fill: (key, previous), painted: painted))
        painted.insert(key)
        fills[key] = color == Paper.white ? nil : color
        if color == Paper.white, !hasBrush { painted.remove(key) }
        onFill?(p)
        onEdit?()
        return true
    }

    // MARK: 画线

    func begin(at p: CGPoint, width: CGFloat = 1) {
        guard stroke == nil, tool != .fill, let brush else { return }
        let hit = self.hit(p)
        stroke = Stroke(key: hit.map(String.init) ?? "bg", before: hasBrush ? brush.makeImage() : nil,
                        stickersBefore: stickers,
                        touched: reach(p), last: p, mid: p)

        if tool == .star {
            place(at: p)
            return
        }
        brush.saveGState()
        if let trace, let hit, stayInside, tool != .eraser, let mask = trace.mask(hit) {
            brush.clip(to: Paper.bounds(brush), mask: mask)
        }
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
        if tool == .eraser { peel(near: p) }
        segment(from: p, control: p, to: CGPoint(x: p.x + 0.01, y: p.y), width: width)
        onBrush?()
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
        s.sinceStamp += d
        s.last = p
        s.mid = mid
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
            onEdit?()
            return
        }
        segment(from: s.mid, control: s.mid, to: s.last, width: 1)
        brush.restoreGState()
        stroke = nil
        var step = UndoHistory.Step(brush: (BrushPatch(image: s.before, rect: pixels(s.touched)), hasBrush), painted: painted)
        if tool != .eraser { painted.insert(s.key) }
        let peeled = stickers.count != s.stickersBefore.count
        if peeled { step.stickers = s.stickersBefore }
        // 橡皮轻点一下：有贴纸就揭掉贴纸，没有就清掉这一块的填色，撤销时一步恢复
        if tool == .eraser, s.distance < 8, !peeled, let previous = fills[s.key] {
            step.fill = (s.key, previous)
            fills[s.key] = nil
            painted.remove(s.key)
            onFill?(nil)
        }
        history.push(step)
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
        if let old = step.fill {
            fills[old.key] = old.previous
            onFill?(nil)
        }
        onEdit?()
        return true
    }

    // MARK: 笔触

    private func segment(from: CGPoint, control: CGPoint, to: CGPoint, width: CGFloat) {
        guard let brush else { return }
        if tool == .crayon {
            crayon(from: from, to: to, width: size * width)
            return
        }
        switch tool {
        case .eraser:
            brush.setLineWidth(size * 1.5)
            brush.setStrokeColor(Paper.ink)
        case .rainbow:
            let hue = ((stroke?.hue ?? 0) + (stroke?.distance ?? 0) * 0.9).truncatingRemainder(dividingBy: 360)
            brush.setLineWidth(size * width)
            brush.setStrokeColor(UIColor(hue: hue / 360, saturation: 0.84, brightness: 0.965, alpha: 1).cgColor)
        default:
            brush.setLineWidth(size * width)
            brush.setStrokeColor(UIColor(hex: color).cgColor)
        }
        brush.move(to: from)
        brush.addQuadCurve(to: to, control: control)
        brush.strokePath()
    }

    /// 蜡笔：沿路径撒半透明的小颗粒。
    private func crayon(from: CGPoint, to: CGPoint, width: CGFloat) {
        guard let brush else { return }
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
        stickers.append(Sticker(kind: stickerKind, color: color, x: p.x, y: p.y,
                                radius: stickerRadius * .random(in: 0.92...1.08), turn: .random(in: -0.22...0.22)))
        onStickers?()
    }

    /// 橡皮碰到的贴纸整张揭掉。
    private func peel(near p: CGPoint) {
        let count = stickers.count
        stickers.removeAll { hypot($0.x - p.x, $0.y - p.y) < $0.radius * 0.75 + size * 0.4 }
        if stickers.count != count { onStickers?() }
    }
}
