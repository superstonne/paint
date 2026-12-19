import Foundation
import Network

/// 在家里的 Wi-Fi 上找到电脑，取回最新的画纸。电脑端是 tools/serve.js。
enum ContentSync {
    static let service = "_xiaohuajia._tcp"

    enum Failure: LocalizedError {
        case notFound, notAllowed, badReply
        var errorDescription: String? {
            switch self {
            case .notFound: return "没找到电脑。看看电脑上的同步程序开了没有，是不是同一个 Wi-Fi"
            case .notAllowed: return "请到 设置 → 隐私与安全性 → 本地网络，打开“小画家”"
            case .badReply: return "电脑没有正常回应，再试一次"
            }
        }
    }

    /// 给一个路径，取回那个文件。
    typealias Fetch = (String) async throws -> Data

    static func connect() async throws -> Fetch {
        let computer = try await find(within: 20)
        return { try await get($0, from: computer) }
    }

    /// 第一次会弹出“允许查找本地网络设备”，所以多等一会儿。
    static func find(within seconds: Double) async throws -> NWEndpoint {
        let queue = DispatchQueue(label: "content-find")
        let browser = NWBrowser(for: .bonjour(type: service, domain: nil), using: .tcp)
        defer { browser.cancel() }
        return try await withCheckedThrowingContinuation { continuation in
            let once = Once(continuation)
            let permission = Permission()
            browser.browseResultsChangedHandler = { results, _ in
                if let found = results.first { once.finish(.success(found.endpoint)) }
            }
            browser.stateUpdateHandler = { state in
                switch state {
                case .waiting(.dns(let code)) where code == -65570: permission.isDenied = true // 还没允许访问本地网络
                case .ready: permission.isDenied = false
                case .failed: once.finish(.failure(Failure.notFound))
                default: break
                }
            }
            browser.start(queue: queue)
            queue.asyncAfter(deadline: .now() + seconds) {
                once.finish(.failure(permission.isDenied ? Failure.notAllowed : Failure.notFound))
            }
        }
    }

    /// 一次最简单的 HTTP 请求。直接连找到的设备，不需要知道它的地址。
    static func get(_ path: String, from endpoint: NWEndpoint, within seconds: Double = 20) async throws -> Data {
        let queue = DispatchQueue(label: "content-get")
        let connection = NWConnection(to: endpoint, using: .tcp)
        defer { connection.cancel() }
        let reply: Data = try await withCheckedThrowingContinuation { continuation in
            let once = Once(continuation)
            let reader = Reader(connection: connection, once: once)
            connection.stateUpdateHandler = { state in
                switch state {
                case .ready:
                    let request = "GET \(path) HTTP/1.0\r\nHost: xiaohuajia\r\nConnection: close\r\n\r\n"
                    connection.send(content: Data(request.utf8), completion: .contentProcessed { _ in })
                    reader.read()
                case .failed:
                    once.finish(.failure(Failure.badReply))
                default:
                    break
                }
            }
            connection.start(queue: queue)
            queue.asyncAfter(deadline: .now() + seconds) { once.finish(.failure(Failure.badReply)) }
        }
        return try body(of: reply)
    }

    /// 取出正文。状态不是 200，或者没传完整，都不要。
    static func body(of reply: Data) throws -> Data {
        guard let split = reply.range(of: Data("\r\n\r\n".utf8)),
              let head = String(data: reply[..<split.lowerBound], encoding: .utf8) else { throw Failure.badReply }
        let lines = head.components(separatedBy: "\r\n")
        let status = lines[0].split(separator: " ")
        let length = lines.dropFirst().first { $0.lowercased().hasPrefix("content-length:") }
            .flatMap { Int($0.split(separator: ":")[1].trimmingCharacters(in: .whitespaces)) }
        let body = Data(reply[split.upperBound...])
        guard status.count > 1, status[1] == "200", length == body.count else { throw Failure.badReply }
        return body
    }

    /// 一段一段收，直到对方说完。只在自己的队列里用。
    private final class Reader: @unchecked Sendable {
        private let connection: NWConnection
        private let once: Once<Data>
        private var received = Data()

        init(connection: NWConnection, once: Once<Data>) {
            self.connection = connection
            self.once = once
        }

        func read() {
            connection.receive(minimumIncompleteLength: 1, maximumLength: 1 << 16) { [self] data, _, isComplete, error in
                if let data { received.append(data) }
                if received.count > 30_000_000 {
                    once.finish(.failure(Failure.badReply))
                } else if isComplete {
                    once.finish(.success(received))
                } else if error != nil {
                    once.finish(.failure(Failure.badReply))
                } else {
                    read()
                }
            }
        }
    }

    /// 查找时系统说过“不允许访问本地网络”。
    private final class Permission: @unchecked Sendable { var isDenied = false }

    /// 超时和结果可能同时到，只认第一个。
    private final class Once<Value>: @unchecked Sendable {
        private let lock = NSLock()
        private var continuation: CheckedContinuation<Value, Error>?

        init(_ continuation: CheckedContinuation<Value, Error>) { self.continuation = continuation }

        func finish(_ result: Result<Value, Error>) {
            lock.lock()
            let waiting = continuation
            continuation = nil
            lock.unlock()
            waiting?.resume(with: result)
        }
    }
}
