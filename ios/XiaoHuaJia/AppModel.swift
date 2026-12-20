import SwiftUI

enum Screen: Equatable { case home, world, draw, album, english }

enum Overlay: Equatable { case done, parent, rest, pages, again }

enum LookSetting: Int, CaseIterable {
    case auto, day, night

    var name: String {
        switch self {
        case .auto: return "自动"
        case .day: return "白天"
        case .night: return "夜间"
        }
    }
}

@MainActor
final class AppModel: ObservableObject {
    @Published private(set) var screen = Screen.home
    @Published var showWords = false
    @Published var worldPage = 0
    @Published private var residentIDs: [String] = []

    var meadowIDs: [String] {
        Meadow.order(store.completed.map(\.id), saved: residentIDs)
    }

    func place(_ id: String, at slot: Int) {
        let ids = Meadow.move(id, to: slot, in: meadowIDs)
        residentIDs = ids
        defaults.set(ids, forKey: "meadowOrder")
    }

    private(set) var englishReturn = Screen.home
    @Published var overlay: Overlay? {
        didSet {
            guard overlay != .done else { return }
            stage = nil
            stopReplay()
        }
    }
    /// 画好后会动的舞台。系统开了“减弱动态效果”时没有，只显示图片。
    @Published private(set) var stage: PlayScene?
    @Published var category = PageCategory.all
    /// 同步来的、还没点开过的画纸，卡片上有红点。
    @Published private(set) var newPages: Set<String> = []
    @Published private(set) var isSyncing = false
    @Published private(set) var syncMessage: String?
    @Published private(set) var isExporting = false
    @Published private(set) var exportMessage: String?
    @Published private(set) var theme = Theme.day
    @Published private(set) var engine: PaperEngine?
    @Published private(set) var finished: UIImage?
    /// 正在玩的英语，画还没准备好时是空的。
    @Published private(set) var lesson: Lesson?
    /// 正在回放画画的过程。
    @Published private(set) var replay: Replay?
    /// 这张画有没有记录可以回放。
    var canReplay: Bool { engine?.log?.isEmpty == false }
    /// 画好后推荐的下几张，都是还没画过的。
    @Published private(set) var nextPages: [Page] = []
    /// 刚画的那张，回图库时停在它旁边。
    private(set) var lastPage: String?
    /// 正在问“接着画还是画张新的”的那张画纸。
    @Published private(set) var chosen: Page?
    @Published private(set) var tool = Tool.fill
    @Published private(set) var color = PaintColor.all[0].hex
    @Published private(set) var size: CGFloat = 26
    @Published private(set) var sticker = StickerKind.all[0].id
    @Published private(set) var isPickingSticker = false
    @Published private(set) var magic = MagicKind.rainbow
    @Published private(set) var isPickingMagic = false
    /// 对称画开着没有。每张画打开时都是关的。
    @Published private(set) var isMirrored = false
    /// 颜色栏现在显示第几盒。
    @Published private(set) var colorBox = 0

    // 家长区的设置
    @Published var look: LookSetting {
        didSet {
            defaults.set(look.rawValue, forKey: "look")
            updateLook()
        }
    }
    @Published var soundOn: Bool {
        didSet {
            defaults.set(soundOn, forKey: "sound")
            sound.enabled = soundOn
        }
    }
    @Published var speechOn: Bool {
        didSet {
            defaults.set(speechOn, forKey: "speech")
            speech.enabled = speechOn
            speech.say(.speechOn)
        }
    }
    @Published var stayInside: Bool {
        didSet {
            defaults.set(stayInside, forKey: "stay")
            engine?.stayInside = stayInside
        }
    }
    /// 玩英语。关掉以后没有“玩”的按钮，也没有画来敲门，颜色念中文。
    @Published var englishOn: Bool {
        didSet { defaults.set(englishOn, forKey: "english") }
    }
    /// 休息提醒，单位分钟，0 表示关。
    @Published var restMinutes: Int {
        didSet {
            defaults.set(restMinutes, forKey: "rest")
            drawnSeconds = 0
        }
    }

    let store: ArtStore
    let library: PageLibrary
    let sound = Sound()
    let speech = Speech()
    private let defaults: UserDefaults
    /// 这次打开 App 以来画过的每张画的撤销记录，从画册重新打开时接着用。
    private var histories: [String: UndoHistory] = [:]
    private var drawnSeconds = 0
    private var lastCheck = Date.distantPast
    private var lessonLoad: Task<Void, Never>?
    private var pendingSave: Task<Void, Never>?

    init(store: ArtStore? = nil, library: PageLibrary? = nil, defaults: UserDefaults = .standard) {
        defaults.register(defaults: ["sound": true, "speech": true, "stay": true, "english": true])
        self.library = library ?? PageLibrary()
        self.store = store ?? ArtStore()
        self.defaults = defaults
        residentIDs = defaults.stringArray(forKey: "meadowOrder") ?? []
        look = LookSetting(rawValue: defaults.integer(forKey: "look")) ?? .auto
        soundOn = defaults.bool(forKey: "sound")
        speechOn = defaults.bool(forKey: "speech")
        stayInside = defaults.bool(forKey: "stay")
        englishOn = defaults.bool(forKey: "english")
        restMinutes = defaults.integer(forKey: "rest")
        newPages = Set(defaults.stringArray(forKey: "newPages") ?? [])
        sound.enabled = soundOn
        speech.enabled = speechOn
        updateLook()
    }

    func pick(category: PageCategory) {
        self.category = category
        sound.tone(600, 0.06, volume: 0.1)
        speech.say(category.name)
    }

    /// 点画纸上方的名字，再念一遍。
    func sayPageName() {
        guard let page = engine?.page else { return }
        speech.say(page.spokenName)
    }

    // MARK: 同步新画纸

    /// 从网上取最新的画纸和英语游戏。取不到就保持原样，不影响画画。
    /// 打开 App 时会悄悄做一次：不出声，也不报错，新画纸上照样有红点。
    func sync(quietly: Bool = false, connect: () async throws -> ContentSync.Fetch = ContentSync.connect) async {
        guard !isSyncing else { return }
        isSyncing = true
        syncMessage = quietly ? nil : "正在看有没有新的……"
        defer { isSyncing = false }
        do {
            let fetch = try await connect()
            let drawn = try await ContentStore.install(fetch("/content.json"))
            if let drawn { arrived(drawn) }
            let pictures = try await Page.fetchPictures(fetch)
            arrived(pictures)
            let hasEnglish = try await EnglishPack.fetch(fetch)
            _ = try await VoicePack.fetch(fetch) // 新画纸的名字也要会念
            _ = try? await fetch("/done") // 告诉后台都取完了，说不上也不要紧
            guard drawn != nil || !pictures.isEmpty || hasEnglish else {
                syncMessage = quietly ? nil : "已经是最新的了"
                return
            }
            let added = (drawn ?? []) + pictures
            let news = [added.isEmpty ? nil : "来了 \(added.count) 张新画纸", hasEnglish ? "英语游戏更新了" : nil].compactMap { $0 }
            syncMessage = news.isEmpty ? "更新好了" : news.joined(separator: "，")
            if !quietly { speech.say(added.isEmpty ? .updated : .newPages) }
        } catch {
            syncMessage = quietly ? nil : error.localizedDescription
            lastCheck = .distantPast // 没取到，下次回到前台再试
        }
    }

    /// 自动检查最多十分钟一次。
    func syncIfStale(now: Date = Date()) async {
        guard now.timeIntervalSince(lastCheck) > 600 else { return }
        lastCheck = now
        await sync(quietly: true)
    }

    private func arrived(_ pages: [String]) {
        newPages.formUnion(pages)
        defaults.set(Array(newPages), forKey: "newPages")
        category = PageCategory.visible(mine: library.pages).first { $0.id == category.id } ?? .all // 正看的分类可能下架了
        store.refreshProgress()
    }

    // MARK: 存到相册

    /// 把还没存过、或者存过又改了的作品，都存进系统相册。
    func exportArts(add: (UIImage) async throws -> Void = PhotoAlbum.add) async {
        guard !isExporting else { return }
        isExporting = true
        exportMessage = "正在存……"
        defer { isExporting = false }
        var saved = defaults.dictionary(forKey: "exported") as? [String: Double] ?? [:]
        var count = 0
        do {
            for art in store.arts where !art.isBlank && saved[art.id] != art.updated.timeIntervalSince1970 {
                guard let image = store.open(art).composed(scale: PaperEngine.scale) else { continue }
                try await add(image)
                saved[art.id] = art.updated.timeIntervalSince1970
                defaults.set(saved, forKey: "exported") // 每张都记，中途停了不会重复存
                count += 1
            }
            exportMessage = count == 0 ? "都已经存过了" : "存好了 \(count) 张"
        } catch {
            exportMessage = error.localizedDescription
        }
    }

    // MARK: 外观

    /// 自动时，晚上 7 点到早上 7 点是夜间。
    nonisolated static func isNight(hour: Int) -> Bool { hour >= 19 || hour < 7 }

    func updateLook(now: Date = Date()) {
        let target: Theme
        switch look {
        case .day: target = .day
        case .night: target = .night
        case .auto: target = Self.isNight(hour: Calendar.current.component(.hour, from: now)) ? .night : .day
        }
        if theme != target { theme = target }
    }

    // MARK: 页面

    func go(_ target: Screen) {
        saveNow()
        engine?.history.releaseMemory()
        if target == .english {
            speech.hush()
            englishReturn = screen == .world ? .world : .home
        }
        if target != .album { showWords = false }
        if target == .world && screen != .english {
            let latest = store.completed.first?.id
            let index = meadowIDs.firstIndex { $0 == latest } ?? 0
            worldPage = index / Meadow.capacity
        }
        lessonLoad?.cancel()
        lessonLoad = nil
        lesson = nil
        screen = target
        updateLook()
    }

    /// 在图库里点一张画纸：没画过就开始，画到一半就接着画，画好的让孩子选。
    func tap(_ page: Page) {
        if newPages.remove(page.id) != nil { defaults.set(Array(newPages), forKey: "newPages") }
        guard let progress = store.progress[page.id] else {
            start(page)
            return
        }
        if progress.latest.isDone == true {
            sound.tone(600, 0.06, volume: 0.1)
            chosen = page
            overlay = .again
            speech.say(page.spokenName, Speech.Line.again.rawValue)
        } else {
            resume(progress.latest)
        }
    }

    func start(_ page: Page) {
        sound.tone(660, 0.1, volume: 0.14, slide: 990)
        open(PaperEngine(artID: UUID().uuidString, page: page))
    }

    func resume(_ art: Art) {
        sound.tone(660, 0.1, volume: 0.14, slide: 990)
        open(store.open(art, history: histories[art.id]))
    }

    private func open(_ engine: PaperEngine) {
        engine.tool = tool
        engine.color = color
        engine.size = size
        engine.stickerKind = sticker
        engine.magic = magic
        isPickingSticker = false
        isPickingMagic = false
        isMirrored = false
        engine.isMirrored = false
        engine.stayInside = stayInside
        engine.onEdit = { [weak self] in self?.saveSoon() }
        histories[engine.artID] = engine.history
        self.engine = engine
        lastPage = engine.page.id
        screen = .draw
        // 先念中文名，再念一个简单的英文词：“霸王龙，dinosaur”
        speech.say(engine.page.spokenName, canPlay(engine.page) ? Speech.english(EnglishPack.word(engine.page.id)) : "",
                   engine.guide == nil ? "" : Speech.Line.trace.rawValue)
    }

    /// 描线画纸：碰到纸、描完一笔、全部描完。
    func traced(_ progress: TraceGuide.Progress) {
        if isPickingSticker { isPickingSticker = false }
        if isPickingMagic { isPickingMagic = false }
        switch progress {
        case .still, .moved: break
        case .strokeDone: sound.tone(660, 0.14, volume: 0.14, slide: 990)
        case .allDone:
            sound.fanfare()
            tool = .fill // 描完接着就能点一下涂色
            engine?.tool = .fill
            speech.say(.traced)
        }
    }

    func finish() {
        guard let engine, !engine.isDrawing else { return }
        guard engine.guide == nil else {
            sound.tone(300, 0.1, volume: 0.1)
            speech.say(.unfinished)
            return
        }
        pendingSave?.cancel()
        pendingSave = nil
        if !engine.isBlank {
            engine.isDone = true
            store.save(engine)
        }
        finished = engine.composed(scale: 1.6)
        let page = engine.page
        stage = UIAccessibility.isReduceMotionEnabled ? nil : Performance(engine).map { PlayScene($0) }
        nextPages = suggestions(after: page)
        overlay = .done
        sound.fanfare()
        if let stage, page.kind == "count" {
            // 跳一个念一个，数完再夸
            stage.onCount = { [weak self] n in self?.speech.say(Speech.numbers[min(n, 10) - 1]) }
            stage.onFinish = { [weak self] in self?.praise(page) }
            return
        }
        Task { [weak self] in // 等音乐响完再夸
            try? await Task.sleep(nanoseconds: 700_000_000)
            guard let self, self.overlay == .done else { return }
            self.praise(page)
        }
    }

    private func praise(_ page: Page) {
        speech.praise(page, then: canPlay(page) ? .play : nil)
    }

    // MARK: 玩英语

    /// 朗读关着就没法玩，全靠听。
    func canPlay(_ page: Page) -> Bool { englishOn && speechOn && EnglishPack.word(page.id) != nil }

    /// “画好啦”里点“玩”，玩的就是刚画好的这张。
    func playFinished() {
        guard let engine, canPlay(engine.page) else { return }
        let page = engine.page.id
        overlay = nil
        begin(.play, fresh: engine, friends(of: page))
    }

    /// 图库里点一张画好的，直接去玩。
    func play(_ art: Art) {
        overlay = nil
        lastPage = art.page
        begin(.play, [art] + friends(of: art.page))
    }

    /// 在世界里主动打开每日复习，不打断启动时选画。
    func guestsIfDue(now: Date = Date()) -> [Art] {
        guard englishOn, speechOn, overlay == nil,
              defaults.object(forKey: "knocked") as? Date != Calendar.current.startOfDay(for: now) else { return [] }
        let day = Calendar.current.startOfDay(for: now)
        let guests = Meadow.uniqueWords(store.completed.filter { $0.updated < day }) {
            EnglishPack.word($0.page)
        }
        return guests.count > 1 ? guests : []
    }

    func knockIfDue(now: Date = Date()) {
        guard screen == .world || screen == .home else { return }
        let guests = guestsIfDue(now: now)
        guard !guests.isEmpty else { return }
        defaults.set(Calendar.current.startOfDay(for: now), forKey: "knocked")
        begin(.knock, Array(guests.shuffled().prefix(4)))
    }

    /// 先翻到游戏那一页，再一张张准备画，界面不会卡住。
    private func begin(_ start: Lesson.Start, fresh: PaperEngine? = nil, _ list: [Art]) {
        go(.english)
        sound.tone(660, 0.1, volume: 0.14, slide: 990)
        lessonLoad = Task { [weak self] in
            await Task.yield()
            guard !Task.isCancelled else { return }
            var arts = [fresh.flatMap { EnglishArt($0) }].compactMap { $0 }
            for art in list {
                await Task.yield()
                guard !Task.isCancelled, let self, self.screen == .english else { return } // 等不及，已经退出去了
                if let art = EnglishArt(self.store.open(art)) { arts.append(art) }
            }
            guard !Task.isCancelled, let self, self.screen == .english else { return }
            if arts.isEmpty { self.go(self.englishReturn) } else { self.lesson = Lesson(start: start, arts: arts) }
        }
    }

    /// “大家都来”要用的另外几张，画好的才算。
    private func friends(of page: String) -> [Art] {
        Self.gang.filter { $0 != page }.compactMap { store.progress[$0] }.filter(\.isDone).map(\.latest)
    }
    static let gang = ["fish", "car", "cat", "flower", "rainbow"]

    /// 再点一次就停。放完回到会动的画。
    func toggleReplay() {
        guard replay == nil else {
            stopReplay()
            return
        }
        guard let engine, let replay = Replay(engine) else { return }
        stage?.onCount = nil // 数数念到一半就不念了
        stage?.onFinish = nil
        replay.onEnd = { [weak self] in self?.stopReplay() }
        self.replay = replay
        replay.start()
        speech.say(.replay)
    }

    private func stopReplay() {
        guard let replay else { return }
        replay.stop()
        self.replay = nil
        stage?.replay()
    }

    /// 同一类里接着往后的先来，这一类都画过了，再从别的分类补。
    func suggestions(after page: Page, count: Int = 3) -> [Page] {
        func fresh(_ category: PageCategory) -> [Page] {
            let list = category.pages(mine: library.pages)
            let next = (list.firstIndex { $0.id == page.id } ?? -1) + 1
            return (Array(list[next...]) + Array(list[..<next])).filter {
                $0.id != "blank" && $0.id != page.id && store.progress[$0.id] == nil
            }
        }
        var picked = Array(fresh(.named(page.category)).prefix(count))
        for other in fresh(.all) where picked.count < count && !picked.contains(where: { $0.id == other.id }) {
            picked.append(other)
        }
        return picked
    }

    /// 在“画好啦”里直接开始下一张，不用回图库。
    func paintNext(_ page: Page) {
        engine?.history.releaseMemory()
        overlay = nil
        tap(page)
    }

    // MARK: 画画。正在画的一笔没结束时，不理会工具和颜色按钮

    func pick(tool: Tool) {
        guard engine?.isDrawing != true else { return }
        // 再点一次贴纸或魔法笔按钮可以收起来
        isPickingMagic = tool == .magic && !(self.tool == .magic && isPickingMagic)
        isPickingSticker = tool == .star && !(self.tool == .star && isPickingSticker)
        self.tool = tool
        engine?.tool = tool
        sound.tone(700, 0.06, volume: 0.1)
        speech.say(tool.name)
    }

    func pick(magic: MagicKind) {
        guard engine?.isDrawing != true else { return }
        self.magic = magic
        engine?.magic = magic
        isPickingMagic = false
        sound.tone(760, 0.08, volume: 0.12, slide: 980)
        speech.say(magic.name)
    }

    func pick(sticker: String) {
        guard engine?.isDrawing != true else { return }
        self.sticker = sticker
        engine?.stickerKind = sticker
        isPickingSticker = false
        sound.tone(760, 0.08, volume: 0.12, slide: 980)
        speech.say(StickerKind.find(sticker).name)
    }

    func pick(colorBox: Int) {
        guard engine?.isDrawing != true else { return }
        self.colorBox = colorBox
        sound.tone(480 + Double(colorBox) * 120, 0.08, volume: 0.1)
        speech.say(ColorBox.all[colorBox].name + "的颜色")
    }

    func pick(size: CGFloat) {
        guard engine?.isDrawing != true else { return }
        self.size = size
        engine?.size = size
        sound.tone(500 + Double(size) * 6, 0.06, volume: 0.1)
    }

    func pick(color: String) {
        guard engine?.isDrawing != true else { return }
        self.color = color
        engine?.color = color
        if tool == .eraser {
            tool = .fill
            engine?.tool = .fill
        }
        if let page = engine?.page, canPlay(page), let hue = EnglishPack.hue(color) {
            speech.say(Speech.english(hue))
        } else {
            speech.say(PaintColor.spokenName(color))
        }
        let index = ColorBox.all[colorBox].colors.firstIndex { $0.hex == color } ?? 0
        sound.tone(400 + Double(index) * 45, 0.09, volume: 0.12)
    }

    func toggleMirror() {
        guard let engine, !engine.isDrawing, engine.guide == nil else { return }
        isMirrored.toggle()
        engine.isMirrored = isMirrored
        sound.tone(isMirrored ? 620 : 480, 0.12, volume: 0.12, slide: isMirrored ? 930 : 320)
        speech.say(isMirrored ? .mirrorOn : .mirrorOff)
    }

    func undo() {
        guard let engine, !engine.isDrawing else { return }
        if engine.undo() {
            sound.tone(440, 0.1, volume: 0.12, slide: 300)
        } else {
            sound.tone(180, 0.1, volume: 0.1)
        }
    }

    func touched(tool: Tool, changed: Bool) {
        if isPickingSticker { isPickingSticker = false }
        if isPickingMagic { isPickingMagic = false }
        switch tool {
        case .fill:
            if changed {
                sound.tone(520, 0.16, slide: 900)
            } else {
                sound.tone(300, 0.06, volume: 0.08)
            }
        case .eraser:
            sound.tone(260, 0.05, volume: 0.07)
        default:
            sound.tone(620, 0.05, volume: 0.07)
        }
    }

    // MARK: 保存和休息

    private func saveSoon() {
        pendingSave?.cancel()
        pendingSave = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 900_000_000)
            guard !Task.isCancelled else { return }
            self?.saveNow()
        }
    }

    /// 没有新改动时什么也不做；正在画时等这一笔结束，end() 会再触发一次保存。
    func saveNow() {
        guard pendingSave != nil, let engine, !engine.isDrawing else { return }
        pendingSave?.cancel()
        pendingSave = nil
        store.save(engine)
    }

    func enterBackground() {
        saveNow()
        store.flush()
    }

    func tick(seconds: Int) {
        if screen == .world { updateLook() }
        guard screen == .draw || screen == .english || screen == .world else { // 玩英语也算时间
            updateLook()
            return
        }
        guard restMinutes > 0, overlay == nil else { return }
        drawnSeconds += seconds
        if drawnSeconds >= restMinutes * 60 {
            saveNow()
            overlay = .rest
        }
    }

    func endRest() {
        drawnSeconds = 0
        overlay = nil
    }

    func clearAlbum() {
        residentIDs = []
        worldPage = 0
        defaults.removeObject(forKey: "meadowOrder")
        store.removeAll()
        histories = [:]
    }
}
