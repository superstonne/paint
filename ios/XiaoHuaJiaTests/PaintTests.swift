import AVFoundation
import CryptoKit
import XCTest
@testable import XiaoHuaJia

@MainActor
final class PaintTests: XCTestCase {
    private let face = CGPoint(x: 400, y: 230)

    /// 读合成后某一点的颜色，返回 0–255 的 RGB。
    private func color(_ image: CGImage?, _ p: CGPoint, file: StaticString = #filePath, line: UInt = #line) throws -> [Int] {
        let image = try XCTUnwrap(image, file: file, line: line)
        let context = try XCTUnwrap(Paper.makeContext(scale: 1))
        context.draw(image, in: Paper.bounds(context))
        let data = try XCTUnwrap(context.data).assumingMemoryBound(to: UInt8.self)
        let i = Int(p.y) * context.bytesPerRow + Int(p.x) * 4
        return [Int(data[i + 2]), Int(data[i + 1]), Int(data[i]), Int(data[i + 3])]
    }

    private func assertColor(_ got: [Int], _ r: Int, _ g: Int, _ b: Int, file: StaticString = #filePath, line: UInt = #line) {
        for (a, e) in zip(got, [r, g, b]) { XCTAssertEqual(a, e, accuracy: 4, "\(got)", file: file, line: line) }
    }

    private func cat() -> PaperEngine { PaperEngine(artID: UUID().uuidString, page: .find("cat")) }

    private func stroke(_ engine: PaperEngine, from a: CGPoint, to b: CGPoint) {
        engine.begin(at: a)
        for i in 1...20 {
            let t = CGFloat(i) / 20
            engine.move(to: CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t))
        }
        engine.end()
    }

    func testPagesLoad() {
        XCTAssertEqual(Page.all.count, 139)
        XCTAssertEqual(PageCategory.named("sea").pages(mine: []).count, 9)
        XCTAssertEqual(PageCategory.named("fairy").pages(mine: []).count, 9)
        XCTAssertEqual(PageCategory.named("hanzi").pages(mine: []).count, 11)
        XCTAssertEqual(PageCategory.named("trace").pages(mine: []).count, 21)
        XCTAssertEqual(PageCategory.hero.pages(mine: []).count, 9)
        XCTAssertEqual(PageCategory.dino.pages(mine: []).count, 29)
        XCTAssertEqual(PageCategory.count.pages(mine: []).count, 11)
        XCTAssertEqual(PageCategory.space.pages(mine: []).count, 12)
        XCTAssertEqual(PageCategory.house.pages(mine: []).count, 13)
        XCTAssertEqual(PageCategory.world.pages(mine: []).count, 12)
        for category in ContentStore.current.categories {
            XCTAssertEqual(StickerKind.find(category.sticker).id, category.sticker, "分类图标要存在")
        }
        XCTAssertEqual(Set(Page.all.map(\.id)).count, Page.all.count, "编号不能重复")
        XCTAssertEqual(Page.all.first?.id, "blank")
        for page in Page.all where page.id != "blank" {
            XCTAssertGreaterThanOrEqual(page.regions.count, 5, page.name)
            XCTAssertFalse(page.regions.contains { $0.isEmpty }, page.name)
            XCTAssertNotNil(page.thumbnail)
        }
        XCTAssertEqual(PageCategory.animal.pages(mine: []).map(\.id), ["blank", "cat", "bear", "fish", "butterfly"])
        XCTAssertEqual(PageCategory.ultraman.pages(mine: []).count, 56)
        XCTAssertEqual(PageCategory.kaiju.pages(mine: []).count, 31)
        XCTAssertEqual(Page.bundled.count, 85)
        XCTAssertEqual(Page.bundled.prefix(5).map(\.id),
                       ["ultraman-shodai", "ultraman-seven", "ultraman-taro", "ultraman-tiga", "ultraman-zero"])
        XCTAssertEqual(Page.bundled.first?.name, "初代奥特曼")
        XCTAssertEqual(Page.bundled.last?.name, "霍洛波罗兹")
        XCTAssertEqual(Set((Page.all + Page.bundled).map(\.id)).count, Page.all.count + Page.bundled.count, "编号不能重复")
    }

    /// 内置光栅页：预计算的 labels/lines 能读出来，块数合理，背景不漏。
    func testBundledRasterPagesTraceCleanly() throws {
        XCTAssertEqual(PageCategory.ultraman.name, "奥特曼")
        XCTAssertEqual(PageCategory.kaiju.name, "奥特怪兽")
        for page in Page.bundled {
            XCTAssertTrue(page.category == "ultraman" || page.category == "kaiju", page.name)
            XCTAssertEqual(Page.find(page.id).id, page.id)
            XCTAssertNotNil(page.thumbnail, page.name)
            XCTAssertFalse(page.spokenName.contains(" "), page.name)
            let trace = try XCTUnwrap(page.loadTrace(), page.name)
            XCTAssertEqual(trace.regionCount, page.regionCount, page.name)
            XCTAssertGreaterThanOrEqual(trace.regionCount, 14, page.name)
            XCTAssertLessThanOrEqual(trace.regionCount, 60, page.name)

            let corners = [CGPoint(x: 8, y: 8), CGPoint(x: 792, y: 8), CGPoint(x: 8, y: 592), CGPoint(x: 792, y: 592)]
            let background = trace.region(at: corners[0])
            XCTAssertGreaterThan(background, 0, page.name)
            for corner in corners {
                XCTAssertEqual(trace.region(at: corner), background, "\(page.name) 背景漏线")
            }
            XCTAssertNotNil(fillablePoint(on: trace, background: background), "\(page.name) 找不到可填的身体")
        }
    }

    func testUltramanFillUndoBrushAndSave() throws {
        try assertRasterPaintWorks(Page.find("ultraman-shodai"))
        try assertRasterPaintWorks(Page.find("kaiju-baltan"))
    }

    func testBundledPagesSpeakAndPlay() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        model.soundOn = false
        model.pick(category: .ultraman)
        XCTAssertEqual(model.speech.last, "奥特曼")
        model.tap(.find("ultraman-zoffy"))
        XCTAssertEqual(model.speech.last, "佐菲奥特曼")
        model.pick(category: .kaiju)
        XCTAssertEqual(model.speech.last, "奥特怪兽")
        model.tap(.find("kaiju-gomora"))
        XCTAssertEqual(model.speech.last, "哥莫拉")

        for id in ["ultraman-shodai", "kaiju-baltan"] {
            let page = Page.find(id)
            let engine = PaperEngine(artID: id, page: page)
            let trace = try XCTUnwrap(page.loadTrace(), page.name)
            let background = trace.region(at: CGPoint(x: 20, y: 20))
            let body = try XCTUnwrap(fillablePoint(on: trace, background: background), page.name)
            engine.color = "#ff9f0a"
            XCTAssertTrue(engine.fill(at: body), page.name)
            let show = try XCTUnwrap(Performance(engine), page.name)
            let scene = PlayScene(show)
            var finished = 0
            scene.onFinish = { finished += 1 }
            for i in 0...120 { scene.update(100 + Double(i) * 0.1) }
            XCTAssertEqual(finished, 1, page.name)
            model.speech.praise(page)
            XCTAssertTrue(try XCTUnwrap(model.speech.last).hasPrefix(page.spokenName + "画好啦"), page.name)
        }
    }

    private func fillablePoint(on trace: TracedArt, background: Int) -> CGPoint? {
        for y in stride(from: 80, through: 520, by: 20) {
            for x in stride(from: 80, through: 720, by: 20) {
                let point = CGPoint(x: x, y: y)
                let region = trace.region(at: point)
                if region > 0, region != background { return point }
            }
        }
        return nil
    }

    private func assertRasterPaintWorks(_ page: Page) throws {
        let engine = PaperEngine(artID: "u", page: page)
        let trace = try XCTUnwrap(page.loadTrace(), page.name)
        let corner = CGPoint(x: 20, y: 20)
        let background = trace.region(at: corner)
        let body = try XCTUnwrap(fillablePoint(on: trace, background: background), page.name)
        engine.color = "#ff3b30"
        XCTAssertTrue(engine.fill(at: body))
        assertColor(try color(engine.fillImage(), body), 255, 59, 48)
        assertColor(try color(engine.fillImage(), corner), 255, 255, 255)
        XCTAssertTrue(engine.undo())
        assertColor(try color(engine.fillImage(), body), 255, 255, 255)

        engine.tool = .pen
        engine.color = "#0a84ff"
        engine.size = 26
        engine.stayInside = false
        stroke(engine, from: CGPoint(x: body.x - 10, y: body.y), to: CGPoint(x: body.x + 10, y: body.y))
        XCTAssertEqual(try color(engine.brushImage(), body)[3], 255)
        XCTAssertTrue(engine.undo())
        XCTAssertTrue(engine.isBlank)

        engine.stayInside = true
        stroke(engine, from: body, to: corner)
        XCTAssertEqual(try color(engine.brushImage(), body)[3], 255)
        XCTAssertEqual(try color(engine.brushImage(), corner)[3], 0, "不出线")
        XCTAssertTrue(engine.undo())
        XCTAssertTrue(engine.isBlank)

        engine.tool = .fill
        engine.color = "#34c759"
        engine.fill(at: body)
        engine.tool = .eraser
        engine.begin(at: body)
        engine.end()
        XCTAssertNil(engine.fills[String(try XCTUnwrap(page.loadTrace()).region(at: body))])

        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        engine.tool = .fill
        engine.fill(at: body)
        let store = ArtStore(root: folder)
        store.save(engine)
        store.flush()
        let again = ArtStore(root: folder).open(try XCTUnwrap(ArtStore(root: folder).arts.first))
        XCTAssertEqual(again.page.id, page.id)
        XCTAssertEqual(again.fills, engine.fills)
        assertColor(try color(again.fillImage(), body), 52, 199, 89)
    }

    func testHitFindsTopRegion() {
        let page = Page.find("cat")
        XCTAssertEqual(page.hit(face), 4)
        XCTAssertEqual(page.hit(CGPoint(x: 330, y: 300)), 5)
        XCTAssertNil(page.hit(CGPoint(x: 20, y: 20)))
    }

    func testFillAndUndo() throws {
        let engine = cat()
        engine.color = "#ff9f0a"
        XCTAssertTrue(engine.fill(at: face))
        XCTAssertFalse(engine.fill(at: face), "同色再点不算一步")
        assertColor(try color(engine.fillImage(), face), 255, 159, 10)
        assertColor(try color(engine.fillImage(), CGPoint(x: 20, y: 20)), 255, 255, 255)
        XCTAssertTrue(engine.undo())
        assertColor(try color(engine.fillImage(), face), 255, 255, 255)
        XCTAssertFalse(engine.undo())
        XCTAssertTrue(engine.isBlank)
    }

    /// 从脸上下笔横穿两只眼睛并画到脸外：眼睛和脸外都不该沾到颜色。
    func testStayInside() throws {
        let engine = cat()
        engine.tool = .pen
        engine.color = "#0a84ff"
        engine.size = 46
        stroke(engine, from: CGPoint(x: 250, y: 300), to: CGPoint(x: 640, y: 300))
        assertColor(try color(engine.brushImage(), CGPoint(x: 400, y: 300)), 10, 132, 255)
        XCTAssertEqual(try color(engine.brushImage(), CGPoint(x: 330, y: 290))[3], 0)
        XCTAssertEqual(try color(engine.brushImage(), CGPoint(x: 610, y: 300))[3], 0)

        let free = cat()
        free.stayInside = false
        free.tool = .pen
        free.size = 46
        stroke(free, from: CGPoint(x: 250, y: 300), to: CGPoint(x: 640, y: 300))
        XCTAssertEqual(try color(free.brushImage(), CGPoint(x: 610, y: 300))[3], 255)
    }

    /// 图像不能上下颠倒：画在上面的一笔，撤销再画、保存再打开之后还在上面。
    func testBrushUndoKeepsEarlierStrokeInPlace() throws {
        let engine = PaperEngine(artID: "a", page: .find("blank"))
        engine.tool = .pen
        stroke(engine, from: CGPoint(x: 100, y: 80), to: CGPoint(x: 300, y: 80))
        stroke(engine, from: CGPoint(x: 100, y: 500), to: CGPoint(x: 300, y: 500))
        XCTAssertTrue(engine.undo())
        XCTAssertEqual(try color(engine.brushImage(), CGPoint(x: 200, y: 80))[3], 255)
        XCTAssertEqual(try color(engine.brushImage(), CGPoint(x: 200, y: 500))[3], 0)
    }

    func testEveryBrushLeavesMarks() throws {
        for tool in [Tool.pen, .crayon, .magic] {
            let engine = PaperEngine(artID: "a", page: .find("blank"))
            engine.tool = tool
            stroke(engine, from: CGPoint(x: 100, y: 300), to: CGPoint(x: 500, y: 300))
            let image = engine.brushImage()
            let marks = try stride(from: 100, through: 500, by: 8).filter {
                try color(image, CGPoint(x: $0, y: 300))[3] > 0
            }
            XCTAssertGreaterThan(marks.count, 5, tool.name)
        }
    }

    /// 魔法笔：轻点一下也有花纹，“不出线”照样管用，没画完就取消不留痕迹。
    func testMagicPens() throws {
        for kind in MagicKind.allCases {
            let engine = cat()
            engine.tool = .magic
            engine.magic = kind
            engine.size = 46
            engine.begin(at: face)
            engine.end()
            XCTAssertGreaterThan(try inked(engine.brushImage()), 0, kind.name)
            XCTAssertTrue(engine.undo())
            stroke(engine, from: face, to: CGPoint(x: 400, y: 20))
            XCTAssertEqual(try color(engine.brushImage(), CGPoint(x: 400, y: 25))[3], 0, "没有画到脸外面：" + kind.name)
            let before = try bytes(engine.brushImage())
            engine.begin(at: face)
            engine.move(to: CGPoint(x: 460, y: 260))
            engine.cancel()
            XCTAssertEqual(try bytes(engine.brushImage()), before, kind.name)

            let blank = PaperEngine(artID: "b", page: .find("blank"))
            blank.tool = .magic
            blank.magic = kind
            stroke(blank, from: CGPoint(x: 100, y: 300), to: CGPoint(x: 700, y: 300))
            XCTAssertGreaterThan(try inked(blank.brushImage()), 100, "整条线上都有：" + kind.name)
        }
    }

    /// 缩成 200×150 后，有颜色的点数。
    private func inked(_ image: CGImage?) throws -> Int {
        let image = try XCTUnwrap(image), context = try XCTUnwrap(Paper.makeContext(scale: 0.25))
        context.draw(image, in: Paper.bounds(context))
        let data = try XCTUnwrap(context.data).assumingMemoryBound(to: UInt8.self)
        var count = 0
        for y in 0..<context.height {
            for x in 0..<context.width where data[y * context.bytesPerRow + x * 4 + 3] > 40 { count += 1 }
        }
        return count
    }

    func testEraserTapClearsFill() {
        let engine = cat()
        engine.fill(at: face)
        engine.tool = .eraser
        engine.begin(at: face)
        engine.end()
        XCTAssertNil(engine.fills["4"])
        XCTAssertTrue(engine.undo(), "一次撤销就恢复")
        XCTAssertNotNil(engine.fills["4"])
    }

    func testPencilReplacesPalmStroke() {
        let engine = PaperEngine(artID: "a", page: .find("blank"))
        engine.tool = .pen
        engine.begin(at: face)
        engine.move(to: CGPoint(x: 500, y: 300))
        engine.cancel()
        XCTAssertFalse(engine.isDrawing)
        XCTAssertTrue(engine.isBlank)
    }

    /// 60 步填色和 60 笔交替，能一步步全部退回到空白，中途每一步都对。
    func testUndoHasNoLimit() throws {
        let engine = PaperEngine(artID: "a", page: .find("blank"))
        engine.size = 12
        func spot(_ i: Int) -> CGPoint { CGPoint(x: 40 + (i % 12) * 60, y: 60 + (i / 12) * 100) }
        for i in 0..<60 {
            engine.tool = .pen
            engine.color = "#0a84ff"
            stroke(engine, from: spot(i), to: CGPoint(x: spot(i).x + 20, y: spot(i).y))
            engine.tool = .fill
            engine.color = PaintColor.all[i % 2].hex
            XCTAssertTrue(engine.fill(at: CGPoint(x: 5, y: 5)))
        }
        XCTAssertEqual(engine.history.steps.count, 120)
        engine.history.releaseMemory()
        for i in (0..<60).reversed() {
            XCTAssertTrue(engine.undo())
            XCTAssertEqual(try color(engine.brushImage(), spot(i))[3], 255, "第 \(i) 笔还在")
            XCTAssertTrue(engine.undo())
            if i > 0 {
                XCTAssertEqual(try color(engine.brushImage(), spot(i))[3], 0, "第 \(i) 笔已撤销")
                XCTAssertEqual(try color(engine.brushImage(), spot(i - 1))[3], 255, "上一笔没被带走")
            }
        }
        XCTAssertTrue(engine.isBlank)
        XCTAssertFalse(engine.undo())
    }

    /// 重叠的笔迹：撤销上面一笔，下面那笔原样露出来。大范围的笔和粗蜡笔也要清干净。
    func testUndoRestoresOverlappedStroke() throws {
        var brushes: [(tool: Tool, magic: MagicKind)] = [(.pen, .rainbow), (.crayon, .rainbow), (.eraser, .rainbow)]
        for kind in MagicKind.allCases { brushes.append((.magic, kind)) }
        for (tool, magic) in brushes {
            let engine = PaperEngine(artID: "a", page: .find("blank"))
            engine.magic = magic
            engine.tool = .pen
            engine.color = "#ff3b30"
            engine.size = 46
            stroke(engine, from: CGPoint(x: 60, y: 300), to: CGPoint(x: 740, y: 300))
            let before = try bytes(engine.brushImage())
            engine.tool = tool
            engine.color = "#0a84ff"
            stroke(engine, from: CGPoint(x: 100, y: 30), to: CGPoint(x: 700, y: 570))
            XCTAssertNotEqual(try bytes(engine.brushImage()), before, tool.name + magic.name)
            XCTAssertTrue(engine.undo())
            XCTAssertEqual(try bytes(engine.brushImage()), before, tool.name + magic.name)
        }
    }

    private func bytes(_ image: CGImage?) throws -> Data {
        try XCTUnwrap(XCTUnwrap(image).dataProvider?.data) as Data
    }

    /// 回首页再从画册打开，还能接着往回退。
    func testUndoSurvivesReopening() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        model.soundOn = false
        model.start(.find("cat"))
        let engine = try XCTUnwrap(model.engine)
        for i in 0..<30 {
            engine.color = PaintColor.all[i % 2].hex
            engine.fill(at: face)
        }
        engine.tool = .pen
        stroke(engine, from: CGPoint(x: 60, y: 60), to: CGPoint(x: 160, y: 60))
        model.go(.home)
        model.store.flush()
        let art = try XCTUnwrap(ArtStore(root: folder).arts.first)
        model.resume(art)
        let again = try XCTUnwrap(model.engine)
        XCTAssertFalse(again === engine)
        var count = 0
        while again.undo() { count += 1 }
        XCTAssertEqual(count, 31)
        XCTAssertTrue(again.isBlank)
    }

    func testSaveAndReopen() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let engine = cat()
        let store = ArtStore(root: folder)
        store.save(engine)
        store.flush()
        XCTAssertTrue(ArtStore(root: folder).arts.isEmpty, "没动过的画纸不存")

        engine.color = "#34c759"
        engine.fill(at: face)
        engine.tool = .pen
        engine.color = "#ff3b30"
        stroke(engine, from: CGPoint(x: 60, y: 60), to: CGPoint(x: 160, y: 60))
        store.save(engine)
        store.flush()

        let reopened = ArtStore(root: folder)
        let art = try XCTUnwrap(reopened.arts.first)
        XCTAssertNotNil(reopened.thumbnail(art))
        let again = reopened.open(art)
        XCTAssertEqual(again.fills, engine.fills)
        assertColor(try color(again.brushImage(), CGPoint(x: 110, y: 60)), 255, 59, 48)
        reopened.removeAll()
        XCTAssertTrue(ArtStore(root: folder).arts.isEmpty)
    }

    // MARK: 图片变画纸

    /// 发黄、有阴影的照片：线条认得出来，阴影不变成线，每一块能单独填色。
    func testPhotoBecomesPage() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let library = PageLibrary(root: folder)
        let added = await library.add(Demo.snapshot(of: .find("bear")))
        XCTAssertTrue(added)
        let page = try XCTUnwrap(library.pages.first)
        XCTAssertEqual(PageCategory.all.pages(mine: library.pages)[1].id, page.id)

        let engine = PaperEngine(artID: "a", page: page)
        let face = CGPoint(x: 400, y: 200), corner = CGPoint(x: 740, y: 560), ear = CGPoint(x: 268, y: 175)
        engine.color = "#ff9f0a"
        XCTAssertTrue(engine.fill(at: face))
        assertColor(try color(engine.fillImage(), face), 255, 159, 10)
        assertColor(try color(engine.fillImage(), corner), 255, 255, 255)
        assertColor(try color(engine.fillImage(), ear), 255, 255, 255)
        XCTAssertEqual(try color(engine.lineImage(), corner)[3], 0, "阴影不能变成线")

        engine.tool = .pen
        engine.size = 46
        engine.color = "#0a84ff"
        stroke(engine, from: face, to: CGPoint(x: 780, y: 200))
        XCTAssertEqual(try color(engine.brushImage(), CGPoint(x: 440, y: 200))[3], 255)
        XCTAssertEqual(try color(engine.brushImage(), CGPoint(x: 700, y: 200))[3], 0, "不出线")
        XCTAssertTrue(engine.undo())
        XCTAssertTrue(engine.undo())
        XCTAssertTrue(engine.isBlank)

        // 重新启动后还在；有作品在用时只藏起来
        Page.imported = []
        let again = PageLibrary(root: folder)
        XCTAssertEqual(again.pages.map(\.id), [page.id])
        XCTAssertEqual(PaperEngine(artID: "b", page: .find(page.id)).page.id, page.id)
        again.remove(again.pages[0], isUsed: true)
        XCTAssertTrue(again.pages.isEmpty)
        XCTAssertEqual(Page.find(page.id).id, page.id)
        XCTAssertNotNil(Page.find(page.id).loadTrace())
    }

    func testRejectsPicturesWithoutLines() {
        func flat(_ color: UIColor) -> UIImage {
            UIGraphicsImageRenderer(size: CGSize(width: 400, height: 300)).image { context in
                color.setFill()
                context.fill(CGRect(x: 0, y: 0, width: 400, height: 300))
            }
        }
        XCTAssertNil(TracedArt.trace(flat(.white)))
        XCTAssertNil(TracedArt.trace(flat(.black)))
    }

    /// 在图片画纸上画一笔不能太慢。
    func testStrokeSpeedOnPhotoPage() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let library = PageLibrary(root: folder)
        _ = await library.add(Demo.snapshot(of: .find("bear")))
        let engine = PaperEngine(artID: "a", page: try XCTUnwrap(library.pages.first))
        engine.size = 46
        engine.magic = .glitter // 点最多的一种
        for (tool, mirrored) in [(Tool.pen, false), (Tool.crayon, false), (Tool.magic, false), (Tool.magic, true)] {
            engine.tool = tool
            engine.isMirrored = mirrored
            engine.begin(at: CGPoint(x: 300, y: 250))
            let start = Date()
            for i in 1...60 {
                engine.move(to: CGPoint(x: 300 + i * 3, y: 250))
                engine.flush()
            }
            let each = Date().timeIntervalSince(start) / 60 * 1000
            engine.end()
            print("每次移动 \(tool.name)：\(String(format: "%.1f", each)) 毫秒")
            XCTAssertLessThan(each, 40)
        }
    }

    // MARK: 同步新画纸

    /// 改一改自带的内容，当作电脑上更新过的版本。
    private func edited(_ change: (inout [String: Any]) -> Void) throws -> Data {
        var root = try XCTUnwrap(JSONSerialization.jsonObject(with: ContentStore.bundledData) as? [String: Any])
        root["version"] = ContentStore.current.version + 1
        change(&root)
        return try JSONSerialization.data(withJSONObject: root)
    }

    private func addPage(_ root: inout [String: Any]) {
        var pages = root["pages"] as? [[String: Any]] ?? [], categories = root["categories"] as? [[String: Any]] ?? []
        categories.append(["id": "test", "name": "测试分类", "sticker": "fish", "color": "#0a84ff"])
        var page = pages[1]
        page["id"] = "test-page"
        page["name"] = "新来的画"
        page["cat"] = "test"
        pages.append(page)
        root["pages"] = pages
        root["categories"] = categories
    }

    func testSyncAddsPagesAndCategory() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer {
            ContentStore.reset()
            try? FileManager.default.removeItem(at: ContentStore.syncedFile)
            try? FileManager.default.removeItem(at: folder)
        }
        try? FileManager.default.removeItem(at: ContentStore.syncedFile)
        ContentStore.reset()
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        model.soundOn = false
        let before = Page.all.count, data = try edited { root in self.addPage(&root) }
        XCTAssertFalse(PageCategory.visible(mine: []).contains { $0.id == "test" })

        let english = try Data(contentsOf: EnglishPack.bundledFolder.appendingPathComponent("english.json"))
        let voices = try Data(contentsOf: VoicePack.bundledFolder.appendingPathComponent("voices.json"))
        let computer: ContentSync.Fetch = { path in
            if path == "/content.json" { return data }
            if path == "/voices.json" { return voices }
            return path == "/english.json" ? english : Data("[]".utf8)
        }
        await model.sync { computer }
        XCTAssertEqual(model.syncMessage, "来了 1 张新画纸")
        XCTAssertEqual(Page.all.count, before + 1)
        XCTAssertEqual(PageCategory.visible(mine: []).last?.name, "测试分类")
        XCTAssertEqual(model.newPages, ["test-page"])
        XCTAssertEqual(ContentStore.load().pages.count, before + 1, "重开 App 还在")

        await model.sync { computer }
        XCTAssertEqual(model.syncMessage, "已经是最新的了")
        model.tap(.find("test-page"))
        XCTAssertEqual(model.speech.last, "新来的画")
        XCTAssertTrue(model.newPages.isEmpty, "点开过就没有红点了")

        await model.sync { throw ContentSync.Failure.offline }
        XCTAssertTrue(try XCTUnwrap(model.syncMessage).contains("没连上网"))
        await model.sync(quietly: true) { throw ContentSync.Failure.offline }
        XCTAssertNil(model.syncMessage, "自动检查时不打扰")
        XCTAssertEqual(Page.all.count, before + 1, "失败不影响已有的画纸")
    }

    /// 后台下架：图库和分类里都不显示，但还找得到，画过的能打开；空白画纸不能下架。
    func testHiddenPagesLeaveTheShelf() throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer {
            ContentStore.reset()
            try? FileManager.default.removeItem(at: file)
        }
        ContentStore.reset()
        var raw = try XCTUnwrap(JSONSerialization.jsonObject(with: ContentStore.bundledData) as? [String: Any])
        raw["version"] = ContentStore.current.version + 1
        raw["hidden"] = ["trex", "space", "blank", "ultraman"]
        let added = try ContentStore.install(JSONSerialization.data(withJSONObject: raw), to: file)
        XCTAssertEqual(added, [])
        let shown = PageCategory.all.pages(mine: [])
        XCTAssertEqual(shown.first?.id, "blank")
        XCTAssertFalse(shown.contains { $0.id == "trex" || $0.category == "space" || $0.category == "ultraman" })
        XCTAssertFalse(PageCategory.visible(mine: []).contains { $0.id == "space" })
        XCTAssertTrue(PageCategory.visible(mine: []).contains { $0.id == "dino" })
        XCTAssertEqual(Page.find("trex").id, "trex", "画过的还要能打开")
    }

    /// 图片画纸也能同步：取回来、能打开涂色、重开还在；坏的不要。
    func testSyncAddsPictures() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer {
            Page.resetPictures()
            try? FileManager.default.removeItem(at: folder)
        }
        Page.resetPictures()
        let root = try XCTUnwrap(Bundle.main.resourceURL).appendingPathComponent("raster/ultraman-shodai")
        func server(_ id: String, broken: Bool = false) -> ContentSync.Fetch {
            return { path in
                if path == "/raster-pages.json" {
                    return Data("[{\"id\":\"\(id)\",\"name\":\"新图\",\"cat\":\"hero\",\"image\":\"x.png\",\"regions\":26}]".utf8)
                }
                XCTAssertTrue(path.hasPrefix("/raster/\(id)/"))
                if broken { return Data("坏了".utf8) }
                return try Data(contentsOf: root.appendingPathComponent((path as NSString).lastPathComponent))
            }
        }
        let before = Page.bundled.count
        let added = try await Page.fetchPictures(server("new-one"), to: folder)
        XCTAssertEqual(added, ["new-one"])
        XCTAssertEqual(Page.bundled.count, before + 1)
        let page = Page.find("new-one")
        XCTAssertEqual(page.name, "新图")
        XCTAssertNotNil(page.thumbnail)
        XCTAssertTrue(PaperEngine(artID: "a", page: page).fill(at: CGPoint(x: 400, y: 300)))
        let again = try await Page.fetchPictures(server("new-one"), to: folder)
        XCTAssertTrue(again.isEmpty, "已经有的不再取")

        for bad in [server("bad-one", broken: true), server("../up")] {
            let result = try? await Page.fetchPictures(bad, to: folder)
            XCTAssertTrue(result?.isEmpty ?? true)
        }
        XCTAssertEqual(Page.bundled.count, before + 1)
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.appendingPathComponent("bad-one").path))
    }

    // MARK: 玩英语

    /// 涂满颜色、贴了贴纸、画过几笔的画。
    private func painted(_ id: String) -> PaperEngine {
        let engine = PaperEngine(artID: id, page: .find(id))
        Demo.colour(engine)
        Demo.line(engine, .star, "#ffd60a", [CGPoint(x: 400, y: 300), CGPoint(x: 401, y: 300)])
        Demo.line(engine, .star, "#ffd60a", [CGPoint(x: 30, y: 30), CGPoint(x: 31, y: 30)])
        return engine
    }

    private func englishPage(_ lesson: Lesson, save: URL, onExit: @escaping () -> Void = {}) async throws -> EnglishPage {
        let page = EnglishPage(folder: EnglishPack.bundledFolder, saveFile: save, lesson: lesson, mute: .init(sound: true, speech: false), onExit: onExit)
        page.frame = CGRect(x: 0, y: 0, width: 1024, height: 768)
        for _ in 0..<200 where !page.isReady { try await Task.sleep(nanoseconds: 100_000_000) }
        XCTAssertTrue(page.isReady, "英语游戏没有打开")
        return page
    }

    /// 清单里的画纸都在，颜色就是打开看到的那一盒。
    func testEnglishPackMatchesPages() throws {
        let pack = try XCTUnwrap(EnglishPack.manifest(in: EnglishPack.bundledFolder))
        let words = try XCTUnwrap(pack.words), hues = try XCTUnwrap(pack.hues)
        XCTAssertGreaterThan(words.count, 100)
        for id in words.keys { XCTAssertEqual(Page.find(id).id, id) }
        XCTAssertEqual(Set(hues.keys), Set(PaintColor.all.map(\.hex)))
        XCTAssertNil(words["blank"])
        for id in AppModel.gang { XCTAssertNotNil(words[id], id) }
    }

    /// 她的画原样进到游戏里：认得出颜色，贴纸跟着，玩的是她涂的；听懂的词能存下来，返回能回图库。
    func testEnglishPlaysWithHerPainting() async throws {
        let save = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: save) }
        let engine = painted("fish"), art = try XCTUnwrap(EnglishArt(engine)), car = try XCTUnwrap(EnglishArt(painted("car")))
        XCTAssertNotNil(art.body, "贴在鱼身上的")
        XCTAssertNotNil(art.scene, "贴在旁边的")
        XCTAssertLessThan(art.image.count, 900_000)
        let left = expectation(description: "返回")
        let page = try await englishPage(Lesson(start: .play, arts: [art, car]), save: save) { left.fulfill() }
        func ask(_ code: String) async throws -> Any? { try await page.web.evaluateJavaScript(code) }
        let missing = try await ask("Object.keys(LINES).filter(k=>!VOICE['en:'+k]||HELP.test(k)&&!VOICE['zh:'+k]).join()") as? String
        XCTAssertEqual(missing, "", "每句话都要有配音")
        _ = try await page.web.callAsyncJavaScript("for(const a of ARTS)await DBG().prepare(a)", contentWorld: .page)
        let seen = try await ask("DBG().ART.fish.hex") as? [String: String] ?? [:]
        let wrong = engine.fills.filter { $0.key != "bg" && seen[$0.key] != $0.value }
        XCTAssertGreaterThan(engine.fills.count, 8)
        XCTAssertEqual(wrong, [:], "颜色要认对")
        let found = try await ask("Object.entries(DBG().ART.car.hex).length") as? Int
        XCTAssertGreaterThan(found ?? 0, 8)
        _ = try await ask("begin();1")
        for _ in 0..<100 {
            let step = try await ask("window.STEP||''") as? String
            if step == "live" { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        let drawn = try await ask("document.querySelectorAll('#self image').length") as? Int
        XCTAssertGreaterThan(drawn ?? 0, 12, "一块块都是她的画")
        _ = try await ask("DBG().learn('red',true);1")
        for _ in 0..<50 where EnglishPack.note(at: save) == nil { try await Task.sleep(nanoseconds: 50_000_000) }
        XCTAssertTrue(try XCTUnwrap(EnglishPack.note(at: save)).contains("第 1 单元·颜色"))
        _ = try await ask("document.getElementById('back').click();1")
        await fulfillment(of: [left], timeout: 5)

        // 坏的存档不要
        EnglishPack.save("不是存档", to: save)
        XCTAssertTrue(EnglishPack.saved(at: save).contains("red"))
        try Data("坏了".utf8).write(to: save)
        XCTAssertEqual(EnglishPack.saved(at: save), "{}")
        XCTAssertNil(EnglishPack.note(at: save))
    }

    /// 反复打开关掉，每次都要打得开，不能是空白。
    func testEnglishOpensEveryTime() async throws {
        let save = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let lesson = Lesson(start: .play, arts: [try XCTUnwrap(EnglishArt(painted("cat")))])
        var slowest = 0.0
        for turn in 1...10 {
            let began = Date(), page = try await englishPage(lesson, save: save), seconds = Date().timeIntervalSince(began)
            print("第 \(turn) 次打开英语：\(String(format: "%.1f", seconds)) 秒，开了 \(page.openCount) 回")
            slowest = max(slowest, seconds)
            page.close()
        }
        XCTAssertLessThan(slowest, 15)
    }

    /// 画好了能玩，玩完回图库；敲门一天一次，只请以前画好的，不满两种不来。
    func testEnglishComesAfterPaintingAndKnocksOnceADay() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults), tomorrow = Date().addingTimeInterval(86400)
        model.soundOn = false
        func finish(_ id: String) throws {
            model.start(.find(id))
            Demo.colour(try XCTUnwrap(model.engine))
            model.finish()
        }
        func arrive() async throws {
            for _ in 0..<100 where model.lesson == nil { try await Task.sleep(nanoseconds: 50_000_000) }
        }
        try finish("car")
        try finish("trex")
        XCTAssertEqual(model.overlay, .done)
        model.playFinished()
        XCTAssertEqual(model.screen, .english)
        XCTAssertNil(model.overlay)
        try await arrive()
        XCTAssertEqual(model.lesson?.start, .play)
        XCTAssertEqual(model.lesson?.arts.map(\.page), ["trex", "car"], "刚画的在最前，大家都来要用的跟在后面")
        model.go(.home)
        XCTAssertNil(model.lesson)

        model.knockIfDue()
        XCTAssertEqual(model.screen, .home, "今天画的明天才来敲门")
        model.englishOn = false
        model.knockIfDue(now: tomorrow)
        XCTAssertEqual(model.screen, .home, "关掉就不来")
        XCTAssertFalse(model.canPlay(.find("trex")))
        model.englishOn = true
        model.knockIfDue(now: tomorrow)
        XCTAssertEqual(model.screen, .english)
        try await arrive()
        XCTAssertEqual(model.lesson?.start, .knock)
        XCTAssertEqual(Set(model.lesson?.arts.map(\.page) ?? []), ["trex", "car"])
        model.go(.home)
        model.knockIfDue(now: tomorrow)
        XCTAssertEqual(model.screen, .home, "一天只来一次")

        model.clearAlbum()
        try finish("trex")
        try finish("trike")
        model.overlay = nil
        model.go(.home)
        model.knockIfDue(now: tomorrow.addingTimeInterval(86400))
        XCTAssertEqual(model.screen, .home, "都是 dinosaur，没法听名字找")
    }

    /// 英语游戏也能同步：新的换上，旧的、坏的、带路径的都不要。
    func testEnglishSync() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: root) }
        let own = try XCTUnwrap(EnglishPack.manifest(in: EnglishPack.bundledFolder))
        XCTAssertEqual(EnglishPack.current(synced: root).path, EnglishPack.bundledFolder.path)
        let body = Data("<!doctype html><p>新的".utf8)
        func server(version: Int, name: String = "index.html", sent: Data? = nil) throws -> ContentSync.Fetch {
            let hash = SHA256.hash(data: body).map { String(format: "%02x", $0) }.joined()
            let list = try JSONEncoder().encode(EnglishPack.Manifest(version: version, files: [.init(name: name, size: body.count, sha256: hash)]))
            return { path in path == "/english.json" ? list : (sent ?? body) }
        }
        let same = try await EnglishPack.fetch(server(version: own.version), to: root)
        XCTAssertFalse(same)
        for bad in [try server(version: own.version + 5, sent: Data("少了".utf8)), try server(version: own.version + 5, name: "../index.html")] {
            do {
                _ = try await EnglishPack.fetch(bad, to: root)
                XCTFail("坏的不该收")
            } catch {}
        }
        XCTAssertEqual(EnglishPack.current(synced: root).path, EnglishPack.bundledFolder.path)
        for step in 1...2 {
            let fresh = try await EnglishPack.fetch(server(version: own.version + step), to: root)
            XCTAssertTrue(fresh)
            XCTAssertEqual(EnglishPack.current(synced: root).lastPathComponent, String(own.version + step))
        }
        let kept = try FileManager.default.contentsOfDirectory(atPath: root.path)
        XCTAssertEqual(kept.sorted(), [String(own.version + 1), String(own.version + 2)], "正开着的那份先留着")
        // 少了文件就退到上一份，上一份也坏了才用自带的
        try FileManager.default.removeItem(at: EnglishPack.current(synced: root).appendingPathComponent("index.html"))
        XCTAssertEqual(EnglishPack.current(synced: root).lastPathComponent, String(own.version + 1))
        try FileManager.default.removeItem(at: EnglishPack.current(synced: root).appendingPathComponent("index.html"))
        XCTAssertEqual(EnglishPack.current(synced: root).path, EnglishPack.bundledFolder.path)
    }

    func testExportsEachArtOnce() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        for _ in 0..<2 {
            let engine = cat()
            engine.fill(at: face)
            model.store.save(engine)
        }
        var sizes: [CGFloat] = []
        await model.exportArts { sizes.append($0.size.width) }
        XCTAssertEqual(sizes, [1600, 1600])
        XCTAssertEqual(model.exportMessage, "存好了 2 张")
        await model.exportArts { sizes.append($0.size.width) }
        XCTAssertEqual(sizes.count, 2, "存过的不重复存")
        let engine = model.store.open(try XCTUnwrap(model.store.arts.first))
        engine.fill(at: CGPoint(x: 10, y: 10))
        model.store.save(engine)
        await model.exportArts { _ in throw PhotoAlbum.NotAllowed() }
        XCTAssertTrue(try XCTUnwrap(model.exportMessage).contains("设置"))
        await model.exportArts { sizes.append($0.size.width) }
        XCTAssertEqual(sizes.count, 3, "改过的再存一次")
    }

    func testBrokenContentIsRefused() throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let before = ContentStore.current.version
        func breakPage(_ key: String, _ value: Any) throws -> Data {
            try edited { root in
                var pages = root["pages"] as? [[String: Any]] ?? []
                pages[1][key] = value
                root["pages"] = pages
            }
        }
        let bad = [Data("<html>".utf8), try breakPage("lines", "M 1 2 X 3"), try breakPage("lines", "M 1"),
                   try breakPage("id", "bear"), try breakPage("regions", [String]()), try edited { root in root["pages"] = [Any]() }]
        for data in bad { XCTAssertThrowsError(try ContentStore.install(data, to: file)) }
        XCTAssertNil(try ContentStore.install(ContentStore.bundledData, to: file), "一样的版本不重装")
        XCTAssertEqual(ContentStore.current.version, before)
        XCTAssertFalse(FileManager.default.fileExists(atPath: file.path))
        try Data("坏了".utf8).write(to: file)
        XCTAssertEqual(ContentStore.load(synced: file).version, ContentStore.load(synced: URL(fileURLWithPath: "/none")).version)
    }

    /// 几个地址挨个试，第一个通的就用它；都不通才算没连上。
    func testTriesEachAddress() async throws {
        let homes = ContentSync.homes(in: "https://a.example/k https://b.example/k ${X} http://c.example")
        XCTAssertEqual(homes.map(\.host), ["a.example", "b.example"])
        XCTAssertEqual(ContentSync.homes(in: "${SYNC_URL}"), [])
        let fetch = try await ContentSync.firstAlive(homes) { path, home in
            guard home.host == "b.example" else { throw ContentSync.Failure.offline }
            return Data(path.utf8)
        }
        let got = try await fetch("/content.json")
        XCTAssertEqual(got, Data("/content.json".utf8))
        do {
            _ = try await ContentSync.firstAlive(homes) { _, _ in throw ContentSync.Failure.offline }
            XCTFail("都不通，不该算成功")
        } catch { XCTAssertTrue(error is ContentSync.Failure) }
    }

    /// 描述文件是签过名的，前后都有乱码，要能从中间找到到期日。
    func testReadsExpiry() throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: file) }
        let text = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><plist version=\"1.0\"><dict><key>ExpirationDate</key><date>2026-12-26T10:00:00Z</date></dict></plist>"
        try (Data([0x30, 0x82, 0xff, 0x00]) + Data(text.utf8) + Data([0xa0, 0x00, 0xfe])).write(to: file)
        XCTAssertEqual(ContentSync.expiry(of: file)?.timeIntervalSince1970, 1_798_279_200)
        try Data("坏了".utf8).write(to: file)
        XCTAssertNil(ContentSync.expiry(of: file))
        XCTAssertNil(ContentSync.expiry(of: nil))
    }

    /// 真的走一遍网络请求：地址拼得对，只认 200。
    func testDownloadsFromWeb() async throws {
        final class Web: URLProtocol {
            static let content = ContentStore.bundledData
            override class func canInit(with request: URLRequest) -> Bool { true }
            override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
            override func startLoading() {
                guard let url = request.url else { return }
                let ok = url.absoluteString == "https://example.com/key/raster/new-one/lines.png" && request.value(forHTTPHeaderField: "X-App") == "1.1"
                if url.lastPathComponent == "offline" {
                    client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet))
                    return
                }
                if let reply = HTTPURLResponse(url: url, statusCode: ok ? 200 : 404, httpVersion: nil, headerFields: nil) {
                    client?.urlProtocol(self, didReceive: reply, cacheStoragePolicy: .notAllowed)
                }
                client?.urlProtocol(self, didLoad: Self.content)
                client?.urlProtocolDidFinishLoading(self)
            }
            override func stopLoading() {}
        }
        let setup = URLSessionConfiguration.ephemeral
        setup.protocolClasses = [Web.self]
        let session = URLSession(configuration: setup), home = try XCTUnwrap(URL(string: "https://example.com/key"))
        let got = try await ContentSync.get("/raster/new-one/lines.png", from: home, headers: ["X-App": "1.1"], session: session)
        XCTAssertEqual(got, Web.content)
        XCTAssertEqual(Set(ContentSync.versions().keys), ["X-App", "X-Content", "X-English", "X-Expires"], "只报版本号和到期日，别的不发")
        XCTAssertEqual(ContentSync.versions()["X-Content"], String(ContentStore.current.version))
        for path in ["/none.json", "/offline"] {
            do {
                _ = try await ContentSync.get(path, from: home, session: session)
                XCTFail("\(path) 不该取到")
            } catch { XCTAssertTrue(error is ContentSync.Failure) }
        }
    }

    // MARK: 动起来

    func testEveryPageHasActors() {
        let kinds: Set = ["wobble", "fly", "drive", "sail", "swim", "flutter", "planet", "mill", "count", "bounce"]
        for page in Page.all where page.id != "blank" {
            XCTAssertTrue(kinds.contains(page.kind), page.name)
            XCTAssertEqual(page.parts.flatMap(\.regions).sorted(), Array(page.regions.indices), page.name)
            XCTAssertTrue(page.parts.contains { $0.role == "body" || $0.role == "item" }, page.name)
        }
        XCTAssertEqual(Page.find("count7").parts.filter { $0.role == "item" }.count, 7)
    }

    /// 动的是孩子画好的样子：颜色、笔迹、贴纸跟着主角走，天上的留在背景，主角走开后不留影子。
    func testActorCarriesChildsWork() throws {
        let engine = PaperEngine(artID: "a", page: .find("trex"))
        let head = CGPoint(x: 180, y: 150), sky = CGPoint(x: 560, y: 120), cheek = CGPoint(x: 300, y: 180)
        engine.color = "#34c759"
        engine.fill(at: head)
        engine.color = "#5ac8fa"
        engine.fill(at: sky)
        engine.tool = .pen
        engine.color = "#ff3b30"
        engine.size = 12
        engine.begin(at: cheek)
        engine.end()
        engine.begin(at: CGPoint(x: 560, y: 200))
        engine.end()
        engine.tool = .star
        engine.color = "#a259e6"
        for p in [CGPoint(x: 180, y: 190), CGPoint(x: 480, y: 120)] {
            engine.begin(at: p)
            engine.end()
        }
        let show = try XCTUnwrap(Performance(engine))
        XCTAssertEqual(show.actors.count, 1)
        let body = show.actors[0].image
        assertColor(try color(body, head), 52, 199, 89)
        assertColor(try color(body, cheek), 255, 59, 48)
        assertColor(try color(body, CGPoint(x: 180, y: 190)), 162, 89, 230)
        XCTAssertEqual(try color(body, sky)[3], 0)
        for p in [head, cheek, CGPoint(x: 180, y: 190)] { assertColor(try color(show.back, p), 90, 200, 250) }
        assertColor(try color(show.back, CGPoint(x: 560, y: 200)), 255, 59, 48)
        assertColor(try color(show.back, CGPoint(x: 480, y: 120)), 162, 89, 230)
    }

    /// 每张画纸都从头演到尾，数数的要刚好数完，结束时回到原位。
    func testEveryPagePlaysThrough() throws {
        for page in Page.all {
            let engine = PaperEngine(artID: "a", page: page)
            let scene = PlayScene(try XCTUnwrap(Performance(engine), page.name))
            var counted: [Int] = [], finished = 0
            scene.onCount = { counted.append($0) }
            scene.onFinish = { finished += 1 }
            // 只看演完后还看得见的：背景、主角、前景。星星、烟和数字这时应该都藏起来了
            let nodes = scene.children, before = nodes.map(\.position)
            for i in 0...120 { scene.update(100 + Double(i) * 0.1) }
            XCTAssertEqual(finished, 1, page.name)
            let items = page.parts.filter { $0.role == "item" }.count
            XCTAssertEqual(counted, items > 0 ? Array(1...items) : [], page.name)
            let visible = nodes.indices.filter { !nodes[$0].isHidden && nodes[$0].alpha > 0 }
            XCTAssertEqual(visible.count, max(2, page.parts.count + (page.parts.contains { $0.role == "back" } ? 0 : 1)), page.name)
            for i in visible {
                XCTAssertEqual(before[i].x, nodes[i].position.x, accuracy: 0.01, page.name)
                XCTAssertEqual(before[i].y, nodes[i].position.y, accuracy: 0.01, page.name)
            }
        }
    }

    // MARK: 朗读

    /// App 会念的每一句都有配好的声音，能播放。
    func testEveryLineHasVoice() throws {
        var lines = (Page.all + Page.bundled).map(\.spokenName) + ContentStore.current.categories.map(\.name)
        lines += StickerKind.all.map(\.name) + Tool.allCases.map(\.name) + MagicKind.allCases.map(\.name)
        lines += ColorBox.all.flatMap(\.colors).map { PaintColor.spokenName($0.hex) } + ColorBox.all.map { $0.name + "的颜色" }
        lines += Speech.numbers + Speech.Line.allCases.map(\.rawValue)
        let pack = try XCTUnwrap(EnglishPack.manifest(in: EnglishPack.bundledFolder))
        let words = try XCTUnwrap(pack.words), hues = try XCTUnwrap(pack.hues)
        lines += Set(words.values).union(hues.values).map { Speech.english($0) }
        lines += Set(words.values).flatMap { word in // 我的世界里听音找画的整句
            ["en:find-", "en:its-", "zh:find-"].map { $0 + word.replacingOccurrences(of: " ", with: "-") }
        }
        XCTAssertEqual(lines.filter { VoicePack.clip(for: $0) == nil }, [], "这些还没配音")
        for line in Set(lines) {
            let player = try AVAudioPlayer(contentsOf: XCTUnwrap(VoicePack.clip(for: line)))
            XCTAssertTrue((0.2...6).contains(player.duration), "\(line) \(player.duration) 秒")
        }
        XCTAssertNil(VoicePack.clip(for: "没配过的话"))
    }

    /// 新画纸的声音跟着同步；已经有的不重复取，名字不对的不收。
    func testVoicesSync() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let old = try XCTUnwrap(VoicePack.bundled["小猫"]), sound = Data("声音".utf8)
        func server(_ file: String, size: Int) throws -> ContentSync.Fetch {
            let list = try JSONEncoder().encode(["小猫": old, "美人鱼公主": VoicePack.Clip(file: file, size: size)])
            return { path in path == "/voices.json" ? list : sound }
        }
        for bad in [try server("../a.mp3", size: sound.count), try server("0123456789abcdef.mp3", size: 99)] {
            do {
                _ = try await VoicePack.fetch(bad, to: folder)
                XCTFail("坏的不该收")
            } catch {}
        }
        let good = try server("0123456789abcdef.mp3", size: sound.count)
        let first = try await VoicePack.fetch(good, to: folder), second = try await VoicePack.fetch(good, to: folder)
        XCTAssertEqual([first, second], [1, 0])
        XCTAssertEqual(try Data(contentsOf: folder.appendingPathComponent("0123456789abcdef.mp3")), sound)
    }

    func testSpokenNames() {
        XCTAssertEqual(Page.find("trex").spokenName, "霸王龙")
        XCTAssertEqual(Page.find("count3").spokenName, "三颗恐龙蛋")
        XCTAssertEqual(Page.find("greatwall").spokenName, "中国，长城")
        XCTAssertEqual(PaintColor.spokenName("#ff3b30"), "红色")
        XCTAssertEqual(PaintColor.spokenName("#ffd9b8"), "肤色")
        XCTAssertEqual(PaintColor.spokenName("#d9601a"), "南瓜色")
        for page in Page.all { XCTAssertFalse(page.spokenName.contains { ($0.isASCII && $0.isNumber) || $0 == " " }, page.name) }
    }

    func testSpeaksWhatChildPicks() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        model.soundOn = false
        XCTAssertTrue(model.speechOn, "默认打开")
        XCTAssertTrue(model.englishOn, "默认打开")
        model.englishOn = false
        model.pick(category: .dino)
        XCTAssertEqual(model.speech.last, "恐龙")
        model.tap(.find("stego"))
        XCTAssertEqual(model.speech.last, "剑龙")
        model.pick(color: "#34c759")
        XCTAssertEqual(model.speech.last, "绿色")
        model.pick(tool: .crayon)
        XCTAssertEqual(model.speech.last, "蜡笔")
        model.pick(tool: .magic)
        XCTAssertEqual(model.speech.last, "魔法笔")
        XCTAssertTrue(model.isPickingMagic)
        model.pick(magic: .glitter)
        XCTAssertEqual(model.speech.last, "闪光笔")
        XCTAssertFalse(model.isPickingMagic)
        XCTAssertEqual(model.engine?.magic, .glitter)
        model.pick(tool: .star)
        XCTAssertEqual(model.speech.last, "贴纸")
        model.pick(sticker: "crown")
        XCTAssertEqual(model.speech.last, "皇冠")
        model.speech.praise(.find("stego"))
        XCTAssertTrue(try XCTUnwrap(model.speech.last).hasPrefix("剑龙画好啦"))

        // 开着英语：先念中文名再念英文词，颜色念英文；没有英文名的照旧
        model.englishOn = true
        model.start(.find("stego"))
        XCTAssertEqual(model.speech.last, "剑龙en:dinosaur")
        model.pick(color: "#34c759")
        XCTAssertEqual(model.speech.last, "en:green")
        model.pick(color: "#d9601a")
        XCTAssertEqual(model.speech.last, "南瓜色")
        model.start(.find("blank"))
        model.pick(color: "#34c759")
        XCTAssertEqual(model.speech.last, "绿色", "空白画纸不玩英语")

        model.speechOn = false
        model.pick(color: "#ff3b30")
        XCTAssertNotEqual(model.speech.last, "红色", "关掉就不念")
        XCTAssertFalse(defaults.bool(forKey: "speech"))
    }

    // MARK: 描线

    /// 每张描线画纸都能从头描到尾；描完之前不能涂色，也不存。
    func testEveryTracePageCanBeTraced() throws {
        let pages = Page.all.filter { !$0.trace.isEmpty }
        XCTAssertEqual(pages.count, 30)
        for page in pages {
            let engine = PaperEngine(artID: "a", page: page)
            let strokes = try XCTUnwrap(engine.guide?.strokes, page.name)
            XCTAssertEqual(strokes.count, page.trace.count, page.name)
            XCTAssertFalse(engine.fill(at: CGPoint(x: 400, y: 300)), page.name)
            engine.tool = .pen
            engine.begin(at: CGPoint(x: 400, y: 300))
            XCTAssertFalse(engine.isDrawing, page.name)
            var strokesDone = 0, finished = 0
            engine.onTrace = { if $0 == .strokeDone { strokesDone += 1 } else if $0 == .allDone { finished += 1 } }
            for points in strokes {
                XCTAssertTrue(engine.isBlank, page.name)
                // 手抖：在虚线两边各偏 20，隔几个点才来一次，像描得很快
                var last = points[0]
                for (i, p) in points.enumerated() where i.isMultiple(of: 5) || i == points.count - 1 {
                    let shake: CGFloat = i.isMultiple(of: 2) ? 14 : -14
                    let next = CGPoint(x: p.x + shake, y: p.y + shake)
                    engine.follow(from: last, to: next)
                    last = next
                }
            }
            XCTAssertNil(engine.guide, page.name)
            XCTAssertEqual(finished, 1, page.name)
            XCTAssertEqual(strokesDone, strokes.count - 1, page.name)
            XCTAssertTrue(engine.isTraced, page.name)
            XCTAssertFalse(engine.isBlank, page.name)
            engine.tool = .fill
            engine.color = "#ff3b30"
            XCTAssertTrue(engine.fill(at: CGPoint(x: 4, y: 4)), page.name)
        }
    }

    func testTraceIsForgivingButNotSkippable() throws {
        let sun = PaperEngine(artID: "a", page: .find("t-sun"))
        // 离线很远，或者直接点到对面，都不往前走
        sun.follow(from: CGPoint(x: 400, y: 300), to: CGPoint(x: 400, y: 300))
        sun.follow(from: CGPoint(x: 550, y: 300), to: CGPoint(x: 550, y: 300))
        XCTAssertEqual(sun.guide?.reached, 0)
        // 圆形反着描也行
        let back = try XCTUnwrap(sun.guide?.strokes.first).reversed()
        for (a, b) in zip(back, back.dropFirst()) { sun.follow(from: a, to: b) }
        XCTAssertTrue(sun.isTraced)
        // 数字要按写法来
        let zero = PaperEngine(artID: "a", page: .find("num0"))
        let wrong = try XCTUnwrap(zero.guide?.strokes.first).reversed()
        for (a, b) in zip(wrong, wrong.dropFirst()) { zero.follow(from: a, to: b) }
        XCTAssertFalse(zero.isTraced)
    }

    func testTracedPageIsSavedAndReopened() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        model.soundOn = false
        let page = Page.find("num1")
        model.tap(page)
        XCTAssertEqual(model.speech.last, "数字一跟着小球描一描！")
        model.finish()
        XCTAssertNil(model.overlay, "没描完不算画好")
        let engine = try XCTUnwrap(model.engine), points = try XCTUnwrap(engine.guide?.strokes.first)
        for (a, b) in zip(points, points.dropFirst()) { engine.follow(from: a, to: b) }
        model.traced(.allDone)
        XCTAssertEqual(model.speech.last, "描好啦！来涂颜色吧！")
        XCTAssertEqual(model.tool, .fill)
        model.go(.home)
        XCTAssertNotNil(model.store.progress["num1"])
        model.tap(page)
        XCTAssertEqual(model.engine?.isTraced, true, "再打开不用重新描")
        model.store.flush()
        XCTAssertEqual(ArtStore(root: folder).arts.first?.traced, true)
    }

    // MARK: 对称画

    /// 左边画什么，右边就有什么；一次撤销两边一起退；“不出线”两边各管各的。
    func testMirrorPaintsBothSides() throws {
        for kind in [Tool.pen, .crayon, .magic] {
            let engine = PaperEngine(artID: "a", page: .find("blank"))
            engine.isMirrored = true
            engine.tool = kind
            engine.magic = .glitter
            engine.color = "#ff3b30"
            stroke(engine, from: CGPoint(x: 80, y: 100), to: CGPoint(x: 300, y: 400))
            var left = 0, right = 0
            for i in 0..<10 {
                let p = CGPoint(x: 91 + i * 22, y: 115 + i * 30)
                if try color(engine.brushImage(), p)[3] > 0 { left += 1 }
                if try color(engine.brushImage(), PaperEngine.across(p))[3] > 0 { right += 1 }
            }
            XCTAssertGreaterThan(left, 7, kind.name)
            XCTAssertGreaterThan(right, 7, kind.name)
            XCTAssertTrue(engine.undo())
            XCTAssertNil(engine.brushImage(), kind.name)
        }

        let engine = cat() // 小猫左右对称
        engine.isMirrored = true
        engine.color = "#ff8fa3"
        let ear = CGPoint(x: 270, y: 140)
        XCTAssertTrue(engine.fill(at: ear))
        assertColor(try color(engine.fillImage(), ear), 255, 143, 163)
        assertColor(try color(engine.fillImage(), PaperEngine.across(ear)), 255, 143, 163)
        XCTAssertEqual(engine.fills.count, 2)
        engine.tool = .eraser
        engine.begin(at: ear)
        engine.end()
        XCTAssertTrue(engine.fills.isEmpty, "橡皮点一下，两边都清掉")
        engine.undo()
        XCTAssertEqual(engine.fills.count, 2)
        engine.undo()
        XCTAssertTrue(engine.fills.isEmpty)

        engine.tool = .pen
        engine.size = 46
        stroke(engine, from: ear, to: CGPoint(x: 270, y: 20))
        for p in [CGPoint(x: 270, y: 25), CGPoint(x: 530, y: 25)] {
            XCTAssertEqual(try color(engine.brushImage(), p)[3], 0, "没有出线")
        }
        engine.tool = .star
        engine.begin(at: CGPoint(x: 100, y: 500))
        engine.end()
        XCTAssertEqual(engine.stickers.map(\.x).sorted(), [100, 700])
        engine.begin(at: CGPoint(x: 400, y: 500))
        engine.end()
        XCTAssertEqual(engine.stickers.count, 3, "正中间只贴一张")

        let replay = try XCTUnwrap(Replay(engine))
        while replay.advance(0.1) {}
        XCTAssertEqual(replay.engine.fills, engine.fills)
        XCTAssertEqual(replay.engine.stickers, engine.stickers)
        XCTAssertEqual(try color(replay.engine.brushImage(), CGPoint(x: 530, y: 138)), try color(engine.brushImage(), CGPoint(x: 530, y: 138)))
    }

    // MARK: 回放

    /// 照着记录重画一遍，结果和原来一样；撤销掉的不放。
    func testReplayMatchesDrawing() throws {
        let engine = cat()
        engine.color = "#ff9f0a"
        engine.fill(at: face)
        engine.tool = .pen
        engine.size = 46
        stroke(engine, from: CGPoint(x: 60, y: 60), to: CGPoint(x: 700, y: 60))
        for kind in MagicKind.allCases {
            engine.tool = .magic
            engine.magic = kind
            stroke(engine, from: face, to: CGPoint(x: 460, y: 330))
        }
        engine.tool = .star
        stroke(engine, from: CGPoint(x: 80, y: 500), to: CGPoint(x: 400, y: 520))
        engine.tool = .eraser
        stroke(engine, from: CGPoint(x: 300, y: 60), to: CGPoint(x: 360, y: 60))
        engine.tool = .pen
        stroke(engine, from: CGPoint(x: 60, y: 560), to: CGPoint(x: 700, y: 560))
        engine.undo()
        XCTAssertEqual(engine.log?.count, 12)

        let replay = try XCTUnwrap(Replay(engine))
        var seconds = 0.0
        while replay.advance(0.1) { seconds += 0.1 }
        XCTAssertLessThanOrEqual(seconds, Replay.longest + 0.5)
        let copy = replay.engine
        XCTAssertFalse(copy.isDrawing)
        XCTAssertEqual(copy.fills, engine.fills)
        XCTAssertEqual(copy.stickers, engine.stickers)
        // 点的位置存成四分之一格，边缘会差一点点，比较缩小后的图
        let a = try XCTUnwrap(engine.composed(scale: 0.25)?.cgImage), b = try XCTUnwrap(copy.composed(scale: 0.25)?.cgImage)
        let x = try bytes(a), y = try bytes(b)
        XCTAssertEqual(x.count, y.count)
        var different = 0
        for (p, q) in zip(x, y) {
            let gap = Int(p) - Int(q)
            if gap > 48 || gap < -48 { different += 1 }
        }
        XCTAssertLessThan(Double(different) / Double(x.count), 0.005)
        XCTAssertTrue(copy.history.steps.isEmpty, "回放不留撤销记录")
    }

    func testReplayIsSavedWithArt() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = ArtStore(root: folder), engine = cat()
        engine.fill(at: face)
        engine.tool = .magic
        stroke(engine, from: face, to: CGPoint(x: 460, y: 330))
        store.save(engine)
        let again = store.open(try XCTUnwrap(store.arts.first))
        XCTAssertEqual(again.log, engine.log)
        again.tool = .pen
        stroke(again, from: face, to: CGPoint(x: 420, y: 330))
        XCTAssertEqual(again.log?.count, 3)
        XCTAssertNotNil(Replay(again))

        // 以前画的没有记录，就不给回放
        store.save(again)
        store.flush()
        try FileManager.default.removeItem(at: folder.appendingPathComponent(engine.artID).appendingPathComponent("log.json"))
        let old = store.open(try XCTUnwrap(store.arts.first))
        XCTAssertNil(old.log)
        old.fill(at: CGPoint(x: 10, y: 10))
        XCTAssertNil(Replay(old))
    }

    // MARK: 颜色和贴纸

    func testColorsAndStickersAreComplete() {
        XCTAssertEqual(ColorBox.all.map(\.colors.count), [14, 14, 14])
        XCTAssertEqual(Set(ColorBox.all.flatMap(\.colors).map(\.hex)).count, 42, "没有重复的颜色")
        XCTAssertEqual(StickerKind.all.count, 24)
        XCTAssertEqual(Set(StickerKind.all.map(\.id)).count, 24)
    }

    /// 贴在脸和背景的交界处也是完整的一张；能撤销，能用橡皮揭掉，填色不受影响。
    func testStickerIsWholeAndRemovable() throws {
        let engine = cat()
        engine.fill(at: face)
        let edge = CGPoint(x: 590, y: 330) // 脸的最右边
        engine.tool = .star
        engine.stickerKind = "smile"
        engine.color = "#0a84ff"
        engine.begin(at: edge)
        engine.end()
        XCTAssertNil(engine.brushImage(), "贴纸不画在笔迹层")
        for dx in [-18.0, 18] { // 笑脸两侧，一边在脸上一边在脸外
            assertColor(try color(engine.stickerImage(), CGPoint(x: edge.x + dx, y: edge.y - 18)), 10, 132, 255)
        }
        assertColor(try color(engine.composed(scale: 2)?.cgImage, CGPoint(x: edge.x, y: edge.y - 28)), 10, 132, 255)

        XCTAssertTrue(engine.undo())
        XCTAssertTrue(engine.stickers.isEmpty)
        engine.begin(at: edge)
        engine.end()
        let inside = CGPoint(x: 560, y: 330)
        engine.begin(at: inside)
        engine.end()
        engine.tool = .eraser
        engine.begin(at: inside)
        engine.end()
        XCTAssertTrue(engine.stickers.isEmpty)
        XCTAssertNotNil(engine.fills["4"], "揭贴纸时不清填色")
        XCTAssertTrue(engine.undo())
        XCTAssertEqual(engine.stickers.count, 2)
    }

    func testStickersAreSaved() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let engine = cat()
        engine.tool = .star
        for kind in StickerKind.all {
            engine.stickerKind = kind.id
            engine.begin(at: face)
            engine.end()
        }
        XCTAssertFalse(engine.isBlank)
        let store = ArtStore(root: folder)
        store.save(engine)
        store.flush()
        let again = ArtStore(root: folder)
        XCTAssertEqual(again.open(again.arts[0]).stickers, engine.stickers)
        XCTAssertNotNil(again.progress["cat"])
    }

    // MARK: 进度

    func testProgressFollowsPainting() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        model.soundOn = false
        let page = Page.find("cat")
        XCTAssertNil(model.store.progress["cat"])

        // 看一眼就退出，不算画过
        model.tap(page)
        model.go(.home)
        XCTAssertNil(model.store.progress["cat"])

        model.tap(page)
        let first = try XCTUnwrap(model.engine)
        first.color = "#ff9f0a"
        first.fill(at: face)
        first.tool = .pen
        stroke(first, from: CGPoint(x: 330, y: 300), to: CGPoint(x: 335, y: 305))
        first.tool = .fill
        first.fill(at: CGPoint(x: 10, y: 10)) // 背景不算进度
        model.go(.home)
        var progress = try XCTUnwrap(model.store.progress["cat"])
        XCTAssertEqual(progress.fraction, 2.0 / 13, accuracy: 0.001)
        XCTAssertFalse(progress.isDone)

        // 再点就接着画同一张；撤销后进度跟着退
        model.tap(page)
        XCTAssertEqual(model.engine?.artID, first.artID)
        model.undo()
        model.undo()
        model.go(.home)
        progress = try XCTUnwrap(model.store.progress["cat"])
        XCTAssertEqual(progress.fraction, 1.0 / 13, accuracy: 0.001)

        // 没有新改动直接点“画好了”，也要记住
        model.tap(page)
        model.finish()
        model.overlay = nil
        model.go(.home)
        XCTAssertEqual(model.store.progress["cat"]?.isDone, true)
        model.tap(page)
        XCTAssertEqual(model.overlay, .again)

        // 画张新的：星星留着，再点直接接着画新的那张
        model.overlay = nil
        model.start(page)
        model.engine?.fill(at: face)
        model.go(.home)
        XCTAssertEqual(model.store.progress["cat"]?.isDone, true)
        XCTAssertNotEqual(model.store.progress["cat"]?.latest.id, first.artID)
        model.tap(page)
        XCTAssertNil(model.overlay)

        model.store.flush()
        XCTAssertEqual(ArtStore(root: folder).progress["cat"]?.isDone, true)
        model.clearAlbum()
        XCTAssertTrue(model.store.progress.isEmpty)
    }

    /// 画好后直接推荐没画过的，同类优先；点一下就开始。
    func testSuggestsNextPages() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), library: PageLibrary(root: folder.appendingPathComponent("pages")),
                             defaults: defaults)
        model.soundOn = false
        func paint(_ page: Page) throws {
            model.start(page)
            let engine = try XCTUnwrap(model.engine)
            engine.tool = .fill
            engine.color = "#ff9f0a"
            engine.fill(at: CGPoint(x: 10, y: 10))
            model.finish()
        }
        let animals = PageCategory.animal.pages(mine: []).filter { $0.id != "blank" }
        try paint(animals[1])
        XCTAssertEqual(model.nextPages.prefix(2).map(\.id), [animals[2].id, animals[3].id], "从后面接着来")
        XCTAssertEqual(model.nextPages.last?.id, animals[0].id, "再绕回前面没画的")

        let next = try XCTUnwrap(model.nextPages.first)
        model.paintNext(next)
        XCTAssertNil(model.overlay)
        XCTAssertEqual(model.screen, .draw)
        XCTAssertEqual(model.engine?.page.id, next.id)
        XCTAssertEqual(model.lastPage, next.id)

        for page in animals where page.id != animals[1].id { try paint(page) }
        XCTAssertEqual(model.nextPages.count, 3, "这一类画完了，从别的分类补")
        XCTAssertFalse(model.nextPages.contains { $0.category == "animal" || $0.id == "blank" })
    }

    /// 装新版之前画的作品没有进度信息，也要能读出来。
    func testOldArtStillOpens() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let art = folder.appendingPathComponent("old", isDirectory: true)
        try FileManager.default.createDirectory(at: art, withIntermediateDirectories: true)
        let json = ##"{"id":"old","page":"cat","fills":{"4":"#ff9f0a","bg":"#5ac8fa"},"hasBrush":false,"updated":700000000}"##
        try Data(json.utf8).write(to: art.appendingPathComponent("art.json"))
        let store = ArtStore(root: folder)
        XCTAssertEqual(store.arts.count, 1)
        XCTAssertEqual(try XCTUnwrap(store.progress["cat"]).fraction, 1.0 / 13, accuracy: 0.001)
        XCTAssertEqual(store.open(store.arts[0]).fills["4"], "#ff9f0a")
    }

    func testNightHours() {
        XCTAssertTrue(AppModel.isNight(hour: 6))
        XCTAssertFalse(AppModel.isNight(hour: 7))
        XCTAssertFalse(AppModel.isNight(hour: 18))
        XCTAssertTrue(AppModel.isNight(hour: 19))
    }

    func testRestReminderOnlyCountsDrawing() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let defaults = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        let model = AppModel(store: ArtStore(root: folder), defaults: defaults)
        model.soundOn = false
        model.restMinutes = 10
        model.tick(seconds: 700)
        XCTAssertNil(model.overlay)
        model.start(.find("cat"))
        model.tick(seconds: 595)
        XCTAssertNil(model.overlay)
        model.tick(seconds: 5)
        XCTAssertEqual(model.overlay, .rest)
    }
}

/// 测试里用得到的分类。
extension PageCategory {
    static var hero: Self { named("hero") }
    static var dino: Self { named("dino") }
    static var count: Self { named("count") }
    static var space: Self { named("space") }
    static var house: Self { named("house") }
    static var world: Self { named("world") }
    static var animal: Self { named("animal") }
    static var ultraman: Self { named("ultraman") }
    static var kaiju: Self { named("kaiju") }
}
