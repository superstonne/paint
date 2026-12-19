import UIKit

/// 把孩子画好的作品拆成背景、会动的主角和前景。颜色、笔迹和贴纸都带着。
struct Performance {
    struct Actor {
        let image: CGImage
        let role: String
        /// 主角在画纸上的范围，画纸坐标。
        let box: CGRect
    }

    static let scale: CGFloat = 1.25
    let kind: String
    let back: CGImage
    let actors: [Actor]
    let front: CGImage?

    @MainActor
    init?(_ engine: PaperEngine) {
        let page = engine.page, brush = engine.brushImage()
        let full = CGRect(origin: .zero, size: Paper.size)
        guard !page.parts.isEmpty else {
            // 空白画纸和家长加的图片分不出主角，整张一起动
            guard let whole = engine.composed(scale: Self.scale)?.cgImage,
                  let paper = Paper.makeContext(scale: Self.scale) else { return nil }
            paper.setFillColor(UIColor(hex: engine.fills["bg"] ?? Paper.white).cgColor)
            paper.fill(Paper.bounds(paper))
            guard let blank = paper.makeImage() else { return nil }
            kind = "bounce"
            back = blank
            actors = [Actor(image: whole, role: "body", box: full)]
            front = nil
            return
        }

        func paths(_ part: Page.Part) -> [CGPath] { part.regions.map { page.regions[$0] } }
        let moving = page.parts.filter { $0.role != "back" }

        // 贴纸跟着它贴住的那部分走，贴在天上的留在背景里
        var stuck: [Int: [Sticker]] = [:]
        for sticker in engine.stickers {
            let p = CGPoint(x: sticker.x, y: sticker.y)
            let owner = moving.lastIndex { part in paths(part).contains { $0.contains(p, using: .winding) } }
            stuck[owner ?? -1, default: []].append(sticker)
        }

        func finish(_ context: CGContext, _ part: Page.Part?, _ stickers: [Sticker]) -> CGImage? {
            if let part, let lines = Paper.makeContext(scale: Self.scale) {
                Paper.drawLines(paths(part), lines: part.lines, ink: part.ink, in: lines, scale: Self.scale)
                if let image = lines.makeImage() { context.draw(image, in: Paper.bounds(context)) }
            }
            context.saveGState()
            Paper.usePaperSpace(context, scale: Self.scale)
            for sticker in stickers { sticker.draw(in: context) }
            context.restoreGState()
            return context.makeImage()
        }
        func fill(_ part: Page.Part, in context: CGContext) {
            context.saveGState()
            Paper.usePaperSpace(context, scale: Self.scale)
            for i in part.regions {
                context.setFillColor(UIColor(hex: engine.fills[String(i)] ?? Paper.white).cgColor)
                context.addPath(page.regions[i])
                context.fillPath()
            }
            context.restoreGState()
        }

        // 主角和前景：先涂色，笔迹只留落在自己身上的
        var made: [(part: Page.Part, image: CGImage)] = []
        for (i, part) in moving.enumerated() {
            guard let context = Paper.makeContext(scale: Self.scale) else { return nil }
            fill(part, in: context)
            if let brush {
                context.setBlendMode(.sourceAtop)
                context.draw(brush, in: Paper.bounds(context))
                context.setBlendMode(.normal)
            }
            guard let image = finish(context, part, stuck[i] ?? []) else { return nil }
            made.append((part, image))
        }

        // 背景：主角走开后露出来的地方是天空的颜色，不留影子
        guard let context = Paper.makeContext(scale: Self.scale) else { return nil }
        context.setFillColor(UIColor(hex: engine.fills["bg"] ?? Paper.white).cgColor)
        context.fill(Paper.bounds(context))
        let backPart = page.parts.first { $0.role == "back" }
        if let backPart { fill(backPart, in: context) }
        if let brush, let outside = Paper.makeContext(scale: Self.scale) {
            outside.draw(brush, in: Paper.bounds(outside))
            outside.setBlendMode(.destinationOut)
            outside.setFillColor(UIColor.black.cgColor)
            Paper.usePaperSpace(outside, scale: Self.scale)
            for path in moving.flatMap(paths) {
                outside.addPath(path)
                outside.fillPath()
            }
            if let image = outside.makeImage() { context.draw(image, in: Paper.bounds(context)) }
        }
        guard let backImage = finish(context, backPart, stuck[-1] ?? []) else { return nil }

        kind = page.kind
        back = backImage
        front = made.first { $0.part.role == "front" }?.image
        actors = made.filter { $0.part.role != "front" }.map { part, image in
            let box = paths(part).reduce(CGRect.null) { $0.union($1.boundingBoxOfPath) }
            return Actor(image: image, role: part.role, box: box)
        }
    }
}
