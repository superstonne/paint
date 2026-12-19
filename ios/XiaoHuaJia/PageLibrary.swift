import PhotosUI
import SwiftUI
import VisionKit

/// 家长自己加的画纸。只存在这台 iPad 里，不联网。每张一个目录：page.json、labels.bin、lines.png。
@MainActor
final class PageLibrary: ObservableObject {
    @Published private(set) var pages: [Page] = []
    /// 正在处理第几张、一共几张。
    @Published private(set) var progress: (done: Int, total: Int)?
    @Published var message: String?

    private struct Info: Codable {
        let id: String
        let name: String
        let added: Date
        var hidden: Bool
        let regions: Int
    }

    private let root: URL
    private var infos: [Info] = []

    init(root: URL? = nil) {
        self.root = root ?? FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Pages", isDirectory: true)
        let folders = (try? FileManager.default.contentsOfDirectory(at: self.root, includingPropertiesForKeys: nil)) ?? []
        infos = folders.compactMap { folder in
            guard let data = try? Data(contentsOf: folder.appendingPathComponent("page.json")) else { return nil }
            return try? JSONDecoder().decode(Info.self, from: data)
        }
        refresh()
    }

    private func folder(_ id: String) -> URL { root.appendingPathComponent(id, isDirectory: true) }

    private func refresh() {
        infos.sort { $0.added > $1.added }
        let known = Dictionary(Page.imported.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        let all = infos.map { known[$0.id] ?? Page(id: $0.id, name: $0.name, folder: folder($0.id), regionCount: $0.regions) }
        Page.imported = all
        let hidden = Set(infos.filter(\.hidden).map(\.id))
        pages = all.filter { !hidden.contains($0.id) }
    }

    /// 逐张处理，认不出线条的跳过并说明。
    func add(_ count: Int, load: (Int) async -> UIImage?) async {
        guard progress == nil, count > 0 else { return }
        message = nil
        var failed = 0
        for i in 0..<count {
            progress = (i, count)
            guard let image = await load(i), await add(image) else {
                failed += 1
                continue
            }
        }
        progress = nil
        if failed > 0 { message = "有 \(failed) 张没认出线条。请用白底黑线的涂色图，彩色图不行。" }
    }

    func add(_ image: UIImage) async -> Bool {
        let id = "my-" + UUID().uuidString, folder = folder(id)
        let name = "我的图 \(infos.count + 1)"
        let saved = await Task.detached(priority: .userInitiated) { () -> Info? in
            guard let art = TracedArt.trace(image) else { return nil }
            let info = Info(id: id, name: name, added: Date(), hidden: false, regions: art.regionCount)
            do {
                try art.write(to: folder)
                try JSONEncoder().encode(info).write(to: folder.appendingPathComponent("page.json"), options: .atomic)
                return info
            } catch {
                NSLog("保存画纸失败：\(error)")
                try? FileManager.default.removeItem(at: folder)
                return nil
            }
        }.value
        guard let saved else { return false }
        infos.append(saved)
        refresh()
        return true
    }

    /// 画册里还有用到这张画纸的作品时，只从图库里藏起来，作品不受影响。
    func remove(_ page: Page, isUsed: Bool) {
        guard let i = infos.firstIndex(where: { $0.id == page.id }) else { return }
        if isUsed {
            infos[i].hidden = true
            try? JSONEncoder().encode(infos[i]).write(to: folder(page.id).appendingPathComponent("page.json"), options: .atomic)
        } else {
            infos.remove(at: i)
            try? FileManager.default.removeItem(at: folder(page.id))
        }
        refresh()
    }
}

// MARK: 界面

/// 家长区里的“加画纸”。
struct PagesView: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var library: PageLibrary
    @EnvironmentObject private var store: ArtStore
    @Environment(\.theme) private var theme
    @Environment(\.unit) private var u
    @State private var isPicking = false
    @State private var isScanning = false
    @State private var picked: [PhotosPickerItem] = []
    @State private var removing: String?

    var body: some View {
        Panel(title: "我的画纸") {
            HStack(spacing: 14 * u) {
                PillButton(title: "从相册选", icon: "album", isMain: true) { isPicking = true }
                if VNDocumentCameraViewController.isSupported {
                    PillButton(title: "拍涂色书", icon: "plus") { isScanning = true }
                }
            }
            .disabled(library.progress != nil)
            .opacity(library.progress == nil ? 1 : 0.4)

            Text(status)
                .font(.system(size: 17 * u))
                .foregroundColor(theme.secondary)
                .multilineTextAlignment(.center)

            ScrollView {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 14 * u), count: 4), spacing: 14 * u) {
                    ForEach(library.pages) { page in cell(page) }
                }
                .padding(4 * u)
            }
            .frame(width: 720 * u, height: 300 * u)

            PillButton(title: "完成") { model.overlay = nil }
        }
        .photosPicker(isPresented: $isPicking, selection: $picked, maxSelectionCount: 50, matching: .images)
        .onChange(of: picked) { items in
            guard !items.isEmpty else { return }
            picked = []
            Task {
                await library.add(items.count) { i in
                    guard let data = try? await items[i].loadTransferable(type: Data.self) else { return nil }
                    return UIImage(data: data)
                }
            }
        }
        .fullScreenCover(isPresented: $isScanning) {
            Scanner { images in
                isScanning = false
                Task { await library.add(images.count) { images[$0] } }
            }
            .ignoresSafeArea()
        }
    }

    private var status: String {
        if let p = library.progress { return "正在处理第 \(p.done + 1) 张，共 \(p.total) 张……" }
        return library.message ?? "白底黑线的涂色图效果最好，一次最多选 50 张。图片只存在这台 iPad 里。"
    }

    private func cell(_ page: Page) -> some View {
        let isRemoving = removing == page.id
        return Image(uiImage: page.thumbnail ?? UIImage())
            .resizable()
            .aspectRatio(4 / 3, contentMode: .fit)
            .background(Color.white)
            .overlay(Color.black.opacity(isRemoving ? 0.55 : 0))
            .overlay {
                if isRemoving {
                    Button {
                        library.remove(page, isUsed: store.arts.contains { $0.page == page.id })
                        removing = nil
                    } label: {
                        Text("删除").font(.round(18 * u)).foregroundColor(.white)
                            .padding(.horizontal, 20 * u).padding(.vertical, 10 * u)
                            .background(Capsule().fill(Color.hex("#c9241b")))
                    }
                    .buttonStyle(SquishStyle())
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 14 * u, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14 * u, style: .continuous).strokeBorder(theme.secondary.opacity(0.35), lineWidth: 1))
            .onTapGesture { removing = isRemoving ? nil : page.id }
            .accessibilityLabel(page.name)
    }
}

/// 系统的文稿扫描：自动找到纸的边缘并拉正，可以连拍多页。
private struct Scanner: UIViewControllerRepresentable {
    let onFinish: ([UIImage]) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onFinish) }

    func makeUIViewController(context: Context) -> VNDocumentCameraViewController {
        let controller = VNDocumentCameraViewController()
        controller.delegate = context.coordinator
        return controller
    }

    func updateUIViewController(_ controller: VNDocumentCameraViewController, context: Context) {}

    final class Coordinator: NSObject, VNDocumentCameraViewControllerDelegate {
        private let onFinish: ([UIImage]) -> Void
        init(_ onFinish: @escaping ([UIImage]) -> Void) { self.onFinish = onFinish }

        func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
            onFinish((0..<scan.pageCount).map { scan.imageOfPage(at: $0) })
        }

        func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) { onFinish([]) }

        func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
            NSLog("扫描失败：\(error)")
            onFinish([])
        }
    }
}
