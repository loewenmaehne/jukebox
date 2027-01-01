import SwiftUI

/// How the panel looks: one sentence on CueVote's own dark, whatever the
/// phone's appearance. The sheet behind it is the system's, as high as the
/// screen and light; an extension can make it neither smaller nor clear, so the
/// panel fills it. What it says and when it closes is decided elsewhere, see
/// SharePanelState and ShareViewController.
struct SharePanel: View {
    let state: SharePanelState
    let close: () -> Void

    private static let orange = Color(red: 249 / 255, green: 115 / 255, blue: 22 / 255)
    private static let background = Color(red: 20 / 255, green: 19 / 255, blue: 17 / 255)
    private static let secondary = Color.white.opacity(0.6)

    var body: some View {
        // At the largest text sizes a sentence can be higher than the screen;
        // it scrolls then.
        ViewThatFits(in: .vertical) {
            content
            ScrollView { content }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Self.background, ignoresSafeAreaEdges: .all)
        .contentShape(Rectangle())
        .gesture(DragGesture().onEnded { drag in
            if drag.predictedEndTranslation.height > 80 { close() }
        })
        .environment(\.colorScheme, .dark)
    }

    private var content: some View {
        VStack(spacing: 0) {
            Text(verbatim: "CueVote")
                .font(.headline)
                .foregroundStyle(Self.orange)
            Spacer(minLength: 32)
            VStack(spacing: 20) {
                symbol
                    .font(.system(.largeTitle, weight: .light))
                    .imageScale(.large)
                    .accessibilityHidden(true)
                VStack(spacing: 6) {
                    Text(state.sentence)
                        .font(.title3)
                    if let detail = state.detail {
                        Text(detail)
                            .font(.subheadline)
                            .foregroundStyle(Self.secondary)
                    }
                }
                .multilineTextAlignment(.center)
            }
            .accessibilityElement(children: .combine)
            Spacer(minLength: 32)
            // Its place stays free without it: the sentence does not move when
            // the answer arrives.
            if state.kind.stays { button } else { button.hidden() }
        }
        .foregroundStyle(.white)
        .frame(maxWidth: 440)
        .padding(EdgeInsets(top: 24, leading: 24, bottom: 16, trailing: 24))
    }

    @ViewBuilder private var symbol: some View {
        switch state.kind {
        case .sending:
            // As large as the symbols that follow, and on the same line.
            Image(systemName: "circle")
                .hidden()
                .overlay { ProgressView().controlSize(.large).tint(Self.orange) }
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
    }
}
