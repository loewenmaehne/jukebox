import Foundation
import Testing
import WebKit
@testable import CueVote

private let token = String(repeating: "aB3-_xY9z", count: 5).prefix(43).description
private let link = "https://youtu.be/dQw4w9WgXcQ"
private let otherLink = "https://www.youtube.com/watch?v=9bZkp7q19f0"

/// What the page sends while it shows a channel.
private func channelMessage(_ changes: [String: Any] = [:]) -> [String: Any] {
    let message: [String: Any] = [
        "type": "shareChannel", "ticket": token, "channel": "Late Night",
        "expiresAt": (Date.now.timeIntervalSince1970 + 3600) * 1000,
        "texts": ["queued": "“{title}” is in."],
    ]
    return message.merging(changes) { $1 }
}

/// A ticket that ends after `seconds`, or has ended when they are negative.
private func ticket(token: String = token, endsIn seconds: TimeInterval = 3600, server: URL = AppConfig.productionURL) throws -> ShareTicket {
    let end = Date.now.addingTimeInterval(seconds)
    let message = channelMessage(["ticket": token, "expiresAt": end.timeIntervalSince1970 * 1000])
    return try #require(ShareTicket(message: message, server: server, now: end.addingTimeInterval(-3600)))
}

/// A store that is not the app's own, for one test.
private final class TestStore {
    private let name = "ShareTests-\(UUID().uuidString)"
    let shares: ShareStore

    init() {
        shares = ShareStore(defaults: UserDefaults(suiteName: name))
    }

    deinit {
        UserDefaults.standard.removePersistentDomain(forName: name)
    }
}

@Suite("Share ticket")
struct ShareTicketTests {
    private let now = Date(timeIntervalSince1970: 1_800_000_000)

    private func read(_ changes: [String: Any] = [:]) -> ShareTicket? {
        let message = channelMessage(["expiresAt": 1_800_003_600_000]).merging(changes) { $1 }
        return ShareTicket(message: message, server: AppConfig.productionURL, now: now)
    }

    @Test("Is read from the page's message")
    func fields() throws {
        let ticket = try #require(read())
        #expect(ticket.token == token)
        #expect(ticket.channel == "Late Night")
        #expect(ticket.expires == now.addingTimeInterval(3600))
        #expect(read(["channel": String(repeating: "x", count: 100)]) != nil)
    }

    @Test("Is refused when a field breaks the limits", arguments: [
        ["ticket": String(token.dropLast())],
        ["ticket": token + "a"],
        ["ticket": String(token.dropLast()) + "+"],
        ["ticket": String(token.dropLast()) + "ä"],
        ["ticket": token + "\n"],
        ["ticket": 42],
        ["channel": ""],
        ["channel": String(repeating: "x", count: 101)],
        // JavaScript counts two for each of them.
        ["channel": String(repeating: "🎉", count: 51)],
        ["channel": 42],
        ["expiresAt": "tomorrow"],
        ["expiresAt": Double.nan],
        ["expiresAt": Double.infinity],
        ["expiresAt": 1_800_000_000_000],
        ["expiresAt": -1],
    ] as [[String: any Sendable]])
    func limits(changes: [String: any Sendable]) {
        #expect(read(changes) == nil)
    }

    @Test("Lasts for twelve hours at most, also on a phone whose clock is slow")
    func lifetime() {
        #expect(read(["expiresAt": 1_800_000_000_000 + 13 * 3_600_000])?.expires == now.addingTimeInterval(12 * 3600))
    }
}

@Suite("The page's sentences for the panel")
struct ShareTextsTests {
    @Test("What breaks the limits is left out, the rest stays")
    func limits() {
        let long = String(repeating: "x", count: 200)
        let texts = ShareTexts(page: [
            "queued": "In the queue", "refused": long, "VIDEO_TOO_LONG": "Too long", String(repeating: "A", count: 40): "Longest name",
            "waiting": long + "x", "offline": "", "sending": 42,
            "unknown": "No such key", "video_too_long": "Small letters", String(repeating: "A", count: 41): "Name too long",
        ])
        #expect(Set(texts.byKey.keys) == ["queued", "refused", "VIDEO_TOO_LONG", String(repeating: "A", count: 40)])
        #expect(texts[.queued] == "In the queue")
        #expect(texts[.waiting] == nil)
    }

    @Test("There are 40 at most, and the reasons never push out the others")
    func maximum() {
        var page = Dictionary(uniqueKeysWithValues: ShareSentence.allCases.map { ($0.rawValue, "x") })
        for letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ" { page["A_\(letter)"] = "x"; page["B_\(letter)"] = "x" }
        let texts = ShareTexts(page: page)
        #expect(texts.byKey.count == 40)
        for sentence in ShareSentence.allCases { #expect(texts[sentence] == "x") }
    }

    @Test("A reason finds its own sentence only")
    func reasons() {
        let texts = ShareTexts(page: ["queued": "In the queue", "VIDEO_TOO_LONG": "Too long"])
        #expect(texts[reason: "VIDEO_TOO_LONG"] == "Too long")
        #expect(texts[reason: "BLOCKED"] == nil)
        #expect(texts[reason: "queued"] == nil)
    }
}

@Suite("What the app and the share extension leave for each other")
struct ShareStoreTests {
    private let test = TestStore()
    private var shares: ShareStore { test.shares }

    @Test("A new ticket takes the place of the last one, and its sentences too")
    func replaced() throws {
        shares.remember(try ticket(), texts: ShareTexts(page: ["queued": "In", "sending": "Going"]))
        let next = try ticket(token: String(repeating: "b", count: 43))
        shares.remember(next, texts: ShareTexts(page: ["queued": "Drin"]))
        #expect(shares.ticket() == next)
        #expect(shares.texts == ShareTexts(page: ["queued": "Drin"]))
    }

    @Test("Without a channel the ticket is gone, and the sentences are still there to say so")
    func left() throws {
        let texts = ShareTexts(page: ["noChannel": "Öffne CueVote."])
        shares.remember(try ticket(), texts: texts)
        shares.forgetTicket()
        #expect(shares.ticket() == nil)
        #expect(shares.texts == texts)
    }

    @Test("A ticket ends with its time")
    func expired() throws {
        let ticket = try ticket()
        shares.remember(ticket, texts: ShareTexts())
        #expect(shares.ticket(at: ticket.expires.addingTimeInterval(-1)) == ticket)
        #expect(shares.ticket(at: ticket.expires) == nil)
    }

    @Test("A link that waits is handed out once, and only the last one waits")
    func waitingLink() {
        #expect(!shares.hasLink)
        #expect(shares.takeLink() == nil)
        shares.keep(otherLink)
        shares.keep(link)
        #expect(shares.hasLink)
        #expect(shares.takeLink() == link)
        #expect(!shares.hasLink)
        #expect(shares.takeLink() == nil)
    }

    @Test("The App Group stands in the entitlements of both")
    func group() throws {
        // Only where the sources are at hand, as the app does not carry them.
        let sources = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        for file in ["CueVote/CueVote.entitlements", "CueVoteShare/CueVoteShare.entitlements"] {
            guard let data = try? Data(contentsOf: sources.appending(path: file)) else { continue }
            let entitlements = try #require(try PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any])
            #expect(entitlements["com.apple.security.application-groups"] as? [String] == [ShareStore.group], "\(file)")
        }
    }
}

@Suite("The link in what another app shares")
struct SharedLinkTests {
    @Test("The first address in a text goes, and nothing else of it", arguments: [
        (link, link),
        ("Have you seen \(link) already?", link),
        ("A title\n\(link)", link),
        ("A title\r\n\(link)\r\nand what comes after it", link),
        ("\(link) or \(otherLink)", link),
        ("\(otherLink)\n\(link)", otherLink),
        ("A title:HTTPS://YouTu.be/dQw4w9WgXcQ", "HTTPS://YouTu.be/dQw4w9WgXcQ"),
        ("http://localhost:5173/#uitest", "http://localhost:5173/#uitest"),
        // As TikTok's app shares a video.
        ("Check out Mia's video! #fyp https://vm.tiktok.com/ZN8SyMfnP/", "https://vm.tiktok.com/ZN8SyMfnP/"),
        // Languages that put no space behind a link.
        ("这个视频很好看\(link)，复制后打开", link),
        ("この動画見て\(link)。", link),
        // The server takes the full stop off.
        ("Watch \(link).", "\(link)."),
        ("See you at eight, the key is under the mat.", nil),
        ("youtu.be/dQw4w9WgXcQ", nil),
        ("It starts with https:// and ends there", nil),
        ("", nil),
    ] as [(String, String?)])
    func first(text: String, address: String?) {
        #expect(SharedLink.first(in: text) == address)
    }

    @Test("It is found behind a very long title")
    func longTitle() {
        #expect(SharedLink.first(in: String(repeating: "Title ", count: 5000) + link) == link)
    }

    @Test("It is never longer than the server takes, and keeps its start")
    func longLink() throws {
        let text = "\(otherLink)&note=\(String(repeating: "a", count: 1200))"
        let cut = try #require(SharedLink.first(in: text))
        #expect(cut.utf16.count == 1000)
        #expect(cut.hasPrefix("\(otherLink)&note=a"))
    }

    private func item(_ providers: NSItemProvider...) -> NSExtensionItem {
        let item = NSExtensionItem()
        item.attachments = providers
        return item
    }

    private func provider(_ url: String) throws -> NSItemProvider {
        NSItemProvider(object: try #require(URL(string: url)) as NSURL)
    }

    @Test("An app hands over a link")
    func url() async throws {
        #expect(await SharedLink.read([item(try provider(link))]) == link)
    }

    /// The second way is the one of apps from before iOS 11. There the text
    /// cannot be read like the first.
    @Test("An app hands over a text only", arguments: [false, true])
    func textOnly(oldWay: Bool) async {
        func provider(_ text: String) -> NSItemProvider {
            oldWay
                ? NSItemProvider(item: text as NSString, typeIdentifier: "public.plain-text")
                : NSItemProvider(object: text as NSString)
        }
        #expect(await SharedLink.read([item(provider("A title\n\(link)"))]) == link)
        #expect(await SharedLink.read([item(provider("A title"))]) == nil)
    }

    @Test("A link that is handed over as one comes before those in a text")
    func both() async throws {
        let text = NSItemProvider(object: "More on \(otherLink)" as NSString)
        #expect(await SharedLink.read([item(text, try provider(link))]) == link)
        #expect(await SharedLink.read([item(text), item(try provider(link))]) == link)
    }

    @Test("The address of a file is no link")
    func file() async throws {
        let file = try provider("file:///private/var/mobile/notes.txt")
        #expect(await SharedLink.read([item(file)]) == nil)
        #expect(await SharedLink.read([item(file, NSItemProvider(object: link as NSString))]) == link)
    }

    @Test("An app puts its text next to the attachments, or hands over nothing")
    func noAttachment() async {
        let item = NSExtensionItem()
        #expect(await SharedLink.read([item]) == nil)
        item.attributedContentText = NSAttributedString(string: "A title \(link)")
        #expect(await SharedLink.read([item]) == link)
        #expect(await SharedLink.read([]) == nil)
    }
}

@Suite("Share request")
struct ShareRequestTests {
    @Test("Goes to the server the ticket is from", arguments: [
        ("https://cuevote.com", "https://cuevote.com/api/share"),
        ("http://localhost:5173", "http://localhost:5173/api/share"),
        ("http://localhost:5173/", "http://localhost:5173/api/share"),
    ])
    func request(server: String, address: String) throws {
        let ticket = try ticket(server: try #require(URL(string: server)))
        let request = ShareRequest.make(link, with: ticket)
        #expect(request.url?.absoluteString == address)
        #expect(request.httpMethod == "POST")
        #expect(request.value(forHTTPHeaderField: "Content-Type") == "application/json")
        let body = try JSONDecoder().decode([String: String].self, from: try #require(request.httpBody))
        #expect(body == ["ticket": token, "text": link])
    }

    @Test("Gives up after 25 seconds, and at once without a network")
    func session() {
        let configuration = ShareRequest.session().configuration
        #expect(configuration.timeoutIntervalForResource == 25)
        #expect(!configuration.waitsForConnectivity)
        #expect(configuration.httpCookieStorage == nil)
    }

    @Test("Follows no redirect, so the ticket goes to no other address")
    func redirect() async throws {
        let session = ShareRequest.session()
        let delegate = try #require(session.delegate as? any URLSessionTaskDelegate)
        let elsewhere = URLRequest(url: try #require(URL(string: "https://example.com")))
        let response = try #require(HTTPURLResponse(url: AppConfig.productionURL, statusCode: 307, httpVersion: nil, headerFields: nil))
        let next: URLRequest? = await withCheckedContinuation { continuation in
            let task = session.dataTask(with: elsewhere)
            let answer: Void? = delegate.urlSession?(session, task: task, willPerformHTTPRedirection: response, newRequest: elsewhere) {
                continuation.resume(returning: $0)
            }
            if answer == nil { continuation.resume(returning: elsewhere) }
        }
        #expect(next == nil)
    }

    @Test("Every answer of the server is understood, and nothing else counts as one", arguments: [
        (#"{"ok":true,"code":"queued","title":"A","channel":"B"}"#, .queued(title: "A", channel: "B")),
        (#"{"ok":true,"code":"waiting","title":"A","channel":"B"}"#, .waiting(title: "A", channel: "B")),
        (#"{"ok":false,"code":"refused","reason":"VIDEO_TOO_LONG","minutes":10}"#, .refused(reason: "VIDEO_TOO_LONG", minutes: 10)),
        (#"{"ok":false,"code":"refused","reason":"VIDEO_TOO_LONG","minutes":"ten"}"#, .refused(reason: "VIDEO_TOO_LONG", minutes: nil)),
        (#"{"ok":false,"code":"refused"}"#, .refused(reason: nil, minutes: nil)),
        (#"{"ok":false,"code":"tooSoon","retryAfter":3}"#, .tooSoon),
        (#"{"ok":false,"code":"noLink"}"#, .noLink),
        (#"{"ok":false,"code":"void"}"#, .void),
        (#"{"ok":false,"code":"offline"}"#, .offline),
        (#"{"ok":false,"code":"somethingNew"}"#, .offline),
        ("[]", .offline),
        ("<h1>502 Bad Gateway</h1>", .offline),
        ("", .offline),
    ] as [(String, ShareAnswer)])
    func answers(body: String, answer: ShareAnswer) {
        #expect(ShareAnswer(body: Data(body.utf8)) == answer)
    }
}

@Suite("The panel's sentence")
struct ShareWordingTests {
    private let page = ShareTexts(page: [
        "sending": "An {channel} …", "queued": "„{title}“ ist in {channel}.", "waiting": "{channel} prüft „{title}“.",
        "refused": "{channel} nimmt das nicht.", "tooSoon": "Zu schnell.", "noLink": "Kein Link.",
        "offline": "Keine Antwort.", "noChannel": "Öffne CueVote.",
        "VIDEO_TOO_LONG": "Länger als {minutes} Minuten.", "BLOCKED": "Gesperrt.",
    ])

    private func wording(_ texts: ShareTexts? = nil) -> ShareWording {
        ShareWording(texts: texts ?? page, channel: "Late Night")
    }

    /// Without the marks around a name, which nobody sees (see `direction`).
    private func visible(_ state: SharePanelState) -> SharePanelState {
        SharePanelState(kind: state.kind, sentence: state.sentence.filter { !"\u{2068}\u{2069}".contains($0) })
    }

    @Test("The page's sentence, and what kind of news it is", arguments: [
        (.queued(title: "A", channel: "B"), .done, "„A“ ist in B."),
        (.queued(title: "A", channel: nil), .done, "„A“ ist in Late Night."),
        (.waiting(title: "A", channel: "B"), .done, "B prüft „A“."),
        (.refused(reason: nil, minutes: nil), .failed, "Late Night nimmt das nicht."),
        (.tooSoon, .failed, "Zu schnell."),
        (.noLink, .failed, "Kein Link."),
        (.offline, .failed, "Keine Antwort."),
        (.void, .kept, "Öffne CueVote."),
    ] as [(ShareAnswer, SharePanelState.Kind, String)])
    func fromThePage(answer: ShareAnswer, kind: SharePanelState.Kind, sentence: String) {
        #expect(visible(wording().state(for: answer)) == SharePanelState(kind: kind, sentence: sentence))
        #expect(visible(wording().sending) == SharePanelState(kind: .sending, sentence: "An Late Night …"))
    }

    @Test("The channel stands below the first sentence, unless it is in it")
    func channelBelow() {
        #expect(wording().sending.detail == nil)
        let texts = ShareTexts(page: ["sending": "Unterwegs …"])
        #expect(wording(texts).sending == SharePanelState(kind: .sending, sentence: "Unterwegs …", detail: "Late Night"))
        #expect(ShareWording(texts: texts, channel: nil).sending.detail == nil)
    }

    @Test("A refusal names its reason when the page has a sentence for it", arguments: [
        ("VIDEO_TOO_LONG", 10, "Länger als 10 Minuten."),
        ("VIDEO_TOO_LONG", nil, "Late Night nimmt das nicht."),
        ("BLOCKED", nil, "Gesperrt."),
        ("SOMETHING_NEW", nil, "Late Night nimmt das nicht."),
        ("queued", nil, "Late Night nimmt das nicht."),
    ] as [(String, Int?, String)])
    func reasons(reason: String, minutes: Int?, sentence: String) {
        #expect(visible(wording().state(for: .refused(reason: reason, minutes: minutes))) == SharePanelState(kind: .failed, sentence: sentence))
    }

    @Test("A very long title is cut, and goes on one line")
    func longTitle() {
        let title = "First line\n\n" + String(repeating: "word ", count: 500)
        let sentence = visible(wording().state(for: .queued(title: title, channel: nil))).sentence
        #expect(sentence.hasPrefix("„First line word word "))
        #expect(sentence.hasSuffix("…“ ist in Late Night."))
        #expect(sentence.count < 110)
        #expect(!sentence.contains("\n"))
    }

    @Test("A title that looks like a placeholder stays what it is")
    func placeholderInTitle() {
        let state = wording().state(for: .queued(title: "{channel} {minutes}", channel: nil))
        #expect(visible(state).sentence == "„{channel} {minutes}“ ist in Late Night.")
    }

    /// Its first letter says in which direction a sentence is read.
    @Test("An English title does not turn a Hebrew sentence around")
    func direction() {
        let hebrew = ShareTexts(page: ["queued": "“{title}” נמצא עכשיו בערוץ {channel}."])
        let state = wording(hebrew).state(for: .queued(title: "A", channel: "B"))
        #expect(state.sentence == "“\u{2068}A\u{2069}” נמצא עכשיו בערוץ \u{2068}B\u{2069}.")
    }

    @Test("The app has a sentence of its own for everything the page does not say, in three languages", arguments: ["en", "de", "nl"])
    func own(language: String) throws {
        let product = try Product.shareExtension.bundle
        // English is the key of every string, so a bundle without them gives it.
        let folder = product.path(forResource: language, ofType: "lproj")
        let bundle = language == "en" ? Bundle(for: TestStore.self) : try #require(folder.flatMap(Bundle.init(path:)))
        let wording = ShareWording(texts: ShareTexts(), channel: "Late Night", bundle: bundle)
        let answers: [ShareAnswer] = [
            .queued(title: nil, channel: nil), .waiting(title: nil, channel: nil), .refused(reason: "BLOCKED", minutes: nil),
            .tooSoon, .noLink, .offline, .void,
        ]
        let states = [wording.sending] + answers.map(wording.state(for:))
        #expect(Set(states.map(\.sentence)).count == ShareSentence.allCases.count)
        for state in states { #expect(!state.sentence.contains("{"), "\(state.sentence)") }
        let first = ["en": "Adding the video…", "de": "Video wird hinzugefügt…", "nl": "Video wordt toegevoegd…"]
        #expect(states.first?.sentence == first[language])
    }

    @Test("A sentence of the page that needs a title nobody knows makes way for the app's own")
    func titleMissing() {
        let wording = ShareWording(texts: page, channel: "Late Night", bundle: Bundle(for: TestStore.self))
        for title in [nil, " "] {
            #expect(visible(wording.state(for: .queued(title: title, channel: nil))).sentence == "The video is now in the channel Late Night.")
        }
    }

    @Test("In no channel, a sentence that names one makes way as well")
    func channelMissing() {
        let wording = ShareWording(texts: page, channel: nil, bundle: Bundle(for: TestStore.self))
        #expect(wording.sending.sentence == "Adding the video…")
        #expect(wording.state(for: .void).sentence == "Öffne CueVote.")
    }
}

@Suite("One share on its way")
@MainActor
struct ShareDeliveryTests {
    /// Answers as told and keeps the requests.
    private final class Server {
        private(set) var requests: [URLRequest] = []
        var answer: Result<String, URLError>
        /// What happens while a request is on its way.
        var meanwhile: (() -> Void)?

        init(_ answer: Result<String, URLError>) {
            self.answer = answer
        }

        func send(_ request: URLRequest) async throws -> Data {
            requests.append(request)
            meanwhile?()
            return Data(try answer.get().utf8)
        }
    }

    private let test = TestStore()
    private var shares: ShareStore { test.shares }

    private func deliver(_ shared: String? = link, to server: Server) async -> ShareAnswer {
        await ShareDelivery(store: shares, send: server.send).deliver(shared)
    }

    @Test("The video arrives, and nothing is left behind")
    func queued() async throws {
        shares.remember(try ticket(), texts: ShareTexts())
        let server = Server(.success(#"{"ok":true,"code":"queued","title":"A","channel":"B"}"#))
        #expect(await deliver(to: server) == .queued(title: "A", channel: "B"))
        #expect(server.requests.count == 1)
        #expect(!shares.hasLink)
        #expect(shares.ticket() != nil)
    }

    /// Nobody knows then whether the server has the video. Sent again, or kept
    /// for the page, it could end up in the channel twice.
    @Test("Without an answer nothing is sent again, now or later", arguments: [.timedOut, .networkConnectionLost, .notConnectedToInternet] as [URLError.Code])
    func noAnswer(code: URLError.Code) async throws {
        shares.remember(try ticket(), texts: ShareTexts())
        let server = Server(.failure(URLError(code)))
        #expect(await deliver(to: server) == .offline)
        #expect(server.requests.count == 1)
        #expect(!shares.hasLink)
        #expect(shares.ticket() != nil)
    }

    @Test("Nor does a video wait that the channel has refused", arguments: ["refused", "noLink", "tooSoon", "offline"])
    func refused(code: String) async throws {
        shares.remember(try ticket(), texts: ShareTexts())
        let server = Server(.success(#"{"ok":false,"code":"\#(code)"}"#))
        _ = await deliver(to: server)
        #expect(server.requests.count == 1)
        #expect(!shares.hasLink)
    }

    @Test("In no channel the link waits for the app, and no request is made")
    func noChannel() async {
        let server = Server(.failure(URLError(.badURL)))
        #expect(await deliver(to: server) == .void)
        #expect(server.requests.isEmpty)
        #expect(shares.takeLink() == link)
    }

    /// Somebody shared a message by mistake.
    @Test("Without a link nothing is sent and nothing waits, in a channel or in none", arguments: [true, false])
    func noLink(inChannel: Bool) async throws {
        if inChannel { shares.remember(try ticket(), texts: ShareTexts()) }
        let server = Server(.failure(URLError(.badURL)))
        #expect(await deliver(nil, to: server) == .noLink)
        #expect(server.requests.isEmpty)
        #expect(!shares.hasLink)
    }

    @Test("A ticket that ends between two shares counts for the first only")
    func endsInBetween() async throws {
        shares.remember(try ticket(), texts: ShareTexts())
        let server = Server(.success(#"{"ok":true,"code":"queued","title":"A","channel":"B"}"#))
        #expect(await deliver(link, to: server) == .queued(title: "A", channel: "B"))
        shares.remember(try ticket(endsIn: -1), texts: ShareTexts())
        #expect(await deliver(otherLink, to: server) == .void)
        #expect(server.requests.count == 1)
        #expect(shares.takeLink() == otherLink)
    }

    @Test("A ticket the server refuses is forgotten, and the link waits for the app")
    func void() async throws {
        shares.remember(try ticket(), texts: ShareTexts())
        let server = Server(.success(#"{"ok":false,"code":"void"}"#))
        #expect(await deliver(to: server) == .void)
        #expect(shares.ticket() == nil)
        #expect(shares.takeLink() == link)
    }

    @Test("A ticket that comes while the old one is refused stays")
    func newTicketInBetween() async throws {
        shares.remember(try ticket(), texts: ShareTexts())
        let next = try ticket(token: String(repeating: "b", count: 43))
        let server = Server(.success(#"{"ok":false,"code":"void"}"#))
        server.meanwhile = { [shares] in shares.remember(next, texts: ShareTexts()) }
        #expect(await deliver(to: server) == .void)
        #expect(shares.ticket() == next)
    }
}

@Suite("Share extension")
struct ShareExtensionTests {
    private func info(_ product: Product) throws -> [String: Any] {
        try #require(try product.bundle.infoDictionary)
    }

    @Test("Is offered for one link or a text, and for nothing else")
    func activation() throws {
        let declaration = try #require(try info(.shareExtension)["NSExtension"] as? [String: Any])
        #expect(declaration["NSExtensionPointIdentifier"] as? String == "com.apple.share-services")
        let attributes = try #require(declaration["NSExtensionAttributes"] as? [String: Any])
        let rule = try #require(attributes["NSExtensionActivationRule"] as? [String: Int])
        #expect(rule == [
            "NSExtensionActivationDictionaryVersion": 1,
            "NSExtensionActivationSupportsWebURLWithMaxCount": 1,
            "NSExtensionActivationSupportsText": 1,
        ])
    }

    /// The App Store takes them only like this.
    @Test("Has the version of the app, and a name below it")
    func version() throws {
        let app = try info(.app)
        let share = try info(.shareExtension)
        for key in ["CFBundleShortVersionString", "CFBundleVersion"] {
            #expect(share[key] as? String == app[key] as? String)
        }
        #expect(share["CFBundleIdentifier"] as? String == (app["CFBundleIdentifier"] as? String).map { $0 + ".share" })
    }
}

@Suite("The page and the share extension")
@MainActor
struct SharedLinkPageTests {
    private let test = TestStore()
    private let store: WebViewStore
    private var shares: ShareStore { test.shares }

    init() {
        store = WebViewStore(shares: test.shares)
    }

    /// A page of CueVote's that listens as the web app does (receiveShares in
    /// nativeBridge.js). It counts how often the app calls, and keeps the links.
    private func open() async throws {
        let html = """
        <!doctype html><html><body><div id="root"><main></main></div><script>
        let calls = 0; const links = [];
        window.cuevoteShareWaits = () => {
            calls += 1;
            window.webkit.messageHandlers.cuevote.postMessage({ type: 'takeShare' }).then(({ text }) => { if (text) links.push(text); });
        };
        </script></body></html>
        """
        store.webView.loadHTMLString(html, baseURL: AppConfig.productionURL)
        while store.isLoading { try await Task.sleep(for: .milliseconds(20)) }
    }

    private var calls: Int? {
        get async throws { try await store.webView.evaluateJavaScript("calls") as? Int }
    }

    private var links: [String]? {
        get async throws { try await store.webView.evaluateJavaScript("links") as? [String] }
    }

    /// What the page gets for a message to the app.
    private func ask(_ message: [String: Any]) async throws -> [String: String]? {
        let script = "return await window.webkit.messageHandlers.cuevote.postMessage(message);"
        return try await store.webView.callAsyncJavaScript(script, arguments: ["message": message], in: nil, contentWorld: .page) as? [String: String]
    }

    @Test("The page gets a link once it has loaded, and only once", .timeLimit(.minutes(2)))
    func afterLoading() async throws {
        shares.keep(link)
        try await open()
        while try await links != [link] { try await Task.sleep(for: .milliseconds(20)) }
        #expect(try await ask(["type": "takeShare"]) == [:])
        store.appBecameActive()
        #expect(try await calls == 1)
    }

    @Test("An open page gets a link when the app comes to the front", .timeLimit(.minutes(2)))
    func inFront() async throws {
        try await open()
        store.appBecameActive()
        #expect(try await calls == 0)
        shares.keep(link)
        store.appBecameActive()
        while try await links != [link] { try await Task.sleep(for: .milliseconds(20)) }
    }

    @Test("The page leaves its ticket, and takes it back without a tap", .timeLimit(.minutes(2)))
    func shareChannel() async throws {
        try await open()
        #expect(try await ask(channelMessage()) == [:])
        #expect(shares.ticket()?.channel == "Late Night")
        #expect(shares.ticket()?.server == AppConfig.baseURL)
        #expect(shares.texts[.queued] == "“{title}” is in.")
        #expect(try await ask(["type": "shareChannel"]) == [:])
        #expect(shares.ticket() == nil)
    }

    @Test("Somebody who may not use CueVote has no channel in other apps either")
    func tooYoung() throws {
        shares.remember(try ticket(), texts: ShareTexts())
        store.closeChannel()
        #expect(shares.ticket() == nil)
    }
}
