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
        XCTAssertEqual(Page.all.count, 13)
        XCTAssertEqual(Page.all.first?.id, "blank")
        for page in Page.all where page.id != "blank" {
            XCTAssertGreaterThanOrEqual(page.regions.count, 8, page.name)
            XCTAssertFalse(page.regions.contains { $0.isEmpty }, page.name)
            XCTAssertNotNil(page.thumbnail)
        }
        XCTAssertEqual(PageCategory.animal.pages.map(\.id), ["blank", "cat", "bear", "fish", "butterfly"])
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
        for tool in Tool.allCases where tool != .fill && tool != .eraser {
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

    func testUndoLimit() {
        let engine = cat()
        for i in 0..<20 {
            engine.color = PaintColor.all[i % 2].hex
            engine.fill(at: face)
        }
        var count = 0
        while engine.undo() { count += 1 }
        XCTAssertEqual(count, PaperEngine.undoLimit)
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
