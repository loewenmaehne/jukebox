import Foundation

/// What the panel of the share extension shows: one sentence, and what kind of
/// news it is. SharePanel draws it.
struct SharePanelState: Equatable, Sendable {
    enum Kind: Sendable {
        case sending
        /// The video is in the queue, or with the host. The panel closes by itself.
        case done
        /// The video did not get into the channel. Stays until the person closes it.
        case failed
        /// The video waits for the app. Stays as well.
        case kept

        var stays: Bool { self == .failed || self == .kept }
    }

    let kind: Kind
    let sentence: String
    /// A second line: the channel the video is on its way to.
    var detail: String?
}

/// Puts what happened into words: the page's sentence when there is one, else
/// the app's own.
struct ShareWording {
    let texts: ShareTexts
    /// The name of the channel, from the ticket.
    let channel: String?
    /// Where the app's own sentences are: in the extension.
    var bundle = Bundle.main

    /// Names the channel in a line of its own, unless the sentence does.
    var sending: SharePanelState {
        var state = state(.sending, .sending)
        if let name = channel.map(Self.short), !state.sentence.contains(Self.marked(name)) { state.detail = name }
        return state
    }

    func state(for answer: ShareAnswer) -> SharePanelState {
        switch answer {
        case .queued(let title, let channel): state(.done, .queued, title: title, channel: channel)
        case .waiting(let title, let channel): state(.done, .waiting, title: title, channel: channel)
        case .refused(let reason, let minutes): state(.failed, .refused, reason: reason, minutes: minutes)
        case .tooSoon: state(.failed, .tooSoon)
        case .noLink: state(.failed, .noLink)
        case .offline: state(.failed, .offline)
        case .void: state(.kept, .noChannel)
        }
    }

    private func state(
        _ kind: SharePanelState.Kind, _ sentence: ShareSentence,
        reason: String? = nil, title: String? = nil, channel: String? = nil, minutes: Int? = nil
    ) -> SharePanelState {
        let title = title.map(Self.short)
        let values = [
            "title": title?.isEmpty == false ? title : nil,
            "channel": (channel ?? self.channel).map(Self.short),
            "minutes": minutes.map { String($0) },
        ].compactMapValues { $0 }
        let sentences = [reason.flatMap { texts[reason: $0] }, texts[sentence], own(sentence)].compactMap { $0 }
        let filled = sentences.lazy.compactMap { Self.fill($0, with: values) }.first
        return SharePanelState(kind: kind, sentence: filled ?? own(sentence))
    }

    /// A name or a title on one line, and short enough for a sentence: what a
    /// source of videos calls the title can be a whole description.
    private static func short(_ name: String) -> String {
        let name = name.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        return name.count > 80 ? name.prefix(79).trimmingCharacters(in: .whitespaces) + "…" : name
    }

    /// Two marks that nobody sees keep the direction of writing of a name to
    /// the name: an English title would turn a Hebrew sentence around.
    private static func marked(_ name: String) -> String {
        "\u{2068}\(name)\u{2069}"
    }

    /// Puts the values in place of {title}, {channel} and {minutes}. Nothing
    /// when one is not known: the next sentence may do without it. Goes over
    /// the sentence once, so a title with such a word in it stays as it is.
    private static func fill(_ sentence: String, with values: [String: String]) -> String? {
        var filled = ""
        var rest = sentence[...]
        while let placeholder = rest.firstMatch(of: /\{(\w+)\}/) {
            guard let value = values[String(placeholder.1)] else { return nil }
            filled += rest[..<placeholder.range.lowerBound] + marked(value)
            rest = rest[placeholder.range.upperBound...]
        }
        return filled + rest
    }

    /// The app's own sentences, for a phone on which no page has given any yet.
    /// They are the page's words (share.* in its translations), except that
    /// they do without the title, which an answer may lack.
    private func own(_ sentence: ShareSentence) -> String {
        switch sentence {
        case .sending: String(localized: "Adding the video…", bundle: bundle)
        case .queued: String(localized: "The video is now in the channel {channel}.", bundle: bundle)
        case .waiting: String(localized: "The video is waiting for the host in the channel {channel}.", bundle: bundle)
        case .refused: String(localized: "The channel {channel} does not take this video.", bundle: bundle)
        case .tooSoon: String(localized: "That was too fast. Please wait a moment.", bundle: bundle)
        case .noLink: String(localized: "This is not a link to a video on YouTube or TikTok.", bundle: bundle)
        case .offline: String(localized: "CueVote cannot be reached right now. Please share the video again in a moment.", bundle: bundle)
        case .noChannel: String(localized: "You are not in a channel right now. Open CueVote and choose one. The video is waiting there.", bundle: bundle)
        }
    }
}
