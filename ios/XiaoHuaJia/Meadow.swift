import Foundation

/// 每片草地六个位置，只保存作品编号。空字符串代表孩子挪出来的空位。
enum Meadow {
    static let capacity = 6

    /// 画册按最近修改时间排列，重复的词只用最新完成的那张。
    static func uniqueWords<T>(_ newestFirst: [T], word: (T) -> String?) -> [T] {
        var seen = Set<String>()
        return newestFirst.filter {
            guard let value = word($0), !value.isEmpty else { return false }
            return seen.insert(value).inserted
        }
    }

    static func order(_ newestFirst: [String], saved: [String]) -> [String] {
        var live = Set(newestFirst)
        var kept = saved.map { live.remove($0) != nil ? $0 : "" }
        var additions = newestFirst.filter { live.remove($0) != nil }
        for i in kept.indices where kept[i].isEmpty && !additions.isEmpty {
            kept[i] = additions.removeLast()
        }
        kept += additions.reversed()
        var result: [String] = []
        for start in stride(from: 0, to: kept.count, by: capacity) {
            let group = kept[start..<min(start + capacity, kept.count)]
            if group.contains(where: { !$0.isEmpty }) { result += group }
        }
        while result.last == "" { result.removeLast() }
        return result
    }

    static func move(_ id: String, to slot: Int, in ids: [String]) -> [String] {
        guard let source = ids.firstIndex(of: id), slot >= 0, slot < capacity else { return ids }
        let destination = source / capacity * capacity + slot
        var result = ids
        if destination >= result.count {
            result += Array(repeating: "", count: destination + 1 - result.count)
        }
        result.swapAt(source, destination)
        return result
    }

    static func point(_ slot: Int, in size: CGSize) -> CGPoint {
        CGPoint(x: size.width * (0.22 + 0.28 * CGFloat(slot % 3)),
                y: size.height * (slot < 3 ? 0.46 : 0.79))
    }

    static func destination(_ origin: Int, translation: CGSize, count: Int, size: CGSize) -> Int? {
        let start = point(origin, in: size)
        let end = CGPoint(x: start.x + translation.width, y: start.y + translation.height)
        return (0..<count).first { slot in
            let center = point(slot, in: size)
            return slot != origin && abs(end.x - center.x) < size.width * 0.14
                && abs(end.y - center.y) < size.height * 0.16
        }
    }
}

struct ListeningRound {
    enum Answer { case right, wrong, free }

    private(set) var target: String?
    private(set) var found = false
    private(set) var misses = 0

    /// 点错两次，或者一直没动静，小手就来指。
    var needsHand: Bool { target != nil && misses >= 2 }
    /// 有小手还点错，再补一句中文。
    var needsChinese: Bool { target != nil && misses >= 3 }

    /// 尽量不连着问同一个词。
    mutating func start(words: Set<String>, avoiding last: String? = nil) {
        found = false
        misses = 0
        guard words.count >= 2 else {
            target = nil
            return
        }
        target = words.subtracting([last].compactMap { $0 }).randomElement()
    }

    /// 点中就结束。没在出题时随便点，不算对错。
    @discardableResult
    mutating func choose(_ word: String?) -> Answer {
        found = target != nil && word == target
        if found {
            target = nil
            return .right
        }
        guard target != nil else { return .free }
        misses += 1
        return .wrong
    }
}

/// 草地上的画在某一刻的样子。位移是贴纸高度的倍数，往上是负的。
struct MeadowPose: Equatable {
    var x: CGFloat = 0
    var y: CGFloat = 0
    var turn: CGFloat = 0
    var wide: CGFloat = 1
    var tall: CGFloat = 1
}

enum MeadowMood {
    /// 点一下演一段、答对了高兴得跳、点错了摇摇头。
    case act, yes, no

    var length: Double {
        switch self {
        case .act: return 1.4
        case .yes: return 1.8
        case .no: return 0.7
        }
    }
}

/// 住在草地上的画一直轻轻动着，隔一会儿自己演一小段。动作跟着画走：鱼游、蝴蝶飞、车开、动物蹦。
extension Meadow {
    /// 每张画隔这么久自己演一次，各演各的，不会一起动。
    static let cycle = 15.0

    /// 浮着的绕中心转，站着的绕脚下转。
    static func floats(_ kind: String) -> Bool { ["swim", "flutter", "fly", "planet"].contains(kind) }

    /// seed 在 0 到 1 之间，错开大家的节奏。出题时 isCalm，不自己演，免得像在提示答案。
    static func pose(_ kind: String, at time: Double, seed: Double, isCalm: Bool = false,
                     mood: MeadowMood? = nil, since: Double = 0) -> MeadowPose {
        let idle = rest(kind, at: time + seed * 20)
        if let mood, since >= 0, since < mood.length {
            let p = CGFloat(since / mood.length)
            switch mood {
            case .act: return join(idle, act(kind, p))
            case .yes: return join(idle, hops(p, count: 3, height: 0.3))
            case .no: return join(idle, MeadowPose(x: sin(p * 6 * .pi) * 0.09 * (1 - p), turn: sin(p * 6 * .pi) * 0.07 * (1 - p)))
            }
        }
        guard !isCalm else { return idle }
        let turn = (time + seed * cycle).truncatingRemainder(dividingBy: cycle)
        return turn < MeadowMood.act.length ? join(idle, act(kind, CGFloat(turn / MeadowMood.act.length))) : idle
    }

    private static func join(_ a: MeadowPose, _ b: MeadowPose) -> MeadowPose {
        MeadowPose(x: a.x + b.x, y: a.y + b.y, turn: a.turn + b.turn, wide: a.wide * b.wide, tall: a.tall * b.tall)
    }

    /// 歇着的时候：浮着的飘一飘，站着的喘气。
    private static func rest(_ kind: String, at time: Double) -> MeadowPose {
        func wave(_ speed: Double) -> CGFloat { CGFloat(sin(time * speed)) }
        switch kind {
        case "swim": return MeadowPose(x: wave(0.9) * 0.1, y: wave(1.7) * 0.035 - 0.05, turn: wave(1.8) * 0.05)
        case "flutter": return MeadowPose(x: wave(0.8) * 0.08, y: wave(2.4) * 0.05 - 0.07, turn: wave(1.2) * 0.07, wide: 0.95 + wave(8) * 0.05)
        case "fly": return MeadowPose(y: wave(1.6) * 0.04 - 0.05, turn: wave(1.1) * 0.025)
        case "planet": return MeadowPose(y: wave(1.3) * 0.03 - 0.04, turn: wave(0.7) * 0.12)
        case "drive": return MeadowPose(x: wave(0.7) * 0.05, tall: 1 + wave(9) * 0.008)
        case "sail": return MeadowPose(x: wave(0.6) * 0.04, y: wave(1.6) * 0.02 - 0.02, turn: wave(1.3) * 0.06)
        case "wobble": return MeadowPose(turn: wave(1.1) * 0.04, wide: 1 - wave(2.2) * 0.02, tall: 1 + wave(2.2) * 0.03)
        default: return MeadowPose(wide: 1 - wave(2) * 0.015, tall: 1 + wave(2) * 0.02)
        }
    }

    /// 演一小段，头尾都回到原地。
    private static func act(_ kind: String, _ p: CGFloat) -> MeadowPose {
        let round = sin(p * 2 * .pi), arch = sin(p * .pi)
        switch kind {
        case "swim", "flutter": return MeadowPose(x: round * 0.22, y: -arch * 0.2, turn: round * 0.12)
        case "fly": return MeadowPose(x: sin(p * 16 * .pi) * 0.012 * arch, y: -arch * arch * 0.5)
        case "planet": return MeadowPose(y: -arch * 0.08, turn: p * p * (3 - 2 * p) * 2 * .pi)
        case "drive": return MeadowPose(x: -round * 0.28, y: -abs(sin(p * 10 * .pi)) * 0.015 * arch)
        case "sail": return MeadowPose(x: -round * 0.2, y: -arch * 0.04, turn: round * 0.12)
        default: return hops(p, count: 2, height: 0.18)
        }
    }

    /// 连着跳几下：先蹲，再跳起，落地压一下。和“画好啦”里的跳法一样。
    private static func hops(_ p: CGFloat, count: Int, height: CGFloat) -> MeadowPose {
        guard p > 0, p < 1 else { return MeadowPose() }
        let q = (p * CGFloat(count)).truncatingRemainder(dividingBy: 1)
        var lift: CGFloat = 0, tall: CGFloat = 1
        if q < 0.2 {
            tall = 1 - 0.12 * sin(q / 0.2 * .pi / 2)
        } else if q < 0.75 {
            let air = (q - 0.2) / 0.55
            lift = 4 * air * (1 - air)
            tall = 1 + 0.1 * sin(air * .pi) - 0.12 * pow(1 - air, 4)
        } else {
            let land = (q - 0.75) / 0.25
            tall = 1 - 0.13 * sin(land * .pi) * (1 - land)
        }
        return MeadowPose(y: -lift * height, wide: 2 - tall, tall: tall)
    }
}
