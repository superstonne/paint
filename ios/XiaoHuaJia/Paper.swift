import UIKit

/// 画纸的坐标固定是 800×600，原点在左上角。这里把它画进位图。
enum Paper {
    static let size = CGSize(width: 800, height: 600)
    static let ink = UIColor(hex: "#1c1c1e").cgColor
    static let white = "#ffffff"

    static func makeContext(scale: CGFloat) -> CGContext? {
        makeContext(width: Int(size.width * scale), height: Int(size.height * scale))
    }

    static func makeContext(width: Int, height: Int) -> CGContext? {
        let context = CGContext(
            data: nil, width: width, height: height,
            bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        context?.setLineCap(.round)
        context?.setLineJoin(.round)
        return context
    }

    /// 位图的原点在左下角，翻转后就能直接用画纸坐标。
    static func usePaperSpace(_ context: CGContext, scale: CGFloat) {
        context.translateBy(x: 0, y: size.height * scale)
        context.scaleBy(x: scale, y: -scale)
    }

    static func bounds(_ context: CGContext) -> CGRect {
        CGRect(x: 0, y: 0, width: context.width, height: context.height)
    }

    /// 逐块先擦掉下面的线再描边，被挡住的线就不会透出来。context 必须是透明底。
    static func drawLines(_ page: Page, in context: CGContext, scale: CGFloat, width: CGFloat = 5) {
        drawLines(page.regions, lines: page.lines, ink: page.ink, in: context, scale: scale, width: width)
    }

    static func drawLines(_ regions: [CGPath], lines: CGPath, ink dots: CGPath, in context: CGContext,
                          scale: CGFloat, width: CGFloat = 5) {
        context.saveGState()
        usePaperSpace(context, scale: scale)
        context.setStrokeColor(ink)
        context.setFillColor(ink)
        context.setLineWidth(width)
        for region in regions {
            context.setBlendMode(.clear)
            context.addPath(region)
            context.fillPath()
            context.setBlendMode(.normal)
            context.addPath(region)
            context.strokePath()
        }
        context.addPath(lines)
        context.strokePath()
        context.addPath(dots)
        context.fillPath()
        context.restoreGState()
    }

    static func drawFills(_ page: Page, fills: [String: String], in context: CGContext, scale: CGFloat) {
        context.saveGState()
        usePaperSpace(context, scale: scale)
        context.setFillColor(UIColor(hex: fills["bg"] ?? white).cgColor)
        context.fill(CGRect(origin: .zero, size: size))
        for (i, region) in page.regions.enumerated() {
            context.setFillColor(UIColor(hex: fills[String(i)] ?? white).cgColor)
            context.addPath(region)
            context.fillPath()
        }
        context.restoreGState()
    }
}
