import Foundation
import UniformTypeIdentifiers

/// The link in what another app shares. People share whole messages by
/// mistake, so nothing but the link goes to the server or waits for the page.
/// Which links count is the server's business: a new source of videos then
/// needs no new version of the app.
enum SharedLink {
    /// The longest text the server takes.
    static let maximum = 1000

    /// The link that the other app handed over as one, else the first in its text.
    static func read(_ items: [NSExtensionItem]) async -> String? {
        let providers = items.flatMap { $0.attachments ?? [] }
        for provider in providers {
            if let link = await url(in: provider).flatMap({ first(in: $0.absoluteString) }) { return link }
        }
        for provider in providers {
            if let link = await text(in: provider).flatMap(first(in:)) { return link }
        }
        return items.lazy.compactMap { $0.attributedContentText.flatMap { first(in: $0.string) } }.first
    }

    /// The first web address in a text. It ends where no address goes on, as
    /// not every language puts a space behind one. The full stop of a sentence
    /// comes along; the server takes it off.
    static func first(in text: String) -> String? {
        guard let link = text.firstMatch(of: /https?:\/\/[a-z0-9\-._~:\/?#\[\]@!$&'()*+,;=%]+/.ignoresCase())?.output else { return nil }
        // What makes a link this long comes after the video in it.
        return String(link.prefix(maximum))
    }

    private static func url(in provider: NSItemProvider) async -> URL? {
        guard provider.canLoadObject(ofClass: URL.self) else { return nil }
        return await withCheckedContinuation { continuation in
            _ = provider.loadObject(ofClass: URL.self) { url, _ in continuation.resume(returning: url) }
        }
    }

    private static func text(in provider: NSItemProvider) async -> String? {
        guard provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) else { return nil }
        let text: String? = await withCheckedContinuation { continuation in
            _ = provider.loadObject(ofClass: String.self) { text, _ in continuation.resume(returning: text) }
        }
        if let text { return text }
        // A text that was handed over with its type, the way apps did it
        // before iOS 11, cannot be read like that; the system says "could not
        // coerce". It comes as a string here.
        return await withCheckedContinuation { continuation in
            provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) { item, _ in
                continuation.resume(returning: item as? String)
            }
        }
    }
}
