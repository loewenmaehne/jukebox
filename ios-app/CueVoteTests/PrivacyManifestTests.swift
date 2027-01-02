import Foundation
import Testing
@testable import CueVote

@Suite("Privacy manifest")
struct PrivacyManifestTests {
    private func manifest(of product: Product) throws -> [String: Any] {
        let url = try #require(try product.bundle.url(forResource: "PrivacyInfo", withExtension: "xcprivacy"))
        return try #require(try PropertyListSerialization.propertyList(from: Data(contentsOf: url), format: nil) as? [String: Any])
    }

    @Test("Declares what the server keeps and what YouTube's player collects, and no tracking")
    func dataTypes() throws {
        let manifest = try manifest(of: .app)
        #expect(manifest["NSPrivacyTracking"] as? Bool == false)
        let entries = try #require(manifest["NSPrivacyCollectedDataTypes"] as? [[String: Any]])
        var linked: [String: Bool] = [:]
        var forAds: Set<String> = []
        for entry in entries {
            let type = try #require(entry["NSPrivacyCollectedDataType"] as? String)
            linked[type] = entry["NSPrivacyCollectedDataTypeLinked"] as? Bool
            #expect(entry["NSPrivacyCollectedDataTypeTracking"] as? Bool == false)
            let purposes = try #require(entry["NSPrivacyCollectedDataTypePurposes"] as? [String])
            if purposes.contains("NSPrivacyCollectedDataTypePurposeThirdPartyAdvertising") { forAds.insert(type) }
        }
        #expect(linked["NSPrivacyCollectedDataTypeCoarseLocation"] == true)
        #expect(linked["NSPrivacyCollectedDataTypeSearchHistory"] == false)
        #expect(linked["NSPrivacyCollectedDataTypeOtherDataTypes"] == false)
        #expect(linked["NSPrivacyCollectedDataTypeEmailAddress"] == true)
        // The ads in YouTube's player; nothing CueVote stores about a person.
        #expect(forAds == Set(["ProductInteraction", "DeviceID", "AdvertisingData", "CoarseLocation"].map { "NSPrivacyCollectedDataType\($0)" }))
    }

    /// It shows no player, so nothing in it is for ads.
    @Test("The share extension collects the suggested video alone, for no ads and no tracking")
    func shareExtension() throws {
        let manifest = try manifest(of: .shareExtension)
        #expect(manifest["NSPrivacyTracking"] as? Bool == false)
        let entries = try #require(manifest["NSPrivacyCollectedDataTypes"] as? [[String: Any]])
        #expect(entries.map { $0["NSPrivacyCollectedDataType"] as? String } == ["NSPrivacyCollectedDataTypeProductInteraction"])
        #expect(entries.first?["NSPrivacyCollectedDataTypeLinked"] as? Bool == true)
        #expect(entries.first?["NSPrivacyCollectedDataTypeTracking"] as? Bool == false)
        #expect(entries.first?["NSPrivacyCollectedDataTypePurposes"] as? [String] == ["NSPrivacyCollectedDataTypePurposeAppFunctionality"])
    }

    /// Apple takes no app that uses them without a reason. 1C8F.1: shared
    /// within the App Group alone.
    @Test("Both say why they use the user defaults", arguments: Product.allCases)
    func reasons(product: Product) throws {
        let entries = try #require(try manifest(of: product)["NSPrivacyAccessedAPITypes"] as? [[String: Any]])
        #expect(entries.map { $0["NSPrivacyAccessedAPIType"] as? String } == ["NSPrivacyAccessedAPICategoryUserDefaults"])
        #expect(entries.first?["NSPrivacyAccessedAPITypeReasons"] as? [String] == ["1C8F.1"])
    }
}
