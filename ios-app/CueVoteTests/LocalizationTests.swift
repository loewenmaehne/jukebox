import Foundation
import Testing
@testable import CueVote

@Suite("App strings")
struct LocalizationTests {
    private func strings(_ table: String, _ language: String, in product: Product = .app) throws -> [String: String] {
        let path = try #require(try product.bundle.path(forResource: table, ofType: "strings", inDirectory: nil, forLocalization: language))
        return try #require(NSDictionary(contentsOfFile: path) as? [String: String])
    }

    @Test("German and Dutch have every app string", arguments: [
        (.app, "Localizable"), (.app, "InfoPlist"), (.shareExtension, "Localizable"),
    ] as [(Product, String)])
    func sameKeys(product: Product, table: String) throws {
        let german = try strings(table, "de", in: product)
        let dutch = try strings(table, "nl", in: product)
        #expect(Set(german.keys) == Set(dutch.keys))
        #expect(!dutch.isEmpty)
    }

    @Test("Every other language gets English", arguments: Product.allCases)
    func otherLanguages(product: Product) throws {
        let languages = try product.bundle.localizations
        for (phone, language) in [("en-GB", "en"), ("fr-FR", "en"), ("de-AT", "de"), ("nl-BE", "nl")] {
            #expect(Bundle.preferredLocalizations(from: languages, forPreferences: [phone]).first == language, "\(phone)")
        }
    }

    /// Without its purpose string, iOS stops the app the moment it asks:
    /// Save Image in the share sheet asks for Photos.
    @Test("Every permission the app asks for says why, in each language", arguments: [
        "NSCameraUsageDescription",
        "NSPhotoLibraryAddUsageDescription",
    ])
    func purposeStrings(key: String) throws {
        let info = try #require(Bundle(for: WebViewStore.self).infoDictionary)
        #expect((info[key] as? String)?.isEmpty == false)
        for language in ["en", "de", "nl"] {
            #expect(try strings("InfoPlist", language)[key]?.isEmpty == false, "\(language) lacks \(key)")
        }
    }
}
