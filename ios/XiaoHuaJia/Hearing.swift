import AVFoundation
import Speech

/// 英语小课里“说”这一步：听她说一个词，只在 iPad 本机识别，录音不出 App，放完就丢。
/// 第一次用时系统会问能不能用麦克风和语音识别，要家长点“允许”。
@MainActor
final class Hearing {
    /// 这台 iPad 能不能在本机听英语。家长拒绝过权限、或者系统太旧，就不能。
    static var isAvailable: Bool {
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")), recognizer.supportsOnDeviceRecognition else {
            return false
        }
        let speech = SFSpeechRecognizer.authorizationStatus()
        return speech != .denied && speech != .restricted && AVAudioSession.sharedInstance().recordPermission != .denied
    }

    /// 听的时候声音有多大，0 到 1，给话筒画圈用。
    var onLevel: (Float) -> Void = { _ in }
    /// 每次开听新建一个：模拟器上提前创建会卡住；插拔耳机以后旧的拿着过时的格式，装话筒会闪退。
    private var engine: AVAudioEngine?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var finish: (([String]) -> Void)?
    private var clip: URL?
    private var replay: AVAudioEngine?
    /// 第几次听。停一次就加一：上一次迟到的计时、识别回话、等权限，都不能动这一次。
    private var turn = 0
    /// 录音里她从第几帧开始出声，放录音时从这儿放，不放前面的空白。
    private var spokeFrom: AVAudioFramePosition?

    /// 听一次：说完停一下，或者 6 秒到了，就结束。返回识别出来的几种可能，没听到就是空的；
    /// 不能听（家长没允许、这台 iPad 不能本机识别英语）是 nil。真开始录音时叫一下 started。
    func listen(for word: String, started: @escaping () -> Void = {}) async -> [String]? {
        stop()
        guard !Demo.isOn else { return [] } // 测试和截图不碰模拟器麦克风，真机照常听
        let mine = turn
        guard await permit(), let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
              recognizer.isAvailable, recognizer.supportsOnDeviceRecognition else { return nil }
        guard turn == mine else { return [] } // 等家长点允许的时候，已经离开或叫了下一次
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .mixWithOthers])
            try session.setActive(true)
        } catch {
            Self.calm()
            return nil
        }

        let request = SFSpeechAudioBufferRecognitionRequest()
        request.requiresOnDeviceRecognition = true // 不发到网上
        request.shouldReportPartialResults = false
        request.contextualStrings = [word] // 告诉它这次要听哪个词
        if #available(iOS 16, *) { request.addsPunctuation = false }
        self.request = request

        let engine = AVAudioEngine()
        let input = engine.inputNode, format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0 else {
            Self.calm()
            return nil
        }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("say.caf")
        try? FileManager.default.removeItem(at: file)
        let recording = try? AVAudioFile(forWriting: file, settings: format.settings)
        clip = recording == nil ? nil : file
        spokeFrom = nil
        let meter = Meter()
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            request.append(buffer)
            try? recording?.write(from: buffer)
            let (level, quiet, from) = meter.add(buffer)
            Task { @MainActor in
                guard let self, self.turn == mine else { return }
                self.onLevel(level)
                if self.spokeFrom == nil { self.spokeFrom = from }
                if quiet { self.request?.endAudio() } // 说完了，安静了一会儿
            }
        }
        engine.prepare()
        do { try engine.start() } catch {
            input.removeTap(onBus: 0)
            Self.calm()
            return nil
        }
        self.engine = engine
        started()

        return await withCheckedContinuation { done in
            finish = { done.resume(returning: $0) }
            task = recognizer.recognitionTask(with: request) { [weak self] result, error in
                let heard = result?.transcriptions.map(\.formattedString) ?? []
                guard result?.isFinal == true || error != nil else { return }
                Task { @MainActor in
                    guard let self, self.turn == mine else { return } // 上一次取消后迟到的回话
                    self.end(heard)
                }
            }
            Task { @MainActor [weak self] in
                try? await Task.sleep(nanoseconds: 6_000_000_000)
                guard self?.turn == mine else { return }
                self?.request?.endAudio()
                try? await Task.sleep(nanoseconds: 2_000_000_000)
                guard self?.turn == mine else { return }
                self?.end([]) // 识别一直不回话，也不卡住
            }
        }
    }

    /// 用尖一点的声音放一遍她刚说的。
    func playBack() async {
        guard !Demo.isOn else { return } // 测试和截图不播录音，模拟器上启动引擎会卡住
        guard let clip, let file = try? AVAudioFile(forReading: clip) else { return }
        // 从她出声前一点点开始，最多放 3 秒：录音前面常有一两秒空白，以前一刀切 4 秒会把她的话切掉
        let rate = file.processingFormat.sampleRate
        let from = min(file.length, max(0, (spokeFrom ?? 0) - AVAudioFramePosition(rate * 0.25)))
        let count = AVAudioFrameCount(min(file.length - from, AVAudioFramePosition(rate * 3)))
        guard count > 0 else { return }
        let engine = AVAudioEngine(), player = AVAudioPlayerNode(), pitch = AVAudioUnitTimePitch()
        pitch.pitch = 500 // 高五个半音，像小动物在学她
        engine.attach(player)
        engine.attach(pitch)
        engine.connect(player, to: pitch, format: file.processingFormat)
        engine.connect(pitch, to: engine.mainMixerNode, format: file.processingFormat)
        do { try engine.start() } catch { return }
        replay = engine
        // 排进队列就返回；不带回调的写法在新系统里会变成一直等到播完
        player.scheduleSegment(file, startingFrame: from, frameCount: count, at: nil, completionHandler: nil)
        player.play()
        try? await Task.sleep(nanoseconds: UInt64((Double(count) / rate + 0.2) * 1_000_000_000))
        engine.stop()
        // 放的时候已经开始听下一次了：那边录的是同名的新文件，不能删
        guard replay === engine, self.clip == clip else { return }
        replay = nil
        try? FileManager.default.removeItem(at: clip)
        self.clip = nil
    }

    /// 离开、或者网页要它别听了。还在等权限的那一次也作废。
    func stop() {
        turn += 1
        end([])
        replay?.stop()
        replay = nil
    }

    /// 回到平时：静音键能静音，也不再是录音用的模式。
    private static func calm() {
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: .mixWithOthers)
    }

    private func end(_ heard: [String]) {
        if let engine {
            if engine.isRunning { engine.stop() }
            engine.inputNode.removeTap(onBus: 0)
            self.engine = nil
            Self.calm()
        }
        request?.endAudio()
        task?.cancel()
        request = nil
        task = nil
        onLevel(0)
        let finish = self.finish
        self.finish = nil
        finish?(heard)
    }

    /// 两样权限都要：语音识别和麦克风。没问过的这时候问。
    private func permit() async -> Bool {
        let speech = await withCheckedContinuation { done in
            SFSpeechRecognizer.requestAuthorization { done.resume(returning: $0) }
        }
        guard speech == .authorized else { return false }
        return await withCheckedContinuation { done in
            AVAudioSession.sharedInstance().requestRecordPermission { done.resume(returning: $0) }
        }
    }
}

/// 在录音线程上算音量：说过话以后安静 1.2 秒，就算说完了。还记下从第几帧开始出声。
private final class Meter {
    private var spoke = false
    private var quietFrames = 0.0
    private var frames: AVAudioFramePosition = 0
    private var spokeAt: AVAudioFramePosition?

    func add(_ buffer: AVAudioPCMBuffer) -> (Float, Bool, AVAudioFramePosition?) {
        defer { frames += AVAudioFramePosition(buffer.frameLength) }
        guard let samples = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return (0, false, spokeAt) }
        var sum: Float = 0
        for i in 0..<Int(buffer.frameLength) { sum += samples[i] * samples[i] }
        let level = min(1, sqrt(sum / Float(buffer.frameLength)) * 8)
        if level > 0.12 {
            if !spoke { spokeAt = frames }
            spoke = true
            quietFrames = 0
        } else if spoke {
            quietFrames += Double(buffer.frameLength)
        }
        return (level, spoke && quietFrames / buffer.format.sampleRate > 1.2, spokeAt)
    }
}

/// 英语小课里还没配上音的几句，先用 iPad 自带的声音念，免得角色张着嘴没声音。全配好音以后就用不到了。
@MainActor
final class Fallback: NSObject, AVSpeechSynthesizerDelegate {
    private let synth = AVSpeechSynthesizer()
    private var done: (() -> Void)?
    /// 正在念的这一句。停掉上一句时系统回话会晚到，对不上就不理。
    private var current: ObjectIdentifier?

    override init() {
        super.init()
        synth.delegate = self
    }

    /// 念一句，念完叫 then。pitch 是音高，每个角色不一样。
    func say(_ text: String, language: String, pitch: Float, then: @escaping () -> Void) {
        stop()
        guard !Demo.isOn else { return then() } // 测试和截图不出声，模拟器上念会卡住
        let line = AVSpeechUtterance(string: text)
        line.voice = AVSpeechSynthesisVoice(language: language)
        line.rate = AVSpeechUtteranceDefaultSpeechRate * 0.85 // 慢一点，给小孩听
        line.pitchMultiplier = min(2, max(0.5, pitch))
        done = then
        current = ObjectIdentifier(line)
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: .mixWithOthers) // 和录好的声音一样，静音键能静音
        synth.speak(line)
    }

    func stop() {
        current = nil
        finish()
        if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
    }

    /// 休息提醒弹出来时停在半句，回来接着念。
    func pause(_ on: Bool) {
        if on { synth.pauseSpeaking(at: .immediate) } else { synth.continueSpeaking() }
    }

    private func finish() {
        let done = self.done
        self.done = nil
        done?()
    }

    private func ended(_ line: ObjectIdentifier) {
        guard line == current else { return }
        current = nil
        finish()
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        let line = ObjectIdentifier(utterance)
        Task { @MainActor in self.ended(line) }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        let line = ObjectIdentifier(utterance)
        Task { @MainActor in self.ended(line) }
    }
}
