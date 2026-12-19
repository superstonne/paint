import AVFoundation

/// 点按和完成时的提示音，用代码合成，不需要音频文件。iPad 静音时不出声。
@MainActor
final class Sound {
    var enabled = true
    private let engine = AVAudioEngine()
    private let players = (0..<6).map { _ in AVAudioPlayerNode() }
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)
    private var next = 0
    private var ready = false

    private func start() -> Bool {
        if !ready {
            try? AVAudioSession.sharedInstance().setCategory(.ambient, options: .mixWithOthers)
            for player in players {
                engine.attach(player)
                engine.connect(player, to: engine.mainMixerNode, format: format)
            }
            ready = true
        }
        if !engine.isRunning { try? engine.start() }
        return engine.isRunning
    }

    /// slide 是滑到的频率，nil 表示音高不变。
    func tone(_ frequency: Double, _ duration: Double = 0.12, volume: Float = 0.16, slide: Double? = nil) {
        guard enabled, start(), let format else { return }
        let count = AVAudioFrameCount(duration * format.sampleRate)
        guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: count),
              let samples = buffer.floatChannelData?[0] else { return }
        buffer.frameLength = count
        var phase = 0.0
        for i in 0..<Int(count) {
            let t = Double(i) / Double(count)
            let f = slide.map { frequency * pow($0 / frequency, t) } ?? frequency
            phase += 2 * .pi * f / format.sampleRate
            let attack = min(1, Float(i) / 120) // 开头渐入，避免爆音
            samples[i] = Float(sin(phase)) * volume * attack * Float(pow(0.005, t))
        }
        let player = players[next]
        next = (next + 1) % players.count
        player.scheduleBuffer(buffer, at: nil, options: .interrupts)
        player.play()
    }

    func fanfare() {
        for (i, f) in [523.0, 659, 784, 1047].enumerated() {
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.12) { [weak self] in
                self?.tone(f, 0.22, volume: 0.18)
            }
        }
    }
}
