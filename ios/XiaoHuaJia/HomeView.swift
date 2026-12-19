import SwiftUI

struct HomeView: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var library: PageLibrary
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        VStack(alignment: .leading, spacing: 22 * u) {
            header.padding(.horizontal, 44 * u)
            CategoryBar().padding(.horizontal, 44 * u)
            ScrollView(showsIndicators: false) {
                CardGrid {
                    ForEach(model.category.pages(mine: library.pages)) { page in
                        Card(name: page.name) {
                            model.start(page)
                        } picture: {
                            PagePicture(page: page)
                        }
                    }
                }
            }
        }
        .padding(.top, 38 * u)
    }

    private var header: some View {
        HStack(alignment: .bottom, spacing: 12 * u) {
            VStack(alignment: .leading, spacing: 6 * u) {
                Text("小画家").font(.round(15 * u)).tracking(2 * u).foregroundColor(theme.secondary)
                Text(theme.isNight ? "晚上想画什么？" : "今天想画什么？").font(.round(40 * u))
            }
            Spacer()
            Button {
                model.sound.tone(600, 0.06, volume: 0.1)
                model.go(.album)
            } label: {
                HStack(spacing: 10 * u) {
                    Icon(name: "album", size: 28 * u).foregroundColor(theme.accent)
                    Text("我的画册").font(.round(18 * u))
                }
                .padding(.horizontal, 22 * u)
                .frame(height: 64 * u)
                .surface(Capsule())
            }
            .buttonStyle(SquishStyle())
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

/// 白天是一条分段控件，夜间是一排描边胶囊。
private struct CategoryBar: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var library: PageLibrary
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        HStack(spacing: (theme.isNight ? 10 : 2) * u) {
            ForEach(PageCategory.allCases.filter { $0 != .mine || !library.pages.isEmpty }) { category in
                let on = model.category == category
                Button {
                    model.category = category
                    model.sound.tone(600, 0.06, volume: 0.1)
                } label: {
                    Text(category.name)
                        .font(.round(17.5 * u))
                        .foregroundColor(textColor(on))
                        .padding(.horizontal, 26 * u)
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
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var store: ArtStore
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u

    var body: some View {
        VStack(alignment: .leading, spacing: 22 * u) {
            HStack(spacing: 20 * u) {
                BackButton()
                Text("我的画册").font(.round(40 * u))
            }
            .padding(.horizontal, 44 * u)

            if store.arts.isEmpty {
                VStack(spacing: 28 * u) {
                    Text("画册还是空的，先去画一张吧").font(.round(25 * u)).foregroundColor(theme.secondary)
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
            model.go(.home)
        } label: {
            Icon(name: "back", size: 27 * u)
                .frame(width: 64 * u, height: 64 * u)
                .surface(Circle())
        }
        .buttonStyle(SquishStyle())
        .accessibilityLabel("回首页")
    }
}
