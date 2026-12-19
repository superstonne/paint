import SwiftUI

/// 贴在画上的一张贴纸，坐标是画纸坐标。
struct Sticker: Codable, Equatable {
    let kind: String
    let color: String
    let x, y: CGFloat
    /// 半径和旋转角度（弧度）。
    let radius, turn: CGFloat

    /// context 要先换成画纸坐标。
    func draw(in context: CGContext) {
        context.saveGState()
        context.translateBy(x: x, y: y)
        context.rotate(by: turn)
        context.scaleBy(x: radius / 50, y: radius / 50)
        StickerKind.find(kind).draw(in: context, color: color)
        context.restoreGState()
    }
}

/// 贴纸图案，数据在 content.json，由 tools/stickers.js 导出。画在 100×100 的格子里。
struct StickerKind: Identifiable {
    let id: String
    let name: String
    /// 只当分类图标用，不在贴纸里出现。
    let isIconOnly: Bool
    private let parts: [Part]

    private struct Part {
        let path: CGPath
        /// nil 表示跟着当前颜色。
        let fill: CGColor?
        let line: CGColor?
        let hasOutline: Bool
    }

    private struct Raw: Decodable {
        struct Part: Decodable {
            let d: String
            let fill: String?
            let line: String?
            let bare: Bool?
        }
        let id, name: String
        let icon: Bool?
        let parts: [Part]
    }

    /// 给孩子挑的，不含只当分类图标的。
    static var all: [StickerKind] { library.filter { !$0.isIconOnly } }
    private static var library: [StickerKind] { ContentStore.current.stickers }

    private struct File: Decodable { let stickers: [Raw] }

    static func decode(_ data: Data) throws -> [StickerKind] {
        try JSONDecoder().decode(File.self, from: data).stickers.map { kind in
            guard kind.parts.allSatisfy({ PathParser.isValid($0.d) }) else {
                throw ContentStore.Problem.broken("贴纸“\(kind.name)”的线条读不懂")
            }
            return StickerKind(id: kind.id, name: kind.name, isIconOnly: kind.icon == true, parts: kind.parts.map { part in
                Part(path: PathParser.parse(part.d),
                     fill: part.fill == "cur" ? nil : part.fill.map { UIColor(hex: $0).cgColor },
                     line: part.line.map { UIColor(hex: $0).cgColor },
                     hasOutline: part.bare != true)
            })
        }
    }

    static func find(_ id: String) -> StickerKind { library.first { $0.id == id } ?? library[0] }

    /// 画在以原点为中心、半径 50 的范围里。先描一圈白边，再画图案。
    func draw(in context: CGContext, color: String) {
        context.saveGState()
        context.translateBy(x: -50, y: -50)
        context.setLineCap(.round)
        context.setLineJoin(.round)
        context.setStrokeColor(UIColor.white.cgColor)
        context.setLineWidth(11)
        for part in parts {
            context.addPath(part.path)
            context.strokePath()
        }
        context.setLineWidth(3.6)
        for part in parts {
            context.addPath(part.path)
            if let line = part.line {
                context.setStrokeColor(line)
                context.strokePath()
                continue
            }
            context.setFillColor(part.fill ?? UIColor(hex: color).cgColor)
            context.setStrokeColor(Paper.ink)
            context.drawPath(using: part.hasOutline ? .fillStroke : .fill)
        }
        context.restoreGState()
    }
}

struct StickerIcon: View {
    let kind: String
    let color: String
    let size: CGFloat

    var body: some View {
        Canvas { context, canvas in
            context.withCGContext { cg in
                cg.translateBy(x: canvas.width / 2, y: canvas.height / 2)
                cg.scaleBy(x: canvas.width / 112, y: canvas.width / 112)
                StickerKind.find(kind).draw(in: cg, color: color)
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

/// 点贴纸按钮后弹出，24 种一屏放完。
struct StickerPicker: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    private let columns = 8

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 34 * u, style: .continuous)
        VStack(spacing: 0) {
            ForEach(0..<((StickerKind.all.count + columns - 1) / columns), id: \.self) { row in
                HStack(spacing: 0) {
                    ForEach(StickerKind.all.dropFirst(row * columns).prefix(columns)) { kind in
                        let on = model.sticker == kind.id
                        PressButton(name: kind.name, isSelected: on, action: { model.pick(sticker: kind.id) }) {
                            StickerIcon(kind: kind.id, color: model.color, size: 62 * u)
                                .frame(width: 84 * u, height: 84 * u)
                                .background(RoundedRectangle(cornerRadius: 24 * u, style: .continuous)
                                    .fill(on ? theme.selected : Color.clear))
                        }
                    }
                }
            }
        }
        .padding(10 * u)
        .background(
            shape.fill(theme.panel)
                .overlay(shape.strokeBorder(theme.edge, lineWidth: 1))
                .shadow(color: Color.black.opacity(0.24), radius: 22 * u, y: 8 * u))
    }
}
