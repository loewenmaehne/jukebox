import Foundation
import Testing
@testable import CueVote

/// What ends up on the phone: the app, and the share extension inside it. Each
/// has strings and a privacy manifest of its own.
enum Product: CaseIterable, Sendable {
    case app, shareExtension

    var bundle: Bundle {
        get throws {
            let app = Bundle(for: WebViewStore.self)
            switch self {
            case .app: return app
            case .shareExtension: return try #require(app.builtInPlugInsURL.flatMap { Bundle(url: $0.appending(path: "CueVoteShare.appex")) })
            }
        }
    }
}
