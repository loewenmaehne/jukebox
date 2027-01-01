import Foundation

/// The request that puts a shared video into the channel.
enum ShareRequest {
    /// The server gives up after 20 seconds.
    static let timeLimit: TimeInterval = 25

    static func make(_ link: String, with ticket: ShareTicket) -> URLRequest {
        var request = URLRequest(url: ticket.server.appending(path: "api/share"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["ticket": ticket.token, "text": link])
        return request
    }

    /// A session that leaves nothing behind on the phone. It does not wait for
    /// a network either: the person is looking at the panel.
    static func session() -> URLSession {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = timeLimit
        configuration.timeoutIntervalForResource = timeLimit
        configuration.waitsForConnectivity = false
        configuration.httpCookieStorage = nil
        configuration.urlCache = nil
        return URLSession(configuration: configuration, delegate: NoRedirects(), delegateQueue: nil)
    }
}

/// A redirect would send the share again, and the ticket to another address.
private final class NoRedirects: NSObject, URLSessionTaskDelegate {
    // Not the async form of this method: Swift 6.4 crashes while it compiles
    // that with the app's concurrency settings.
    func urlSession(
        _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void
    ) {
        completionHandler(nil)
    }
}

/// What became of a shared link.
enum ShareAnswer: Equatable, Sendable {
    case queued(title: String?, channel: String?)
    case waiting(title: String?, channel: String?)
    /// `minutes` belongs to some reasons, such as the longest video a channel takes.
    case refused(reason: String?, minutes: Int?)
    case tooSoon
    /// Nothing that was shared is a link to a video.
    case noLink
    /// The ticket does not count, or there is none.
    case void
    /// No answer, or none that says anything: no network, the server is down,
    /// a page of whatever stands in front of it.
    case offline

    /// The server's answer. Its `code` says everything the status does.
    init(body: Data) {
        let answer = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] ?? [:]
        let title = answer["title"] as? String
        let channel = answer["channel"] as? String
        switch answer["code"] as? String {
        case "queued": self = .queued(title: title, channel: channel)
        case "waiting": self = .waiting(title: title, channel: channel)
        case "refused": self = .refused(reason: answer["reason"] as? String, minutes: answer["minutes"] as? Int)
        case "tooSoon": self = .tooSoon
        case "noLink": self = .noLink
        case "void": self = .void
        default: self = .offline
        }
    }
}

/// One share on its way to the channel.
struct ShareDelivery {
    let store: ShareStore
    /// Sends a request and returns the body of the answer.
    let send: (URLRequest) async throws -> Data

    /// Sends the link, once. Without an answer nobody knows whether the video
    /// has arrived, and a second request could add it twice: so nothing here
    /// tries again, and only a link that the server surely did not take stays
    /// for the app. Without a link nothing is sent and nothing stays.
    func deliver(_ link: String?) async -> ShareAnswer {
        guard let link else { return .noLink }
        guard let ticket = store.ticket() else {
            store.keep(link)
            return .void
        }
        guard let body = try? await send(ShareRequest.make(link, with: ticket)) else { return .offline }
        let answer = ShareAnswer(body: body)
        if answer == .void {
            store.forget(ticket)
            store.keep(link)
        }
        return answer
    }
}
