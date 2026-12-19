import SwiftUI
import UIKit

/// 画纸：填色、笔迹、线稿三层叠在一起，并接收手指和手写笔。
struct PaperHost: UIViewRepresentable {
    let engine: PaperEngine
    /// 描线画纸现在用什么颜色描。
    var color = Paper.white
    var onTrace: (TraceGuide.Progress) -> Void = { _ in }
    var onTouch: (Tool, Bool) -> Void

    func makeUIView(context: Context) -> PaperView { PaperView(engine: engine, onTouch: onTouch) }
    func updateUIView(_ view: PaperView, context: Context) {
        view.onTouch = onTouch
        view.onTrace = onTrace
        view.traceColor = color
    }
}

final class PaperView: UIView {
    var onTouch: (Tool, Bool) -> Void
    var onTrace: (TraceGuide.Progress) -> Void = { _ in }
    var traceColor = Paper.white {
        didSet { if traceColor != oldValue { showGuide() } }
    }
    private let engine: PaperEngine
    private var guideLayer: GuideLayer?
    private var lastTrace = CGPoint.zero
    private let fillLayer = CALayer(), revealLayer = CALayer(), brushLayer = CALayer(), lineLayer = CALayer()
    private let stickerLayer = CALayer()
    private var layers: [CALayer] { [fillLayer, revealLayer, brushLayer, lineLayer, stickerLayer] }
    /// 对称画的中线。
    private let axis = CAShapeLayer()
    private var active: UITouch?
    private var revealCount = 0

    init(engine: PaperEngine, onTouch: @escaping (Tool, Bool) -> Void) {
        self.engine = engine
        self.onTouch = onTouch
        super.init(frame: .zero)
        isMultipleTouchEnabled = true
        backgroundColor = .white
        isAccessibilityElement = true
        accessibilityLabel = "画纸，\(engine.page.name)"
        accessibilityTraits = .allowsDirectInteraction
        for item in layers { layer.addSublayer(item) }
        fillLayer.contents = engine.fillImage()
        brushLayer.contents = engine.brushImage()
        lineLayer.contents = engine.lineImage()
        stickerLayer.contents = engine.stickerImage()
        engine.onFill = { [weak self] point in self?.showFill(from: point) }
        engine.onBrush = { [weak self] in self?.showBrush() }
        engine.onStickers = { [weak self] in
            self?.withoutAnimation { self?.stickerLayer.contents = self?.engine.stickerImage() }
        }
        axis.strokeColor = UIColor(hex: "#a259e6").withAlphaComponent(0.55).cgColor
        axis.lineWidth = 3
        axis.lineCap = .round
        axis.lineDashPattern = [1, 12]
        layer.addSublayer(axis)
        engine.onMirror = { [weak self] in self?.showAxis() }
        showAxis()
        if engine.guide != nil {
            let guide = GuideLayer()
            layer.addSublayer(guide)
            guideLayer = guide
            lineLayer.opacity = 0.13 // 淡淡地看见描完会变成什么
            guide.pulse(true)
            showGuide()
            engine.onTrace = { [weak self] progress in self?.traced(progress) }
        }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    override func layoutSubviews() {
        super.layoutSubviews()
        withoutAnimation {
            for item in layers { item.frame = bounds }
            let middle = CGMutablePath()
            middle.move(to: CGPoint(x: bounds.midX, y: 14))
            middle.addLine(to: CGPoint(x: bounds.midX, y: bounds.maxY - 14))
            axis.path = middle
            let k = bounds.width / Paper.size.width
            guideLayer?.position = .zero
            guideLayer?.setAffineTransform(CGAffineTransform(scaleX: k, y: k))
        }
    }

    private func withoutAnimation(_ body: () -> Void) {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        body()
        CATransaction.commit()
    }

    // MARK: 描线

    private func showGuide() {
        guard let guideLayer, let guide = engine.guide else { return }
        withoutAnimation { guideLayer.show(guide, color: traceColor) }
    }

    private func traced(_ progress: TraceGuide.Progress) {
        if progress == .allDone { reveal() } else { showGuide() }
        onTrace(progress)
    }

    /// 描完了：虚线淡出，真的画跳出来。
    private func reveal() {
        let old = guideLayer
        guideLayer = nil
        CATransaction.begin()
        CATransaction.setAnimationDuration(0.45)
        CATransaction.setCompletionBlock { old?.removeFromSuperlayer() }
        old?.opacity = 0
        lineLayer.opacity = 1
        if !UIAccessibility.isReduceMotionEnabled {
            let pop = CASpringAnimation(keyPath: "transform.scale")
            pop.fromValue = 0.86
            pop.toValue = 1
            pop.damping = 9
            pop.stiffness = 180
            pop.duration = pop.settlingDuration
            lineLayer.add(pop, forKey: "pop")
        }
        CATransaction.commit()
    }

    private func showAxis() { axis.isHidden = !engine.isMirrored || engine.isReplaying }

    private func showBrush() {
        withoutAnimation { brushLayer.contents = engine.brushImage() }
    }

    /// 新颜色从手指处晕开。上一次还没晕完就先落定。
    private func showFill(from point: CGPoint?) {
        let image = engine.fillImage()
        revealCount += 1
        let token = revealCount
        withoutAnimation {
            if let pending = revealLayer.contents { fillLayer.contents = pending }
            revealLayer.contents = nil
            revealLayer.mask = nil
        }
        guard let point, !UIAccessibility.isReduceMotionEnabled, bounds.width > 0 else {
            withoutAnimation { fillLayer.contents = image }
            return
        }
        let k = bounds.width / Paper.size.width
        let center = CGPoint(x: point.x * k, y: point.y * k), radius = bounds.width * 1.3
        func circle(_ r: CGFloat) -> CGPath {
            CGPath(ellipseIn: CGRect(x: center.x - r, y: center.y - r, width: r * 2, height: r * 2), transform: nil)
        }
        let mask = CAShapeLayer()
        mask.path = circle(radius)
        withoutAnimation {
            revealLayer.contents = image
            revealLayer.mask = mask
        }
        CATransaction.begin()
        CATransaction.setCompletionBlock { [weak self] in
            guard let self, self.revealCount == token else { return }
            self.withoutAnimation {
                self.fillLayer.contents = image
                self.revealLayer.contents = nil
                self.revealLayer.mask = nil
            }
        }
        let grow = CABasicAnimation(keyPath: "path")
        grow.fromValue = circle(1)
        grow.toValue = circle(radius)
        grow.duration = 0.45
        grow.timingFunction = CAMediaTimingFunction(name: .easeOut)
        mask.add(grow, forKey: "grow")
        CATransaction.commit()
    }

    // MARK: 触摸

    private func paperPoint(_ touch: UITouch) -> CGPoint {
        let p = touch.preciseLocation(in: self)
        return CGPoint(x: p.x / max(bounds.width, 1) * Paper.size.width,
                       y: p.y / max(bounds.height, 1) * Paper.size.height)
    }

    private func width(_ touch: UITouch) -> CGFloat {
        guard touch.type == .pencil, touch.maximumPossibleForce > 0 else { return 1 }
        return 0.5 + min(1, touch.force / touch.maximumPossibleForce * 2)
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch = touches.first(where: { $0.type == .pencil }) ?? touches.first else { return }
        if let current = active {
            // 手掌先碰到、手写笔后落下：丢掉手掌那一笔
            guard touch.type == .pencil, current.type != .pencil else { return }
            engine.cancel()
        }
        let p = paperPoint(touch)
        if engine.guide != nil {
            active = touch
            lastTrace = p
            guideLayer?.pulse(false)
            onTrace(.still)
            engine.follow(from: p, to: p)
            return
        }
        if engine.tool == .fill {
            onTouch(.fill, engine.fill(at: p))
            return
        }
        active = touch
        engine.begin(at: p, width: width(touch))
        onTouch(engine.tool, true)
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch = active, touches.contains(touch) else { return }
        if engine.guide != nil {
            let p = paperPoint(touch)
            engine.follow(from: lastTrace, to: p)
            lastTrace = p
            return
        }
        for sample in event?.coalescedTouches(for: touch) ?? [touch] {
            engine.move(to: paperPoint(sample), width: width(sample))
        }
        engine.flush()
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) { finish(touches) }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) { finish(touches) }

    private func finish(_ touches: Set<UITouch>) {
        guard let touch = active, touches.contains(touch) else { return }
        active = nil
        guideLayer?.pulse(true)
        engine.end()
    }
}
