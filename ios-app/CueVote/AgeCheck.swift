import DeclaredAgeRange
import UIKit

/// What the system says about a person's age, held against the minimum age.
enum AgeAnswer: Equatable, Sendable {
    case oldEnough, tooYoung, unknown

    /// `upper` is the last age in the range or the next age gate; Apple's
    /// documents say both. A law can set steps of its own, so a range may lie
    /// across the minimum age (13 to 17) and tell nothing.
    init(lower: Int?, upper: Int?, minimum: Int) {
        if let lower, lower >= minimum {
            self = .oldEnough
        } else if let upper, upper <= minimum {
            self = .tooYoung
        } else {
            self = .unknown
        }
    }
}

/// Where the age comes from: the system, or a stand-in under test.
@MainActor
protocol AgeSource {
    /// Whether a law makes the app ask this person.
    func mustAsk() async -> Bool
    func ask(minimum: Int, over screen: UIViewController) async -> AgeAnswer
}

/// Apple's Declared Age Range. The system knows where a law asks for the age
/// (Texas, California, Brazil), so the app keeps no list of places. It also
/// remembers what a person answered and does not ask them at every start.
struct SystemAgeSource: AgeSource {
    func mustAsk() async -> Bool { await Self.isRequired() }

    /// Away from the main actor, because the service is not `Sendable`.
    @concurrent private nonisolated static func isRequired() async -> Bool {
        guard #available(iOS 26.2, *) else { return false }
        if #available(iOS 26.4, *),
           let required = try? await AgeRangeService.shared.requiredRegulatoryFeatures,
           required.contains(.declaredAgeRangeRequired) { return true }
        return (try? await AgeRangeService.shared.isEligibleForAgeFeatures) ?? false
    }

    func ask(minimum: Int, over screen: UIViewController) async -> AgeAnswer {
        guard #available(iOS 26.0, *),
              case let .sharing(range)? = try? await AgeRangeService.shared.requestAgeRange(ageGates: minimum, in: screen)
        else { return .unknown }
        return AgeAnswer(lower: range.lowerBound, upper: range.upperBound, minimum: minimum)
    }
}

/// Keeps people under 16 out where the system can tell. The Terms let people
/// in from 16 on, and without a clear answer their word counts, as on the
/// website.
///
/// The age range never leaves the device: neither the page nor the server
/// gets it. The app keeps the outcome alone. Thanks to it, only the first start
/// waits for the system, and a young person stays out without a connection.
@MainActor
final class AgeCheck: ObservableObject {
    static let minimumAge = 16

    enum Status { case checking, allowed, tooYoung }
    private enum Outcome: String { case notRequired, passed, tooYoung }
    private static let key = "ageCheck"

    @Published private(set) var status = Status.checking
    private let source: any AgeSource
    private let defaults: UserDefaults
    private let limit: Duration
    private var isRunning = false

    init(source: any AgeSource, defaults: UserDefaults, limit: Duration = .seconds(3)) {
        self.source = source
        self.defaults = defaults
        self.limit = limit
    }

    /// Settles whether the person may come in. `screen` is what the system's
    /// question goes over; only a place with such a law needs it.
    func run(over screen: @MainActor () async -> UIViewController?) async {
        guard !isRunning else { return }
        isRunning = true
        defer { isRunning = false }

        switch kept {
        case .passed:
            status = .allowed
            return
        case .notRequired:
            // They come in at once. A law that has come to apply to them
            // since counts from the next start on.
            status = .allowed
            if await mustAsk() { kept = nil }
            return
        case .tooYoung:
            status = .tooYoung
        case nil:
            guard await mustAsk() else {
                kept = .notRequired
                status = .allowed
                return
            }
        }

        switch await ask(over: screen) {
        case .oldEnough:
            kept = .passed
            status = .allowed
        case .tooYoung:
            kept = .tooYoung
            status = .tooYoung
        case .unknown:
            if kept == nil { status = .allowed }
        }
    }

    private var kept: Outcome? {
        get { defaults.string(forKey: Self.key).flatMap(Outcome.init) }
        set { defaults.set(newValue?.rawValue, forKey: Self.key) }
    }

    private func ask(over screen: @MainActor () async -> UIViewController?) async -> AgeAnswer {
        guard let screen = await screen() else { return .unknown }
        return await source.ask(minimum: Self.minimumAge, over: screen)
    }

    /// The system's word, or no after `limit`: a service that hangs must not
    /// keep people out. A task group would wait for it all the same.
    private func mustAsk() async -> Bool {
        let source = source
        let limit = limit
        return await withCheckedContinuation { continuation in
            let first = FirstAnswer(continuation)
            Task { first.give(await source.mustAsk()) }
            Task {
                try? await Task.sleep(for: limit)
                first.give(false)
            }
        }
    }
}

/// Passes the first of several answers on.
@MainActor
private final class FirstAnswer {
    private var continuation: CheckedContinuation<Bool, Never>?

    init(_ continuation: CheckedContinuation<Bool, Never>) {
        self.continuation = continuation
    }

    func give(_ answer: Bool) {
        continuation?.resume(returning: answer)
        continuation = nil
    }
}

extension AgeCheck {
    /// The check of the running app.
    static func forApp() -> AgeCheck {
        #if DEBUG
        if let raw = ProcessInfo.processInfo.environment["CUEVOTE_DEBUG_AGE"] {
            let suite = "debugAge"
            let defaults = UserDefaults(suiteName: suite) ?? .standard
            defaults.removePersistentDomain(forName: suite)
            return AgeCheck(source: DebugAgeSource(answer: raw), defaults: defaults)
        }
        #endif
        return AgeCheck(source: SystemAgeSource(), defaults: .standard)
    }
}

#if DEBUG
/// For trying it out and for the UI tests, as no law asks on a simulator:
/// CUEVOTE_DEBUG_AGE=under16, over16 or unknown gives that answer, `system`
/// asks the system's own question.
private struct DebugAgeSource: AgeSource {
    let answer: String

    func mustAsk() async -> Bool { true }

    func ask(minimum: Int, over screen: UIViewController) async -> AgeAnswer {
        switch answer {
        case "under16": .tooYoung
        case "over16": .oldEnough
        case "system": await SystemAgeSource().ask(minimum: minimum, over: screen)
        default: .unknown
        }
    }
}
#endif
