import Foundation

/// What the app and its share extension leave for each other. Each has a
/// container of its own; the App Group is the one place both can reach.
///
/// The app leaves the ticket and the page's sentences, the extension a link
/// that it could not send.
struct ShareStore {
    /// The same name stands in the entitlements of both.
    static let group = "group.com.cuevote.app"

    private enum Key {
        static let ticket = "share.ticket"
        static let texts = "share.texts"
        static let link = "share.link"
    }

    private let defaults: UserDefaults

    init(defaults: UserDefaults? = UserDefaults(suiteName: ShareStore.group)) {
        guard let defaults else { preconditionFailure("No user defaults for the App Group") }
        self.defaults = defaults
    }

    // MARK: The channel

    /// The ticket, as long as it lasts. The server decides in the end; this
    /// only spares a request that cannot succeed.
    func ticket(at now: Date = .now) -> ShareTicket? {
        guard let data = defaults.data(forKey: Key.ticket),
              let ticket = try? JSONDecoder().decode(ShareTicket.self, from: data), ticket.expires > now else { return nil }
        return ticket
    }

    var texts: ShareTexts {
        ShareTexts(page: defaults.dictionary(forKey: Key.texts) ?? [:])
    }

    /// The page shows a channel. Takes the place of an earlier one.
    func remember(_ ticket: ShareTicket, texts: ShareTexts) {
        defaults.set(try? JSONEncoder().encode(ticket), forKey: Key.ticket)
        defaults.set(texts.byKey, forKey: Key.texts)
    }

    /// The channel was left, or the person signed out. The sentences stay:
    /// the one for "no channel" is needed from now on.
    func forgetTicket() {
        defaults.removeObject(forKey: Key.ticket)
    }

    /// The server no longer takes this ticket. One that the page has handed
    /// over in the meantime stays.
    func forget(_ ticket: ShareTicket) {
        if self.ticket()?.token == ticket.token { forgetTicket() }
    }

    // MARK: The link that waits

    /// Keeps a link for the page. Takes the place of an earlier one.
    func keep(_ link: String) {
        defaults.set(link, forKey: Key.link)
    }

    var hasLink: Bool {
        defaults.string(forKey: Key.link) != nil
    }

    /// The link that waits, and nothing the next time: handed out twice, it
    /// would put the video into the channel twice.
    func takeLink() -> String? {
        defer { defaults.removeObject(forKey: Key.link) }
        return defaults.string(forKey: Key.link)
    }
}
