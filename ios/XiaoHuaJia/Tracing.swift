import UIKit

/// 描线的进度。手指在小球附近往前走，小球就跟着走；离得远了只是不动，不算错。
struct TraceGuide {
    enum Progress { case still, moved, strokeDone, allDone }

    /// 相邻两点的间隔，画纸坐标。
    static let step: CGFloat = 8
    /// 手指离虚线多远还算在线上。
    static let reach: CGFloat = 42
    /// 一次最多往前看多远，免得从圆的开头直接跳到结尾。
    private static let ahead = 9

    private(set) var strokes: [[CGPoint]]
    private(set) var stroke = 0
    private(set) var reached = 0
    /// 数字有规定的写法；图形从哪头描都行。
    private let anyDirection: Bool
    private var hasDirection = false

    var isDone: Bool { stroke >= strokes.count }

    init?(_ paths: [CGPath], anyDirection: Bool) {
        strokes = paths.map(Self.points).filter { $0.count > 1 }
        self.anyDirection = anyDirection
        if strokes.isEmpty { return nil }
    }

    mutating func follow(_ p: CGPoint) -> Progress {
        guard !isDone else { return .still }
        if anyDirection, !hasDirection {
            guard chooseDirection(for: p) else { return .still }
            hasDirection = true
        }
        let points = strokes[stroke]
        guard let next = furthest(in: points, from: reached, near: p), next > reached else { return .still }
        reached = next
        guard reached == points.count - 1 else { return .moved }
        stroke += 1
        reached = 0
        hasDirection = false
        return isDone ? .allDone : .strokeDone
    }

    /// 一笔只定一次方向。首尾相接的图形先等手指走出一小段；别的看手指落在哪一头。
    /// 还定不下来就返回 false。
    private mutating func chooseDirection(for p: CGPoint) -> Bool {
        let points = strokes[stroke], first = points[0], last = points[points.count - 1]
        let away = Self.distance(first, p)
        if Self.distance(first, last) < Self.step * 2 {
            guard away > 28, away < 90, points.count > 12 else { return false }
            if Self.distance(points[points.count - 6], p) < Self.distance(points[5], p) { strokes[stroke].reverse() }
        } else if away > Self.reach {
            guard Self.distance(last, p) < Self.reach else { return false }
            strokes[stroke].reverse()
        }
        return true
    }

    private func furthest(in points: [CGPoint], from start: Int, near p: CGPoint) -> Int? {
        (start...min(start + Self.ahead, points.count - 1)).last { Self.distance(points[$0], p) <= Self.reach }
    }

    private static func distance(_ a: CGPoint, _ b: CGPoint) -> CGFloat { hypot(a.x - b.x, a.y - b.y) }

    /// 把路径变成间隔均匀的点。
    private static func points(_ path: CGPath) -> [CGPoint] {
        var rough: [CGPoint] = []
        path.applyWithBlock { pointer in
            let element = pointer.pointee, p = element.points, from = rough.last ?? .zero
            func curve(_ c1: CGPoint, _ c2: CGPoint, _ to: CGPoint) {
                for i in 1...24 {
                    let t = CGFloat(i) / 24, q = 1 - t
                    let a = q * q * q, b = 3 * q * q * t, c = 3 * q * t * t, d = t * t * t
                    let x: CGFloat = a * from.x + b * c1.x + c * c2.x + d * to.x
                    let y: CGFloat = a * from.y + b * c1.y + c * c2.y + d * to.y
                    rough.append(CGPoint(x: x, y: y))
                }
            }
            switch element.type {
            case .moveToPoint, .addLineToPoint:
                rough.append(p[0])
            case .addQuadCurveToPoint:
                let c = p[0], to = p[1]
                curve(CGPoint(x: from.x + (c.x - from.x) * 2 / 3, y: from.y + (c.y - from.y) * 2 / 3),
                      CGPoint(x: to.x + (c.x - to.x) * 2 / 3, y: to.y + (c.y - to.y) * 2 / 3), to)
            case .addCurveToPoint:
                curve(p[0], p[1], p[2])
            default:
                break
            }
        }
        guard let first = rough.first else { return [] }
        var even = [first], left = step
        for (start, end) in zip(rough, rough.dropFirst()) {
            let length = distance(start, end)
            var at: CGFloat = 0
            while length - at >= left {
                at += left
                left = step
                let k = at / length
                even.append(CGPoint(x: start.x + (end.x - start.x) * k, y: start.y + (end.y - start.y) * k))
            }
            left -= length - at
        }
        if let last = rough.last, let end = even.last, distance(last, end) > 1 { even.append(last) }
        return even
    }
}

extension TraceGuide {
    /// 前 count 个点连成的线。
    static func line(_ points: ArraySlice<CGPoint>) -> CGPath {
        let path = CGMutablePath()
        path.addLines(between: Array(points))
        return path
    }

    /// 图库里的样子：淡淡的底，橙色虚线。
    static func drawThumbnail(_ paths: [CGPath], in context: CGContext, scale: CGFloat) {
        context.saveGState()
        Paper.usePaperSpace(context, scale: scale)
        context.setStrokeColor(UIColor(hex: "#ffe3b8").cgColor)
        context.setLineWidth(34)
        for path in paths {
            context.addPath(path)
            context.strokePath()
        }
        context.setStrokeColor(UIColor(hex: "#ff9f0a").cgColor)
        context.setLineWidth(10)
        context.setLineDash(phase: 0, lengths: [1, 24])
        for path in paths {
            context.addPath(path)
            context.strokePath()
        }
        context.restoreGState()
    }
}

/// 画纸上的虚线、已经描过的线，和带箭头的小球。坐标和画纸一样是 800×600。
final class GuideLayer: CALayer {
    private let track = CAShapeLayer(), dashes = CAShapeLayer(), done = CAShapeLayer()
    private let ball = CAShapeLayer(), arrow = CAShapeLayer()

    override init() {
        super.init()
        anchorPoint = .zero
        bounds = CGRect(origin: .zero, size: Paper.size)
        for line in [track, dashes, done] {
            line.fillColor = nil
            line.lineCap = .round
            line.lineJoin = .round
        }
        track.strokeColor = UIColor(hex: "#e4e6ee").cgColor
        track.lineWidth = 42
        dashes.strokeColor = UIColor(hex: "#8a90a8").cgColor
        dashes.lineWidth = 6
        dashes.lineDashPattern = [0.1, 17]
        done.lineWidth = 28
        ball.path = CGPath(ellipseIn: CGRect(x: -27, y: -27, width: 54, height: 54), transform: nil)
        ball.fillColor = UIColor(hex: "#34c759").cgColor
        ball.strokeColor = UIColor.white.cgColor
        ball.lineWidth = 5
        let head = CGMutablePath()
        head.addLines(between: [CGPoint(x: -9, y: 0), CGPoint(x: 11, y: 0)])
        head.addLines(between: [CGPoint(x: 2, y: -10), CGPoint(x: 12, y: 0), CGPoint(x: 2, y: 10)])
        arrow.path = head
        arrow.fillColor = nil
        arrow.strokeColor = UIColor.white.cgColor
        arrow.lineWidth = 6
        arrow.lineCap = .round
        arrow.lineJoin = .round
        ball.addSublayer(arrow)
        for item in [track, dashes, done, ball] { addSublayer(item) }
        for item in [track, dashes, done, ball, arrow] { item.contentsScale = 3 }
    }

    override init(layer: Any) { super.init(layer: layer) }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    func show(_ guide: TraceGuide, color: String) {
        guard !guide.isDone else { return }
        let all = CGMutablePath(), past = CGMutablePath()
        for points in guide.strokes { all.addPath(TraceGuide.line(points[...])) }
        for points in guide.strokes.prefix(guide.stroke) { past.addPath(TraceGuide.line(points[...])) }
        let points = guide.strokes[guide.stroke], at = guide.reached
        past.addPath(TraceGuide.line(points[0...at]))
        track.path = all
        dashes.path = all
        done.path = past
        done.strokeColor = UIColor(hex: color == Paper.white ? "#c7c7cc" : color).cgColor
        let from = points[at], to = points[min(at + 3, points.count - 1)]
        ball.position = from
        arrow.setAffineTransform(CGAffineTransform(rotationAngle: atan2(to.y - from.y, to.x - from.x)))
    }

    /// 等着孩子来描时，小球一大一小地跳，告诉孩子从这里开始。
    func pulse(_ on: Bool) {
        ball.removeAnimation(forKey: "pulse")
        guard on, !UIAccessibility.isReduceMotionEnabled else { return }
        let grow = CABasicAnimation(keyPath: "transform.scale")
        grow.fromValue = 0.9
        grow.toValue = 1.18
        grow.duration = 0.55
        grow.autoreverses = true
        grow.repeatCount = .infinity
        grow.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        grow.isRemovedOnCompletion = false // 切到后台再回来还在跳
        ball.add(grow, forKey: "pulse")
    }
}
