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
    /// 模拟器上提前创建或关掉 AVAudioEngine 会卡住，所以等到真正开听再创建。
    private lazy var engine = AVAudioEngine()
    private var capturing = false
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var finish: (([String]) -> Void)?
    private var clip: URL?
    private var replay: AVAudioEngine?
    /// 第几次听。上一次的计时到了，不能把这一次停掉。
    private var turn = 0

    /// 听一次：说完停一下，或者 6 秒到了，就结束。返回识别出来的几种可能，没听到就是空的。
    func listen(for word: String) async -> [String] {
        stop()
        guard !Demo.isOn else { return [] } // 测试和截图不碰模拟器麦克风，真机照常听
        turn += 1
        let mine = turn
        guard await permit(), let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
              recognizer.isAvailable, recognizer.supportsOnDeviceRecognition else { return [] }
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .mixWithOthers])
            try session.setActive(true)
        } catch { return [] }

        let request = SFSpeechAudioBufferRecognitionRequest()
        request.requiresOnDeviceRecognition = true // 不发到网上
        request.shouldReportPartialResults = false
        request.contextualStrings = [word] // 告诉它这次要听哪个词
        if #available(iOS 16, *) { request.addsPunctuation = false }
        self.request = request

        let input = engine.inputNode, format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0 else { return [] }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("say.caf")
        try? FileManager.default.removeItem(at: file)
        let recording = try? AVAudioFile(forWriting: file, settings: format.settings)
        clip = recording == nil ? nil : file
        let meter = Meter()
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            request.append(buffer)
            try? recording?.write(from: buffer)
            let (level, quiet) = meter.add(buffer)
            Task { @MainActor in
                self?.onLevel(level)
                if quiet { self?.request?.endAudio() } // 说完了，安静了一会儿
            }
        }
        capturing = true
        engine.prepare()
        do { try engine.start() } catch {
            capturing = false
            input.removeTap(onBus: 0)
            return []
        }

        return await withCheckedContinuation { done in
            finish = { done.resume(returning: $0) }
            task = recognizer.recognitionTask(with: request) { [weak self] result, error in
                let heard = result?.transcriptions.map(\.formattedString) ?? []
                guard result?.isFinal == true || error != nil else { return }
                Task { @MainActor in self?.end(heard) }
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
        let engine = AVAudioEngine(), player = AVAudioPlayerNode(), pitch = AVAudioUnitTimePitch()
        pitch.pitch = 500 // 高五个半音，像小动物在学她
        engine.attach(player)
        engine.attach(pitch)
        engine.connect(player, to: pitch, format: file.processingFormat)
        engine.connect(pitch, to: engine.mainMixerNode, format: file.processingFormat)
        do { try engine.start() } catch { return }
        replay = engine
        player.scheduleFile(file, at: nil, completionHandler: nil) // 排进队列就返回；不带回调的写法在新系统里会变成一直等到播完
        player.play()
        let seconds = Double(file.length) / file.processingFormat.sampleRate
        try? await Task.sleep(nanoseconds: UInt64(min(4, seconds + 0.2) * 1_000_000_000))
        engine.stop()
        replay = nil
        try? FileManager.default.removeItem(at: clip)
        self.clip = nil
    }

    /// 离开、或者网页要它别听了。
    func stop() {
        end([])
        replay?.stop()
        replay = nil
    }

    private func end(_ heard: [String]) {
        if capturing {
            if engine.isRunning { engine.stop() }
            engine.inputNode.removeTap(onBus: 0)
            capturing = false
            try? AVAudioSession.sharedInstance().setCategory(.ambient, options: .mixWithOthers) // 回到平时：静音键能静音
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

/// 在录音线程上算音量：说过话以后安静 1.2 秒，就算说完了。
private final class Meter {
    private var spoke = false
    private var quietFrames = 0.0

    func add(_ buffer: AVAudioPCMBuffer) -> (Float, Bool) {
        guard let samples = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return (0, false) }
        var sum: Float = 0
        for i in 0..<Int(buffer.frameLength) { sum += samples[i] * samples[i] }
        let level = min(1, sqrt(sum / Float(buffer.frameLength)) * 8)
        if level > 0.12 {
            spoke = true
            quietFrames = 0
        } else if spoke {
            quietFrames += Double(buffer.frameLength)
        }
        return (level, spoke && quietFrames / buffer.format.sampleRate > 1.2)
    }
}
