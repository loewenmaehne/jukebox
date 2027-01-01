import SwiftUI

/// How the panel looks: a strip at the lower edge of the screen, dark like
/// CueVote itself whatever the phone's appearance. What it says and when it
/// closes is decided elsewhere, see SharePanelState and ShareViewController.
struct SharePanel: View {
    let state: SharePanelState
    let close: () -> Void

    private static let orange = Color(red: 249 / 255, green: 115 / 255, blue: 22 / 255)
    private static let background = Color(red: 20 / 255, green: 19 / 255, blue: 17 / 255)
    private static let secondary = Color.white.opacity(0.6)

    var body: some View {
        ZStack(alignment: .bottom) {
            // All around the panel. VoiceOver has a gesture of its own to
            // close it (ShareViewController).
            Color.clear
                .contentShape(Rectangle())
                .onTapGesture(perform: close)
                .accessibilityHidden(true)
            // At the largest text sizes a sentence can be higher than the
            // screen; it scrolls then.
            ViewThatFits(in: .vertical) {
                content
                ScrollView { content }
            }
            // From edge to edge on an iPhone that is held upright: the widest
            // has 440 points. Centred where there is more room.
            .frame(maxWidth: 440)
            .background {
                let strip = UnevenRoundedRectangle(topLeadingRadius: 24, topTrailingRadius: 24, style: .continuous)
                strip
                    .fill(Self.background)
                    // What is behind it can be just as dark.
                    .overlay { strip.strokeBorder(.white.opacity(0.07)) }
                    .ignoresSafeArea(edges: .bottom)
            }
        }
        .gesture(DragGesture().onEnded { drag in
            if drag.predictedEndTranslation.height > 80 { close() }
        })
        .environment(\.colorScheme, .dark)
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(verbatim: "CueVote")
                .bold()
                .foregroundStyle(Self.orange)
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                symbol
                    .font(.title3)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 4) {
                    Text(state.sentence)
                    if let detail = state.detail {
                        Text(detail)
                            .font(.subheadline)
                            .foregroundStyle(Self.secondary)
                    }
                }
            }
            .accessibilityElement(children: .combine)
            if state.kind.stays { button }
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(EdgeInsets(top: 20, leading: 20, bottom: 16, trailing: 20))
    }

    @ViewBuilder private var symbol: some View {
        switch state.kind {
        case .sending:
            // As large as the symbols that follow, and on the same line.
            Image(systemName: "circle")
                .hidden()
                .overlay { ProgressView().tint(Self.orange) }
        case .done: Image(systemName: "checkmark.circle").foregroundStyle(Self.orange)
        case .failed: Image(systemName: "exclamationmark.circle").foregroundStyle(Self.secondary)
        case .kept: Image(systemName: "info.circle").foregroundStyle(Self.secondary)
        }
    }

    private var button: some View {
        Button(action: close) {
            // The page speaks more languages than the app. This is the same
            // in all of them.
            Text(verbatim: "OK")
                .fontWeight(.semibold)
                .foregroundStyle(.black)
                .frame(maxWidth: .infinity, minHeight: 50)
                .background(Self.orange, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
        .padding(.top, 4)
    }
}
