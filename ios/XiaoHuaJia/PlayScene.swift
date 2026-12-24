import SpriteKit

/// 点“画好了”之后，孩子画的主角动起来。演一遍就停，点一下再演一遍。
@MainActor
final class PlayScene: SKScene {
    /// 数到第几个，给朗读用。
    var onCount: ((Int) -> Void)?
    var onFinish: (() -> Void)?
    /// 云端截图时一直循环。
    var loops = false

    private let kind: String
    private let length: CGFloat
    private var actors: [(node: SKNode, sprite: SKSpriteNode, box: CGRect, role: String)] = []
    private var stars: [SKSpriteNode] = []
    private var puffs: [SKSpriteNode] = []
    private var labels: [SKLabelNode] = []
    /// 上一帧的时间，和自己数的秒数。每帧最多算 0.1 秒：切到后台再回来，不会一下跳到最后就夸她。
    private var lastFrame: TimeInterval?
    private var clock: CGFloat = 0
    private var counted = 0
    private var isOver = false

    private static let columns = 16
    private static let rows = 8
    /// 没弯的网格：从左下角开始，一行一行往上。
    private static let grid: [SIMD2<Float>] = (0...rows).flatMap { r in
        (0...columns).map { c in SIMD2(Float(c) / Float(columns), Float(r) / Float(rows)) }
    }

    init(_ performance: Performance) {
        kind = performance.kind
        let items = performance.actors.filter { $0.role == "item" }.count
        length = kind == "count" ? 0.3 + CGFloat(items) * Self.beat(items) + 0.7 : 4
        super.init(size: Paper.size)
        scaleMode = .fill
        backgroundColor = .white

        add(performance.back, to: self, z: 0)
        for (i, actor) in performance.actors.enumerated() {
            // 支点在脚下，压扁和弹起时脚不离地；风车叶片绕中心转
            let pivot = actor.role == "blade"
                ? CGPoint(x: actor.box.midX, y: actor.box.midY) : CGPoint(x: actor.box.midX, y: min(actor.box.maxY, 600))
            let node = SKNode()
            node.position = flip(pivot)
            node.zPosition = CGFloat(10 + i)
            addChild(node)
            let sprite = add(actor.image, to: node, z: 0)
            sprite.position = CGPoint(x: -node.position.x, y: -node.position.y)
            actors.append((node, sprite, actor.box, actor.role))
        }
        if let front = performance.front { add(front, to: self, z: 40) }

        for _ in 0..<6 {
            // 先按大尺寸画成图再缩放。直接放大很小的形状会糊成黑团
            let star = SKSpriteNode(texture: Self.starTexture, size: CGSize(width: 67.2, height: 67.2)) // 星星半径 30
            star.zPosition = 50
            star.isHidden = true
            addChild(star)
            stars.append(star)
        }
        for _ in 0..<9 {
            let puff = SKSpriteNode(texture: Self.puffTexture, size: CGSize(width: 40, height: 40))
            puff.zPosition = 5
            puff.isHidden = true
            addChild(puff)
            puffs.append(puff)
        }
        if kind == "count" {
            for i in 0..<items {
                let label = SKLabelNode()
                label.attributedText = NSAttributedString(string: String(i + 1), attributes: [
                    .font: UIFont.systemFont(ofSize: 84, weight: .heavy), .foregroundColor: UIColor(hex: "#0064d6"),
                    .strokeColor: UIColor.white, .strokeWidth: -7,
                ])
                label.zPosition = 60
                label.alpha = 0
                addChild(label)
                labels.append(label)
            }
        }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    @discardableResult
    private func add(_ image: CGImage, to parent: SKNode, z: CGFloat) -> SKSpriteNode {
        let sprite = SKSpriteNode(texture: SKTexture(cgImage: image), size: Paper.size)
        sprite.anchorPoint = .zero
        sprite.zPosition = z
        parent.addChild(sprite)
        return sprite
    }

    /// 画纸的 y 朝下，SpriteKit 的 y 朝上。
    private func flip(_ p: CGPoint) -> CGPoint { CGPoint(x: p.x, y: Paper.size.height - p.y) }

    /// 和贴纸里的星星同一个图案，带白边。
    private static let starTexture = texture { context in
        context.translateBy(x: 112, y: 112)
        context.scaleBy(x: 2, y: 2)
        StickerKind.find("star").draw(in: context, color: "#ffd60a")
    }
    private static let puffTexture = texture { context in
        context.setFillColor(UIColor.white.cgColor)
        context.fillEllipse(in: CGRect(x: 2, y: 2, width: 220, height: 220))
    }

    private static func texture(_ draw: (CGContext) -> Void) -> SKTexture {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return SKTexture(image: UIGraphicsImageRenderer(size: CGSize(width: 224, height: 224), format: format).image {
            draw($0.cgContext)
        })
    }

    // MARK: 时间

    func replay() {
        lastFrame = nil
        clock = 0
        counted = 0
        isOver = false
    }

    override func update(_ currentTime: TimeInterval) {
        guard !isOver else { return }
        clock += CGFloat(lastFrame.map { min(0.1, max(0, currentTime - $0)) } ?? 0)
        lastFrame = currentTime
        let t = clock
        guard t < length else {
            if loops {
                replay()
            } else {
                isOver = true
                step(length)
                onFinish?()
            }
            return
        }
        step(t)
    }

    private static func beat(_ items: Int) -> CGFloat { items <= 5 ? 0.95 : 0.75 }

    /// 摆出第 t 秒的样子。t 到头时回到原样。
    func step(_ t: CGFloat) {
        stars.forEach { $0.isHidden = true }
        puffs.forEach { $0.isHidden = true }
        for actor in actors {
            actor.node.position = flip(CGPoint(x: actor.box.midX, y: actor.role == "blade" ? actor.box.midY : min(actor.box.maxY, 600)))
            actor.node.zRotation = 0
            actor.node.xScale = 1
            actor.node.yScale = 1
        }
        guard t < length else {
            actors.forEach { $0.sprite.warpGeometry = nil }
            labels.forEach { $0.alpha = 0 }
            return
        }
        switch kind {
        case "wobble": wobble(t)
        case "fly": fly(t)
        case "drive": drive(t)
        case "sail": sail(t)
        case "swim": swim(t)
        case "flutter": flutter(t)
        case "planet": planet(t)
        case "mill": mill(t)
        case "count": count(t)
        default: bounce(t)
        }
    }

    // MARK: 小工具

    private func clamp(_ x: CGFloat, _ low: CGFloat = 0, _ high: CGFloat = 1) -> CGFloat { min(high, max(low, x)) }

    /// 一段 0 到 1 里的一跳：先蹲，再跳起，落地压一下。y 是高度比例，s 是竖向拉伸。
    private func hop(_ p: CGFloat) -> (y: CGFloat, s: CGFloat) {
        guard p > 0, p < 1 else { return (0, 1) }
        if p < 0.2 { return (0, 1 - 0.12 * sin(p / 0.2 * .pi / 2)) }
        if p < 0.75 {
            let q = (p - 0.2) / 0.55
            return (4 * q * (1 - q), 1 + 0.1 * sin(q * .pi) - 0.12 * pow(1 - q, 4))
        }
        let q = (p - 0.75) / 0.25
        return (0, 1 - 0.13 * sin(q * .pi) * (1 - q))
    }

    private func apply(_ jump: (y: CGFloat, s: CGFloat), height: CGFloat, to node: SKNode) {
        node.position.y += jump.y * height
        node.yScale = jump.s
        node.xScale = 2 - jump.s
    }

    /// 像果冻一样弯：脚不动，越高左右摆得越多；离身体越远（头和尾巴）上下晃得越多。
    private func bend(_ index: Int, phase: CGFloat, sway: CGFloat, wag: CGFloat) {
        let foot = Float(1 - min(actors[index].box.maxY, 600) / 600)
        let swing = Float(sin(phase) * sway / 800), wave = Float(wag / 600), p = Float(phase)
        let moved = Self.grid.map { point -> SIMD2<Float> in
            let high = max(0, (point.y - foot) / max(0.05, 1 - foot)), side = (point.x - 0.5) * 2
            return SIMD2(point.x + swing * high * high.squareRoot(),
                         point.y - sin(p * 2 + side * 1.4) * wave * side * abs(side))
        }
        actors[index].sprite.warpGeometry = SKWarpGeometryGrid(
            columns: Self.columns, rows: Self.rows, sourcePositions: Self.grid, destinationPositions: moved)
    }

    private func show(star i: Int, at p: CGPoint, size: CGFloat, alpha: CGFloat) {
        stars[i].isHidden = alpha <= 0 || size <= 0
        stars[i].position = flip(p)
        stars[i].setScale(max(0.01, size / 30))
        stars[i].alpha = clamp(alpha)
    }

    private func show(puff i: Int, at p: CGPoint, size: CGFloat, alpha: CGFloat) {
        puffs[i].isHidden = alpha <= 0
        puffs[i].position = flip(p)
        puffs[i].setScale(max(0.01, size / 20))
        puffs[i].alpha = clamp(alpha)
    }

    /// 从主角顶上和两边冒出星星。
    private func sparkle(_ t: CGFloat, from start: CGFloat) {
        let box = actors.reduce(CGRect.null) { $0.union($1.box) }
        for i in 0..<stars.count {
            let p = (t - start - CGFloat(i) * 0.22) / 1.3
            guard p > 0, p < 1 else { continue }
            let x = box.minX + box.width * (0.04 + 0.184 * CGFloat(i)), lift: CGFloat = i.isMultiple(of: 2) ? 70 : 20
            show(star: i, at: CGPoint(x: x, y: max(50, box.minY + lift) - 30 * p),
                 size: 30 * sin(min(1, p * 2.2) * .pi / 2), alpha: (1 - p) * 2.5)
        }
    }

    // MARK: 动作

    private func wobble(_ t: CGFloat) {
        let jump: (y: CGFloat, s: CGFloat) = t < 2.4 ? (0, 1) : hop(((t - 2.4) / 0.8).truncatingRemainder(dividingBy: 1))
        let power = clamp(t * 3) * clamp((2.4 - t) * 3)
        for i in actors.indices {
            bend(i, phase: t * 2 * .pi / 1.2, sway: 34 * power, wag: t < 2.4 ? 16 * power : 8)
            apply(jump, height: 60, to: actors[i].node)
        }
    }

    private func fly(_ t: CGFloat) {
        var lift: CGFloat = 0, shake: CGFloat = 0
        if t < 0.8 {
            shake = sin(t * 60) * 5 * t
        } else if t < 1.9 {
            let p = (t - 0.8) / 1.1
            lift = 760 * p * p * p + 10 * p
            shake = sin(t * 60) * 4 * (1 - p)
        } else if t < 2.1 {
            lift = 900
        } else {
            lift = 760 * pow(1 - clamp((t - 2.1) / 1.4), 3)
        }
        for actor in actors {
            actor.node.position.x += shake
            actor.node.position.y += lift
        }
        guard t > 0.3, t < 3.4, let box = actors.first?.box else { return }
        for i in puffs.indices {
            let seed = CGFloat(i), q = (t * 1.6 + seed / 9).truncatingRemainder(dividingBy: 1)
            show(puff: i, at: CGPoint(x: box.midX + sin(seed * 9) * 34 + shake + sin(seed * 5 + q * 3) * 30 * q,
                                      y: box.maxY - 20 - lift * 0.96 + q * 130),
                 size: 16 + q * 34, alpha: (1 - q) * 0.9)
        }
    }

    private func drive(_ t: CGFloat) {
        let dx: CGFloat
        if t < 0.5 {
            dx = 20 * t / 0.5
        } else if t < 1.7 {
            dx = 20 - 940 * pow((t - 0.5) / 1.2, 2)
        } else {
            dx = 900 * pow(1 - clamp((t - 1.8) / 1.6), 3)
        }
        let isMoving = abs(dx) > 3 && t > 0.4
        for actor in actors {
            actor.node.position.x += dx
            if isMoving { actor.node.position.y += sin(t * 40) * 2.5 }
        }
        guard isMoving, let box = actors.first?.box else { return }
        for i in 0..<5 {
            let seed = CGFloat(i), q = (t * 2 + seed / 5).truncatingRemainder(dividingBy: 1)
            show(puff: i, at: CGPoint(x: box.maxX + dx + q * 90, y: box.maxY - 24 - q * 30 - sin(seed * 7) * 10),
                 size: 8 + q * 20, alpha: (1 - q) * 0.9)
        }
    }

    private func sail(_ t: CGFloat) {
        let power = clamp(t * 2) * clamp((4 - t) * 2)
        for actor in actors {
            actor.node.position.x += sin(t * .pi) * 60 * power
            actor.node.position.y += sin(t * .pi * 2) * 10 * power
            actor.node.zRotation = sin(t * .pi * 2) * 0.07 * power
        }
    }

    private func swim(_ t: CGFloat) {
        let power = clamp(t * 2) * clamp((4 - t) * 2)
        for i in actors.indices {
            bend(i, phase: t * 2 * .pi / 1.4, sway: 0, wag: 26 * power)
            actors[i].node.position.x -= sin(t * .pi) * 50 * power
            actors[i].node.position.y += sin(t * .pi * 1.5) * 14 * power
        }
    }

    private func flutter(_ t: CGFloat) {
        let power = clamp(t * 2) * clamp((4 - t) * 2)
        for i in actors.indices {
            bend(i, phase: t * 2 * .pi / 0.9, sway: 0, wag: 46 * power)
            actors[i].node.position.x += sin(t * .pi) * 40 * power
            actors[i].node.position.y += (14 + sin(t * .pi * 2) * 24) * power
            actors[i].node.zRotation = sin(t * .pi) * 0.06 * power
        }
    }

    private func planet(_ t: CGFloat) {
        let power = clamp(t * 2) * clamp((4 - t) * 2)
        for actor in actors {
            // 星球绕自己的中心转，不是绕脚
            let turn = -sin(t * .pi / 2) * 0.22 * power, half = actor.box.height / 2
            actor.node.zRotation = turn
            actor.node.position.x += sin(turn) * half
            actor.node.position.y += (1 - cos(turn)) * half - sin(t * .pi) * 14 * power
        }
        for i in 0..<5 {
            let a = t * .pi / 2 + CGFloat(i) * .pi * 2 / 5
            show(star: i, at: CGPoint(x: 400 + 330 * cos(a), y: 300 + 235 * sin(a)),
                 size: 16 + 4 * sin(t * 6 + CGFloat(i)), alpha: power)
        }
    }

    private func mill(_ t: CGFloat) {
        for actor in actors where actor.role == "blade" {
            // 先快后慢，刚好转两整圈停在原位
            let p = clamp(t / 3.8)
            actor.node.zRotation = -(1 - pow(1 - p, 2)) * .pi * 4
        }
        sparkle(t, from: 0.8)
    }

    private func bounce(_ t: CGFloat) {
        let settle: CGFloat = t < 2 ? 1 + 0.05 * sin((t - 1.1) * 18) * (2 - t) : 1
        let jump: (y: CGFloat, s: CGFloat) = t < 1.1 ? hop(t / 1.1) : (0, settle)
        for actor in actors { apply(jump, height: 42, to: actor.node) }
        sparkle(t, from: 0.7)
    }

    private func count(_ t: CGFloat) {
        let items = actors.indices.filter { actors[$0].role == "item" }, beat = Self.beat(items.count)
        for (n, i) in items.enumerated() {
            let p = (t - 0.3 - CGFloat(n) * beat) / 0.8, box = actors[i].box, label = labels[n]
            apply(hop(p), height: min(80, max(30, box.height * 0.45)), to: actors[i].node)
            if p > 0, counted <= n {
                counted = n + 1
                onCount?(n + 1)
            }
            let q = clamp((p - 0.15) * 2), size = min(1, max(0.5, box.height / 170))
            label.alpha = p > 0.15 ? clamp((1.5 - p) * 3) * clamp((p - 0.15) * 8) : 0
            label.setScale(size)
            label.position = flip(CGPoint(x: box.midX, y: max(84 * size, box.minY + 6 - 26 * q)))
        }
    }
}
