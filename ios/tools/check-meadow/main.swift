import Foundation

// swiftc XiaoHuaJia/Meadow.swift tools/check-meadow/main.swift -o /tmp/check-meadow && /tmp/check-meadow
let size = CGSize(width: 1024, height: 692)
for i in 0..<6 {
    for j in 0..<6 {
        let a = Meadow.point(i, in: size)
        let b = Meadow.point(j, in: size)
        let movement = CGSize(width: b.x - a.x, height: b.y - a.y)
        precondition(Meadow.destination(i, translation: movement, count: 6, size: size) == (i == j ? nil : j))
    }
}
for n in 1...96 {
    let ids = (1...n).map { String($0) }
    var slots = Meadow.order(ids, saved: [])
    precondition(slots == Array(ids.reversed()))
    for i in 0..<n {
        let previous = slots.firstIndex(of: ids[i])!
        slots = Meadow.move(ids[i], to: (i + 4) % 6, in: slots)
        slots = Meadow.order(ids, saved: slots)
        precondition(slots[previous / 6 * 6 + (i + 4) % 6] == ids[i])
        precondition(slots.filter { !$0.isEmpty }.count == n)
        precondition(Set(slots.filter { !$0.isEmpty }) == Set(ids))
    }
    precondition(Meadow.order([], saved: slots).isEmpty)
    precondition(Meadow.order(["new"] + ids, saved: slots).contains("new"))
}
let words = ["cat": "cat", "trike": "dinosaur", "trex": "dinosaur", "fish": "fish"]
precondition(Meadow.uniqueWords(["blank", "cat", "trike", "fish", "trex", "cat"]) { words[$0] } == ["cat", "trike", "fish"])
precondition(Meadow.order(["c", "b", "a"], saved: ["b", "gone", "b"]) == ["b", "a", "c"])
print("PASS: 36 drag targets, 4656 moves with reload, 96 add/clear cases, deduplication")

var round = ListeningRound()
round.start(words: ["fish"])
precondition(round.target == nil)
for _ in 0..<100 {
    round.start(words: ["fish", "cat"])
    let answer = round.target!
    round.choose(answer == "fish" ? "cat" : "fish")
    precondition(!round.found && round.target == answer)
    round.choose(nil)
    precondition(!round.found && round.target == answer)
    round.choose(answer)
    precondition(round.found && round.target == nil)
    round.choose(answer)
    precondition(!round.found)
}
print("PASS: insufficient choices, wrong, unvoiced, correct and repeated selections in 100 rounds")

// 动作：连得上、不飞出去、对错一眼分得清
for kind in ["wobble", "bounce", "count", "mill", "swim", "flutter", "fly", "planet", "drive", "sail"] {
    func gap(_ a: MeadowPose, _ b: MeadowPose) -> CGFloat {
        let full = 2 * CGFloat.pi, turn = abs(a.turn - b.turn)
        return max(abs(a.x - b.x), abs(a.y - b.y), min(turn, abs(turn - full)) / 2, abs(a.wide - b.wide), abs(a.tall - b.tall))
    }
    var last = Meadow.pose(kind, at: 0, seed: 0.4)
    for i in 1...(30 * 60) {
        let now = Meadow.pose(kind, at: Double(i) / 30, seed: 0.4)
        precondition(gap(last, now) < 0.2, "\(kind) jumps at frame \(i): \(last) \(now)")
        precondition(abs(now.x) < 0.4 && now.y <= 0.01 && now.y > -0.65, "\(kind) leaves its place \(now)")
        last = now
    }
    for mood in [MeadowMood.act, .yes, .no] {
        let quiet = Meadow.pose(kind, at: 3, seed: 0, isCalm: true)
        precondition(gap(quiet, Meadow.pose(kind, at: 3, seed: 0, mood: mood, since: 0)) < 0.02)
        precondition(gap(quiet, Meadow.pose(kind, at: 3, seed: 0, isCalm: true, mood: mood, since: mood.length - 0.001)) < 0.05)
    }
    let yes = (0..<90).map { Meadow.pose(kind, at: 3, seed: 0, isCalm: true, mood: .yes, since: Double($0) / 50) }
    let no = (0..<35).map { Meadow.pose(kind, at: 3, seed: 0, isCalm: true, mood: .no, since: Double($0) / 50) }
    precondition(yes.map(\.y).min()! < yes[0].y - 0.25 && no.allSatisfy { abs($0.y - no[0].y) < 0.001 })
    precondition(no.map(\.x).max()! - no.map(\.x).min()! > 0.1)
}
print("PASS: 10 kinds move smoothly for a minute, right jumps and wrong shakes")
