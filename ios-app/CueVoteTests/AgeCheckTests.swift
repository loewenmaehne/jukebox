import Foundation
import Testing
import UIKit
@testable import CueVote

@Suite("Age check")
@MainActor
struct AgeCheckTests {
    /// Answers as told and counts the questions.
    private final class Source: AgeSource {
        var required: Bool
        var answer: AgeAnswer
        var delay: Duration?
        weak var check: AgeCheck?
        private(set) var asked = 0
        /// Whether the person was still waiting when the system was asked.
        private(set) var waited: Bool?

        init(required: Bool = true, _ answer: AgeAnswer, delay: Duration? = nil) {
            self.required = required
            self.answer = answer
            self.delay = delay
        }

        func mustAsk() async -> Bool {
            waited = check?.status == .checking
            if let delay { try? await Task.sleep(for: delay) }
            return required
        }

        func ask(minimum: Int, over screen: UIViewController) async -> AgeAnswer {
            #expect(minimum == 16)
            asked += 1
            return answer
        }
    }

    private let defaults: UserDefaults
    private let screen = UIViewController()

    init() throws {
        defaults = try #require(UserDefaults(suiteName: "AgeCheckTests.\(UUID().uuidString)"))
    }

    /// A start of the app: a new check over what the last one kept.
    private func start(_ source: Source, limit: Duration = .seconds(3)) async -> AgeCheck.Status {
        let age = AgeCheck(source: source, defaults: defaults, limit: limit)
        source.check = age
        #expect(age.status == .checking)
        await age.run { screen }
        return age.status
    }

    /// Apple gives the upper end as the last age in the range or as the next
    /// age gate: both count.
    @Test("A range from 16 on is old enough, one that ends at 16 or below is too young", arguments: [
        (16, nil, .oldEnough), (16, 17, .oldEnough), (16, 18, .oldEnough), (18, nil, .oldEnough),
        (nil, 12, .tooYoung), (13, 15, .tooYoung), (nil, 16, .tooYoung), (13, 16, .tooYoung),
    ] as [(Int?, Int?, AgeAnswer)])
    func range(lower: Int?, upper: Int?, answer: AgeAnswer) {
        #expect(AgeAnswer(lower: lower, upper: upper, minimum: 16) == answer)
    }

    @Test("A range across 16, or without an end, tells nothing", arguments: [
        (13, 18), (nil, 18), (13, nil), (nil, nil),
    ] as [(Int?, Int?)])
    func openRange(lower: Int?, upper: Int?) {
        #expect(AgeAnswer(lower: lower, upper: upper, minimum: 16) == .unknown)
    }

    @Test("Where no law asks, nobody is asked, and only the first start waits for the system")
    func notRequired() async {
        let source = Source(required: false, .tooYoung)
        #expect(await start(source) == .allowed)
        #expect(source.waited == true)
        #expect(await start(source) == .allowed)
        #expect(source.waited == false)
        #expect(source.asked == 0)
    }

    @Test("A law that comes to apply later counts from the next start on")
    func newLaw() async {
        let source = Source(required: false, .tooYoung)
        #expect(await start(source) == .allowed)
        source.required = true
        #expect(await start(source) == .allowed)
        #expect(source.asked == 0)
        #expect(await start(source) == .tooYoung)
    }

    @Test("Who is old enough comes in and is not asked again")
    func oldEnough() async {
        let source = Source(.oldEnough)
        #expect(await start(source) == .allowed)
        #expect(await start(source) == .allowed)
        #expect(source.asked == 1)
    }

    @Test("Without a clear answer the person's own word counts, and the next start asks again")
    func unknown() async {
        let source = Source(.unknown)
        #expect(await start(source) == .allowed)
        #expect(await start(source) == .allowed)
        #expect(source.asked == 2)
        source.answer = .tooYoung
        #expect(await start(source) == .tooYoung)
    }

    @Test("A young person stays out, without a connection and in any country, until they turn 16")
    func tooYoung() async {
        let source = Source(.tooYoung)
        #expect(await start(source) == .tooYoung)

        source.required = false
        source.answer = .unknown
        #expect(await start(source) == .tooYoung)

        source.answer = .oldEnough
        #expect(await start(source) == .allowed)
        #expect(await start(source) == .allowed)
        #expect(source.asked == 3)
    }

    @Test("The same check lets them in on the day they turn 16")
    func birthday() async {
        let source = Source(.tooYoung)
        let age = AgeCheck(source: source, defaults: defaults)
        await age.run { screen }
        #expect(age.status == .tooYoung)
        source.answer = .oldEnough
        await age.run { screen }
        #expect(age.status == .allowed)
    }

    @Test("Without a screen for the question, the next start asks")
    func noScreen() async {
        let source = Source(.tooYoung)
        let age = AgeCheck(source: source, defaults: defaults)
        await age.run { nil }
        #expect(age.status == .allowed)
        #expect(source.asked == 0)
        #expect(await start(source) == .tooYoung)
    }

    @Test("A system that does not answer keeps nobody waiting")
    func slowSystem() async {
        let source = Source(.tooYoung, delay: .seconds(60))
        #expect(await start(source, limit: .milliseconds(50)) == .allowed)
        #expect(source.asked == 0)
    }

    /// The network coming back is what loads a page that did not come.
    @Test("Before the start, neither a link nor the network loads the page")
    func nothingLoads() throws {
        let store = WebViewStore()
        store.open(try #require(URL(string: "https://cuevote.com/late-night")))
        store.networkChanged(connected: false)
        #expect(store.problem == nil)
        store.networkChanged(connected: true)
        #expect(store.webView.url == nil)
        #expect(!store.webView.isLoading)
    }
}
