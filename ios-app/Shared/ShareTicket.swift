import Foundation

/// What lets somebody put a video into their channel from another app: a
/// ticket of the server (share-tickets.js). The page asks for it while it
/// shows the channel and hands it to the app. The share extension needs it,
/// because it is a program of its own, without the page and its sign-in.
///
/// It allows one thing only, to suggest videos into this one channel as this
/// person, and it ends after twelve hours.
struct ShareTicket: Codable, Equatable, Sendable {
    static let lifetime: TimeInterval = 12 * 60 * 60

    /// 43 base64url characters.
    let token: String
    /// The channel's name, for the panel.
    let channel: String
    let expires: Date
    /// The server that gave the ticket: CueVote, or the local server of a
    /// debug build. The system starts the extension without the environment
    /// the app learns that address from, so it goes along with the ticket.
    let server: URL

    /// From the page's message. Nothing, when a field breaks the limits that
    /// the page and the app have agreed on. The page counts characters as
    /// JavaScript does, in UTF-16 units, so the app does too.
    init?(message: [String: Any], server: URL, now: Date = .now) {
        guard let token = message["ticket"] as? String, token.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil,
              let channel = message["channel"] as? String, (1...100).contains(channel.utf16.count),
              let milliseconds = (message["expiresAt"] as? NSNumber)?.doubleValue, milliseconds.isFinite else { return nil }
        let expires = Date(timeIntervalSince1970: milliseconds / 1000)
        guard expires > now else { return nil }
        self.token = token
        self.channel = channel
        // A phone whose clock is slow would keep it for longer than it lasts.
        self.expires = min(expires, now.addingTimeInterval(Self.lifetime))
        self.server = server
    }
}

/// What the panel of the share extension can say.
enum ShareSentence: String, CaseIterable, Sendable {
    case sending
    /// The video is in the queue.
    case queued
    /// The host decides about the video.
    case waiting
    /// The channel does not take the video. There can be a sentence for the
    /// reason as well (ShareTexts).
    case refused
    case tooSoon
    case noLink
    case offline
    /// No ticket, or one that has ended: the video waits for the app.
    case noChannel
}

/// The page's sentences for the panel, in the language the person uses CueVote
/// in: one for everything in ShareSentence, and one for each reason a channel
/// can have to refuse a video, under the name of the reason (VIDEO_TOO_LONG).
struct ShareTexts: Equatable, Sendable {
    static let maximum = 40

    private(set) var byKey: [String: String] = [:]

    init() {}

    /// Takes what keeps to the limits and leaves out the rest: a sentence that
    /// is missing costs nothing, as the app has its own.
    init(page texts: [String: Any]) {
        let valid = texts.compactMapValues { $0 as? String }.filter { key, sentence in
            (ShareSentence(rawValue: key) != nil || Self.isReason(key)) && (1...200).contains(sentence.utf16.count)
        }
        // Too many of them cost the last reasons, never one of the eight above.
        let keys = valid.keys.sorted { (Self.isReason($0) ? 1 : 0, $0) < (Self.isReason($1) ? 1 : 0, $1) }
        for key in keys.prefix(Self.maximum) { byKey[key] = valid[key] }
    }

    subscript(sentence: ShareSentence) -> String? { byKey[sentence.rawValue] }

    /// The sentence for a reason the server gives. Anything that does not look
    /// like a reason gets none: "queued" would say the opposite.
    subscript(reason reason: String) -> String? { Self.isReason(reason) ? byKey[reason] : nil }

    private static func isReason(_ key: String) -> Bool {
        key.wholeMatch(of: /[A-Z_]{1,40}/) != nil
    }
}
