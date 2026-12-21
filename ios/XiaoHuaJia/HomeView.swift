import SwiftUI

struct HomeView: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var library: PageLibrary
    @EnvironmentObject private var store: ArtStore
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    private var pages: [Page] { model.category.pages(mine: library.pages) }

    var body: some View {
        let now = model.englishOn && model.speechOn ? EnglishPack.unitPages() : []
        VStack(alignment: .leading, spacing: 22 * u) {
            header.padding(.horizontal, 44 * u)
            CategoryBar()
            ScrollViewReader { scroll in
                ScrollView(showsIndicators: false) {
                    CardGrid {
                        ForEach(pages) { page in
                            let progress = store.progress[page.id]
                            Card(name: page.name) {
                                model.tap(page)
                            } picture: {
                                if let progress {
                                    ArtPicture(art: progress.latest).id(progress.latest.updated)
                                } else {
                                    PagePicture(page: page)
                                }
                            }
                            .overlay {
                                if now.contains(page.id) { // 英语正学到这一张
                                    RoundedRectangle(cornerRadius: (theme.isNight ? 22 : 26) * u, style: .continuous)
                                        .strokeBorder(Color.hex("#ffd45e"), lineWidth: 6 * u)
                                        .allowsHitTesting(false)
                                }
                            }
                            .overlay(alignment: .topTrailing) {
                                if let progress {
                                    Badge(progress: progress).padding(10 * u)
                                } else if model.newPages.contains(page.id) {
                                    NewDot(size: 24 * u).padding(14 * u)
                                }
                            }
                            .accessibilityHint(hint(progress))
                        }
                    }
                }
                .onAppear {
                    // 等卡片排好再滚，停在刚画的那张旁边
                    guard let last = model.lastPage, pages.contains(where: { $0.id == last }) else { return }
                    DispatchQueue.main.async { scroll.scrollTo(last, anchor: .center) }
                }
                .onChange(of: model.category) { _ in
                    if let first = pages.first { scroll.scrollTo(first.id, anchor: .top) }
                }
            }
        }
        .padding(.top, 38 * u)
    }

    private func hint(_ progress: PageProgress?) -> String {
        guard let progress else { return "还没画过" }
        return progress.isDone ? "画好了" : "画到一半，\(Int(progress.fraction * 100))%"
    }

    /// 当前分类画好了几张。
    private var tally: some View {
        let countable = pages.filter { $0.id != "blank" }
        let done = countable.filter { store.progress[$0.id]?.isDone == true }.count
        return HStack(spacing: 7 * u) {
            Icon(name: "star", size: 26 * u, fill: .hex("#ffd60a")).foregroundColor(.hex("#b27b00"))
            Text("\(done) / \(countable.count)").font(.round(18 * u)).monospacedDigit()
        }
        .padding(.horizontal, 18 * u)
        .frame(height: 64 * u)
        .surface(Capsule())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("画好了 \(done) 张，一共 \(countable.count) 张")
    }

    private var header: some View {
        HStack(alignment: .bottom, spacing: 12 * u) {
            VStack(alignment: .leading, spacing: 6 * u) {
                Text("小画家").font(.round(15 * u)).tracking(2 * u).foregroundColor(theme.secondary)
                Text(theme.isNight ? "晚上想画什么？" : "今天想画什么？").font(.round(40 * u))
            }
            Spacer()
            tally

            HoldButton(name: "家长区，按住两秒进入") {
                model.overlay = .parent
            } label: {
                Icon(name: "lock", size: 27 * u)
                    .foregroundColor(theme.secondary)
                    .frame(width: 64 * u, height: 64 * u)
                    .surface(Circle())
            }
        }
    }
}

/// 白天是一条分段控件，夜间是一排描边胶囊。分类多，可以左右滑。
private struct CategoryBar: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var library: PageLibrary
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        ScrollViewReader { scroll in
            ScrollView(.horizontal, showsIndicators: false) {
                chips.padding(.horizontal, 44 * u)
            }
            .onAppear { DispatchQueue.main.async { scroll.scrollTo(model.category.id, anchor: .center) } }
            .onChange(of: model.category) { category in
                withAnimation { scroll.scrollTo(category.id, anchor: .center) }
            }
        }
        .frame(height: 62 * u)
    }

    private var chips: some View {
        HStack(spacing: (theme.isNight ? 8 : 2) * u) {
            ForEach(PageCategory.visible(mine: library.pages)) { category in
                let on = model.category == category
                Button {
                    model.pick(category: category)
                } label: {
                    HStack(spacing: 5 * u) {
                        StickerIcon(kind: category.sticker, color: category.color, size: 36 * u)
                            .overlay(alignment: .topTrailing) {
                                if hasNew(category) { NewDot(size: 13 * u) }
                            }
                        Text(category.name).font(.round(17.5 * u)).foregroundColor(textColor(on))
                    }
                        .padding(.leading, 11 * u)
                        .padding(.trailing, 18 * u)
                        .frame(height: 52 * u)
                        .background(chip(on))
                        .contentShape(Rectangle())
                }
                .buttonStyle(SquishStyle())
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(theme.isNight ? 0 : 4 * u)
        .background(
            RoundedRectangle(cornerRadius: 21 * u, style: .continuous)
                .fill(theme.isNight ? Color.clear : theme.track))
    }

    private func hasNew(_ category: PageCategory) -> Bool {
        !model.newPages.isEmpty && Page.all.contains { $0.category == category.id && model.newPages.contains($0.id) && ContentStore.isShown($0) }
    }

    private func textColor(_ on: Bool) -> Color {
        guard on else { return theme.secondary }
        return theme.isNight ? theme.onAccent : theme.text
    }

    @ViewBuilder private func chip(_ on: Bool) -> some View {
        if theme.isNight {
            Capsule()
                .fill(on ? theme.accent : Color.clear)
                .overlay(Capsule().strokeBorder(on ? theme.accent : Color.white.opacity(0.24), lineWidth: 1))
        } else if on {
            RoundedRectangle(cornerRadius: 17 * u, style: .continuous)
                .fill(Color.white)
                .shadow(color: Color.black.opacity(0.14), radius: 2 * u, y: 1 * u)
        }
    }
}

struct CardGrid<Content: View>: View {
    @Environment(\.unit) private var u
    @ViewBuilder let content: () -> Content

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 20 * u), count: 4), spacing: 20 * u) {
            content()
        }
        .padding(.horizontal, 44 * u)
        .padding(.top, 4 * u)
        .padding(.bottom, 42 * u)
    }
}

/// 白天：一张白卡片，名字在里面。夜间：发亮的白纸，名字在下面。
struct Card<Picture: View>: View {
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let name: String
    let action: () -> Void
    @ViewBuilder let picture: () -> Picture

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 0) {
                Color.clear
                    .aspectRatio(4 / 3, contentMode: .fit)
                    .overlay(picture())
                    .clipShape(RoundedRectangle(cornerRadius: theme.isNight ? 22 * u : 0, style: .continuous))
                Text(name)
                    .font(.round(17.5 * u))
                    .padding(.horizontal, theme.isNight ? 6 * u : 20 * u)
                    .padding(.top, 9 * u)
                    .padding(.bottom, theme.isNight ? 2 * u : 17 * u)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(theme.isNight ? Color.clear : Color.white)
            .clipShape(RoundedRectangle(cornerRadius: theme.isNight ? 0 : 26 * u, style: .continuous))
            .shadow(color: Color.black.opacity(theme.isNight ? 0.3 : 0.07), radius: 12 * u, y: 6 * u)
            .contentShape(Rectangle())
        }
        .buttonStyle(SquishStyle())
    }
}

private struct PagePicture: View {
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    let page: Page

    var body: some View {
        if page.id == "blank" {
            blank
        } else if let image = page.thumbnail {
            Image(uiImage: image).resizable().background(Color.white)
        }
    }

    private var blank: some View {
        let shape = RoundedRectangle(cornerRadius: 22 * u, style: .continuous)
        return ZStack {
            if theme.isNight {
                shape.fill(Color.white.opacity(0.06))
                shape.strokeBorder(Color.white.opacity(0.4), style: StrokeStyle(lineWidth: 2, dash: [7, 6]))
            }
            Circle().fill(theme.selected).frame(width: 70 * u, height: 70 * u)
            Icon(name: "plus", size: 34 * u).foregroundColor(theme.onSelected)
        }
    }
}

struct AlbumView: View {
    private func segment(_ name: String, icon: String, words: Bool) -> some View {
        let active = model.showWords == words
        return Button {
            model.speech.hush()
            model.showWords = words
        } label: {
            Label(name, systemImage: icon).font(.round(18 * u))
                .frame(width: 154 * u, height: 52 * u)
                .foregroundColor(active ? theme.onSelected : theme.secondary)
                .background(active ? theme.selected : Color.clear, in: Capsule())
                .contentShape(Rectangle())
        }
        .buttonStyle(SquishStyle())
        .accessibilityAddTraits(active ? .isSelected : [])
    }

    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var store: ArtStore
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        VStack(alignment: .leading, spacing: 22 * u) {
            HStack(spacing: 20 * u) {
                Text("我的画册").font(.round(40 * u))
                Spacer()
                if model.englishOn {
                    HStack(spacing: 4 * u) {
                        segment("我的作品", icon: "square.grid.2x2", words: false)
                        segment("我的单词", icon: "speaker.wave.2", words: true)
                    }
                    .padding(4 * u)
                    .background(theme.track, in: Capsule())
                }
            }
            .padding(.horizontal, 44 * u)

            if model.showWords && model.englishOn && !store.vocabulary.isEmpty {
                ScrollView {
                    CardGrid {
                        ForEach(store.vocabulary) { art in
                            if let word = EnglishPack.word(art.page) {
                                Card(name: word) {
                                    if model.speechOn { model.speech.say(Speech.english(word)) }
                                } picture: {
                                    ArtPicture(art: art).id(art.updated)
                                        .overlay(alignment: .bottomTrailing) {
                                            Image(systemName: model.speechOn ? "speaker.wave.2.fill" : "speaker.slash.fill")
                                                .foregroundColor(theme.onSelected).padding(12 * u)
                                                .background(theme.selected, in: Circle()).padding(8 * u)
                                        }
                                }
                                .accessibilityLabel(Text(word))
                                .disabled(!model.speechOn)
                            }
                        }
                    }
                }
            } else if store.arts.isEmpty || model.showWords {
                VStack(spacing: 28 * u) {
                    Text(model.showWords ? "画好小猫或小鱼，就能收藏单词" : "画册还是空的，先去画一张吧").font(.round(25 * u)).foregroundColor(theme.secondary)
                    PillButton(title: "去画画", isMain: true) { model.go(.home) }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                ScrollView(showsIndicators: false) {
                    CardGrid {
                        ForEach(store.arts) { art in
                            Card(name: Page.find(art.page).name) {
                                model.resume(art)
                            } picture: {
                                ArtPicture(art: art).id(art.updated)
                            }
                        }
                    }
                }
            }
        }
        .padding(.top, 38 * u)
    }
}

/// 红点：刚同步来、还没点开过。
private struct NewDot: View {
    let size: CGFloat

    var body: some View {
        Circle().fill(Color.hex("#ff3b30"))
            .overlay(Circle().strokeBorder(Color.white, lineWidth: size * 0.12))
            .frame(width: size, height: size)
            .allowsHitTesting(false)
            .accessibilityLabel("新的")
    }
}

/// 卡片右上角：画好了是一颗星星，画到一半是进度圈。
private struct Badge: View {
    @Environment(\.unit) private var u
    let progress: PageProgress

    var body: some View {
        ZStack {
            Circle().fill(Color.white)
            if progress.isDone {
                Icon(name: "star", size: 30 * u, fill: .hex("#ffd60a")).foregroundColor(.hex("#b27b00"))
            } else {
                Circle().stroke(Color.hex("#dcdce3"), lineWidth: 5 * u).padding(7 * u)
                Circle().trim(from: 0, to: max(0.06, progress.fraction))
                    .stroke(Color.hex("#34c759"), style: StrokeStyle(lineWidth: 5 * u, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .padding(7 * u)
            }
        }
        .frame(width: 42 * u, height: 42 * u)
        .shadow(color: Color.black.opacity(0.18), radius: 4 * u, y: 2 * u)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// 画好的图再点一次：接着画，还是画张新的。看图就能选。
struct AgainView: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var store: ArtStore
    @Environment(\.unit) private var u

    var body: some View {
        if let page = model.chosen, let latest = store.progress[page.id]?.latest {
            let canPlay = latest.isDone == true && model.canPlay(page), width: CGFloat = canPlay ? 272 : 320
            Panel(title: page.name) {
                HStack(spacing: 24 * u) {
                    if canPlay {
                        choice("和它玩", icon: "hand", width: width) {
                            model.play(latest)
                        } picture: {
                            ArtPicture(art: latest)
                        }
                        .modifier(Beckon())
                    }
                    choice("接着画", icon: "pen", width: width) {
                        model.resume(latest)
                    } picture: {
                        ArtPicture(art: latest)
                    }
                    choice("画张新的", icon: "plus", width: width) {
                        model.start(page)
                    } picture: {
                        PagePicture(page: page)
                    }
                }
            }
        }
    }

    private func choice<Picture: View>(_ title: String, icon: String, width: CGFloat, action: @escaping () -> Void,
                                       @ViewBuilder picture: () -> Picture) -> some View {
        let shape = RoundedRectangle(cornerRadius: 22 * u, style: .continuous)
        return Button {
            model.overlay = nil
            action()
        } label: {
            VStack(spacing: 14 * u) {
                picture()
                    .frame(width: width * u, height: width * 0.75 * u)
                    .background(Color.white)
                    .clipShape(shape)
                    .overlay(shape.strokeBorder(Color.black.opacity(0.12), lineWidth: 1))
                HStack(spacing: 9 * u) {
                    Icon(name: icon, size: 28 * u)
                    Text(title).font(.round(21 * u))
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(SquishStyle())
    }
}

/// “画好啦”旁边的一列小画纸，点一下就开始画。
struct NextPages: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.unit) private var u

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 18 * u, style: .continuous)
        VStack(spacing: 15 * u) {
            ForEach(model.nextPages) { page in
                Button { model.paintNext(page) } label: {
                    PagePicture(page: page)
                        .frame(width: 173 * u, height: 130 * u)
                        .clipShape(shape)
                        .overlay(shape.strokeBorder(Color.black.opacity(0.12), lineWidth: 1))
                        .contentShape(Rectangle())
                }
                .buttonStyle(SquishStyle())
                .accessibilityLabel("下一张画" + page.name)
            }
        }
    }
}

private struct ArtPicture: View {
    @EnvironmentObject private var store: ArtStore
    let art: Art
    @State private var image: UIImage?

    var body: some View {
        ZStack {
            Color.white
            if let image { Image(uiImage: image).resizable() }
        }
        .onAppear { image = store.thumbnail(art) }
    }
}

struct BackButton: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.unit) private var u

    var body: some View {
        Button {
            model.sound.tone(500, 0.08, volume: 0.1)
            model.go(model.screen == .english ? model.englishReturn : .home)
        } label: {
            Icon(name: "back", size: 27 * u)
                .frame(width: 64 * u, height: 64 * u)
                .surface(Circle())
        }
        .buttonStyle(SquishStyle())
        .accessibilityLabel(Text(model.screen == .english && model.englishReturn == .world ? "回到我的世界" : "回首页"))
    }
}
