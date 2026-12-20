import Foundation

/// 从网上取最新的画纸、英语游戏和声音。网上那份由 tools/upload.js 传到 Cloudflare。
/// 来取时只报 App 和内容的版本号，还有这个 App 哪天到期，后台好知道更新到了没有、该不该重装；孩子的画、名字、设备信息一概不发。
enum ContentSync {
    enum Failure: LocalizedError {
        case notSetUp, offline, badReply
        var errorDescription: String? {
            switch self {
            case .notSetUp: return "这个安装包没有带同步地址"
            case .offline: return "没连上网，等会儿再试"
            case .badReply: return "没有取到，等会儿再试"
            }
        }
    }

    /// 给一个路径，取回那个文件。
    typealias Fetch = (String) async throws -> Data

    /// 同步地址，编译时从 GitHub 的密钥库放进来，里面带着密钥。可以有几个，用空格隔开，前面的先试。
    static func homes(in text: String? = Bundle.main.object(forInfoDictionaryKey: "SyncURL") as? String) -> [URL] {
        (text ?? "").split(separator: " ").filter { $0.hasPrefix("https://") }.compactMap { URL(string: String($0)) }
    }

    private static let session: URLSession = {
        let setup = URLSessionConfiguration.ephemeral // 不留缓存，每次都是最新的
        setup.timeoutIntervalForRequest = 15
        setup.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: setup)
    }()

    static func connect() async throws -> Fetch {
        let list = homes(), mine = versions()
        guard !list.isEmpty else { throw Failure.notSetUp }
        return try await firstAlive(list) { try await get($0, from: $1, headers: mine) }
    }

    /// 有的网络连不上某个地址，就换下一个。通了的那个，这一趟一直用它。
    static func firstAlive(_ homes: [URL], get: @escaping (String, URL) async throws -> Data) async throws -> Fetch {
        var problem: Error = Failure.notSetUp
        for home in homes {
            do {
                _ = try await get("/english.json", home)
                return { try await get($0, home) }
            } catch { problem = error }
        }
        throw problem
    }

    /// App 版本，和现在手上的画纸、英语游戏是哪一版。
    static func versions() -> [String: String] {
        ["X-App": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "",
         "X-Content": String(ContentStore.current.version),
         "X-English": String(EnglishPack.manifest(in: EnglishPack.current())?.version ?? 0),
         "X-Expires": expiry(of: Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision")).map { String(Int($0.timeIntervalSince1970)) } ?? "0"]
    }

    /// 免费签名 7 天到期，日期写在安装包的描述文件里。模拟器和正式上架的没有这个文件。
    static func expiry(of file: URL?) -> Date? {
        guard let file, let data = try? Data(contentsOf: file),
              let start = data.range(of: Data("<?xml".utf8)), let end = data.range(of: Data("</plist>".utf8)),
              start.lowerBound < end.upperBound,
              let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil) as? [String: Any]
        else { return nil }
        return plist["ExpirationDate"] as? Date
    }

    /// 只认状态 200。传没传完整，由各家按大小或校验码核对。
    static func get(_ path: String, from home: URL, headers: [String: String] = [:], session: URLSession? = nil) async throws -> Data {
        let address = home.appendingPathComponent(String(path.drop { $0 == "/" }))
        var request = URLRequest(url: address)
        headers.forEach { request.setValue($1, forHTTPHeaderField: $0) }
        let data: Data, reply: URLResponse
        do { (data, reply) = try await (session ?? Self.session).data(for: request) } catch { throw Failure.offline }
        guard (reply as? HTTPURLResponse)?.statusCode == 200 else { throw Failure.badReply }
        return data
    }
}
