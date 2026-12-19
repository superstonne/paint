import AVFoundation
import UIKit

/// 用 iPad 自带的中文语音朗读，不联网。iPad 静音时不出声，和提示音一样。
@MainActor
final class Speech {
    var enabled = true {
        didSet { if !enabled { synthesizer.stopSpeaking(at: .immediate) } }
    }
    /// 最近一次念的内容，测试用。
    private(set) var last: String?

    private let synthesizer = AVSpeechSynthesizer()
    private lazy var voice = Self.bestVoice()

    /// 家长在系统设置里下载过更好听的中文语音，就自动用那个。
    private static func bestVoice() -> AVSpeechSynthesisVoice? {
        AVSpeechSynthesisVoice.speechVoices()
            .filter { $0.language == "zh-CN" }
            .max { $0.quality.rawValue < $1.quality.rawValue }
            ?? AVSpeechSynthesisVoice(language: "zh-CN")
    }

    /// 马上念。上一句没念完就打断，孩子连着点时只听到最后一个。
    func say(_ text: String) {
        guard enabled, !text.isEmpty else { return }
        last = text
        guard !UIAccessibility.isVoiceOverRunning, let voice else { return }
        if synthesizer.isSpeaking { synthesizer.stopSpeaking(at: .immediate) }
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = voice
        utterance.rate = 0.46 // 比默认稍慢，小孩听得清
        utterance.pitchMultiplier = 1.15
        synthesizer.speak(utterance)
    }

    static let numbers = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"]
    private static let praises = ["真漂亮！", "你真棒！", "太好看了！", "颜色选得真好！", "好厉害呀！", "我好喜欢！"]

    func praise(_ page: Page) {
        let word = Self.praises.randomElement() ?? "真漂亮！"
        say(page.id == "blank" ? "画好啦，" + word : page.spokenName + "画好啦，" + word)
    }
}

extension Page {
    /// 念出来的名字。“1 一只霸王龙”只念“一只霸王龙”，“中国 长城”中间停一下。
    var spokenName: String {
        if id == "bary" { return "众爪龙" } // 重爪龙的“重”容易念成重复的“重”
        let words = name.split(separator: " ")
        if words.count > 1, Int(words[0]) != nil { return words.dropFirst().joined() }
        return words.count > 1 && !id.hasPrefix("my-") ? words.joined(separator: "，") : name
    }
}
