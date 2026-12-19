import Foundation

/// 从网上取最新的画纸、故事和声音。网上那份由 tools/upload.js 传到 Cloudflare，只读，不上传任何东西。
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

    /// 同步地址，编译时从 GitHub 的密钥库放进来，里面带着密钥。
    static var home: URL? {
        guard let text = Bundle.main.object(forInfoDictionaryKey: "SyncURL") as? String, text.hasPrefix("https://") else { return nil }
        return URL(string: text)
    }

    private static let session: URLSession = {
        let setup = URLSessionConfiguration.ephemeral // 不留缓存，每次都是最新的
        setup.timeoutIntervalForRequest = 20
        setup.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: setup)
    }()

    static func connect() async throws -> Fetch {
        guard let home else { throw Failure.notSetUp }
        return { try await get($0, from: home) }
    }

    /// 只认状态 200。传没传完整，由各家按大小或校验码核对。
    static func get(_ path: String, from home: URL, session: URLSession? = nil) async throws -> Data {
        let address = home.appendingPathComponent(String(path.drop { $0 == "/" }))
        let data: Data, reply: URLResponse
        do { (data, reply) = try await (session ?? Self.session).data(from: address) } catch { throw Failure.offline }
        guard (reply as? HTTPURLResponse)?.statusCode == 200 else { throw Failure.badReply }
        return data
    }
}
