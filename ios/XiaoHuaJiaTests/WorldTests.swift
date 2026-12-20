import XCTest
import UIKit
@testable import XiaoHuaJia

@MainActor
final class WorldTests: XCTestCase {
    func testOriginalsPersistAndWordsUseLatestCompletedDrawing() throws {
        let id = UUID().uuidString
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(id)
        let defaults = try XCTUnwrap(UserDefaults(suiteName: id))
        defer {
            defaults.removePersistentDomain(forName: id)
            try? FileManager.default.removeItem(at: root)
        }
        let model = AppModel(store: ArtStore(root: root), defaults: defaults)
        model.soundOn = false
        model.speech.enabled = false
        XCTAssertEqual(model.screen, .home)
        XCTAssertNotNil(UIImage(named: "Meadow"))
        for page in ["cat", "fish", "cat", "car"] {
            model.start(.find(page))
            Demo.colour(try XCTUnwrap(model.engine))
            if page != "car" {
                model.finish()
                model.overlay = nil
            }
            model.go(.home)
        }
        model.store.flush()
        let arts = model.store.arts
        guard arts.count == 4 else { return XCTFail("草稿和三张成品都应保存") }
        XCTAssertEqual(model.store.vocabulary.map(\.page), ["cat", "fish"])
        XCTAssertEqual(model.store.vocabulary.first?.id, arts[1].id)
        XCTAssertEqual(model.meadowIDs, [arts[3].id, arts[2].id, arts[1].id])
        let cat = try XCTUnwrap(Meadow.figure(arts[1], store: model.store))
        XCTAssertFalse(cat.isWhole)
        XCTAssertLessThan(cat.image.size.width, 640, "四周透明的地方裁掉")
        XCTAssertGreaterThan(cat.image.size.height, 100)
        XCTAssertTrue(Meadow.figure(arts[1], store: model.store) === cat, "抠过的不重复抠")
        model.go(.world)
        model.place(arts[2].id, at: 0)
        let reopened = AppModel(store: ArtStore(root: root), defaults: defaults)
        XCTAssertEqual(reopened.meadowIDs, [arts[2].id, arts[3].id, arts[1].id])
        reopened.go(.world)
        reopened.play(arts[1])
        XCTAssertEqual(reopened.englishReturn, .world)
        reopened.go(reopened.englishReturn)
        XCTAssertEqual(reopened.screen, .world)
        reopened.clearAlbum()
        XCTAssertTrue(reopened.meadowIDs.isEmpty)
        XCTAssertTrue(reopened.store.vocabulary.isEmpty)
        XCTAssertNil(defaults.object(forKey: "meadowOrder"))
    }

    func testListeningRound() throws {
        var round = ListeningRound()
        round.start(words: ["fish"])
        XCTAssertNil(round.target)
        round.start(words: ["cat", "fish"])
        let answer = try XCTUnwrap(round.target)
        XCTAssertEqual(round.choose(answer == "cat" ? "fish" : "cat"), .wrong)
        XCTAssertFalse(round.found)
        XCTAssertFalse(round.needsHand)
        round.choose(nil)
        XCTAssertEqual(round.target, answer)
        XCTAssertTrue(round.needsHand, "点错两次，小手来指")
        XCTAssertFalse(round.needsChinese)
        XCTAssertEqual(round.choose(answer), .right)
        XCTAssertTrue(round.found)
        XCTAssertNil(round.target)
        XCTAssertEqual(round.choose(answer), .free)
        XCTAssertFalse(round.found)
        for _ in 0..<20 {
            round.start(words: ["cat", "fish"], avoiding: "cat")
            XCTAssertEqual(round.target, "fish", "不连着问同一个")
        }
    }

    /// 点对跳起来，点错原地摇头，出题时不自己乱动。
    func testRightAndWrongMoveDifferently() {
        for kind in ["wobble", "bounce", "count", "mill", "swim", "flutter", "fly", "planet", "drive", "sail"] {
            func span(_ mood: MeadowMood?, _ value: (MeadowPose) -> CGFloat) -> CGFloat {
                let all = (0..<60).map { i -> CGFloat in
                    let since = Double(i) / 60 * (mood?.length ?? 1)
                    return value(Meadow.pose(kind, at: 5 + since, seed: 0.3, isCalm: true, mood: mood, since: since))
                }
                return (all.max() ?? 0) - (all.min() ?? 0)
            }
            XCTAssertGreaterThan(span(.yes) { $0.y }, 0.22, kind)
            XCTAssertLessThan(span(.no) { $0.y }, 0.1, kind)
            XCTAssertGreaterThan(span(.no) { $0.x }, 0.08, kind)
        }
    }

    /// 问句都有声音；没配过的新词退回只念单词。
    func testListeningSentences() {
        XCTAssertEqual(Speech.whereIs("ice cream"), "en:find-ice-cream")
        XCTAssertEqual(Speech.itIs("cat"), "en:its-cat")
        XCTAssertEqual(Speech.whereIsInChinese("cat"), "zh:find-cat")
        XCTAssertEqual(Speech.whereIs("没配过"), "en:没配过")
    }

    func testPlacement() {
        XCTAssertEqual(Meadow.order(["c","b","a"], saved: ["b","gone","b"]), ["b","a","c"])
        XCTAssertEqual(Meadow.move("a", to: 3, in: ["a"]), ["", "", "", "a"])
        let size = CGSize(width: 1024, height: 692)
        XCTAssertEqual(Meadow.destination(0, translation: CGSize(width: 286, height: 228),
                                          count: 6, size: size), 4)
        XCTAssertNil(Meadow.destination(0, translation: CGSize(width: 286, height: 228),
                                        count: 3, size: size))
    }
}
