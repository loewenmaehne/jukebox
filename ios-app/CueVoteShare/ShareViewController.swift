import SwiftUI
import UIKit

/// CueVote in the share sheet of another app. It takes the link out of what is
/// shared, sends it to the channel the person is in and says in one sentence
/// what became of it. They stay in the other app the whole time.
///
/// It never opens CueVote: Apple supports no way to do that from a share
/// extension. Where the app is needed, the sentence says so.
final class ShareViewController: UIViewController {
    private let store = ShareStore()
    private var panel: UIHostingController<SharePanel>?
    private var isClosed = false

    /// Called once. A view of SwiftUI can appear again, and would share again.
    override func viewDidLoad() {
        super.viewDidLoad()
        let wording = ShareWording(texts: store.texts, channel: store.ticket()?.channel)
        show(wording.sending)

        let delivery = Task { await deliver() }
        keepRunning(until: delivery)
        Task {
            let result = wording.state(for: await delivery.value)
            show(result)
            await speak(result.sentence)
            guard !result.kind.stays else { return }
            try? await Task.sleep(for: .seconds(2.5))
            close()
        }
    }

    private func deliver() async -> ShareAnswer {
        let items = extensionContext?.inputItems.compactMap { $0 as? NSExtensionItem } ?? []
        let link = await SharedLink.read(items)
        let session = ShareRequest.session()
        return await ShareDelivery(store: store) { try await session.data(for: $0).0 }.deliver(link)
    }

    /// Whoever closes the panel at once has shared the video all the same. The
    /// system stops an extension soon after its panel is gone, unless it knows
    /// that there is something to finish.
    private func keepRunning(until delivery: Task<ShareAnswer, Never>) {
        let end = DispatchSemaphore(value: 0)
        Task {
            _ = await delivery.value
            end.signal()
        }
        ProcessInfo.processInfo.performExpiringActivity(withReason: "Sending a shared video") { isOver in
            // Over: no time is left, whether the video has arrived or not.
            if isOver { end.signal() } else { end.wait() }
        }
    }

    private func show(_ state: SharePanelState) {
        let content = SharePanel(state: state) { [weak self] in self?.close() }
        if let panel {
            panel.rootView = content
            return
        }
        let panel = UIHostingController(rootView: content)
        panel.view.backgroundColor = .clear
        panel.view.frame = view.bounds
        panel.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addChild(panel)
        view.addSubview(panel.view)
        panel.didMove(toParent: self)
        self.panel = panel
    }

    /// VoiceOver reads out what has become of the video, after what it is
    /// saying right now. Comes back when it is done, so that the panel does not
    /// close in the middle of the sentence.
    private func speak(_ sentence: String) async {
        guard UIAccessibility.isVoiceOverRunning else { return }
        let ends = NotificationCenter.default.notifications(named: UIAccessibility.announcementDidFinishNotification)
        UIAccessibility.post(notification: .announcement, argument: NSAttributedString(
            string: sentence, attributes: [.accessibilitySpeechQueueAnnouncement: true]
        ))
        for await _ in ends.map({ _ in }) { return }
    }

    /// However the panel goes, the other app hears of it, once.
    private func close() {
        guard !isClosed else { return }
        isClosed = true
        extensionContext?.completeRequest(returningItems: nil)
    }

    /// Also when the system takes the panel away.
    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        close()
    }

    /// VoiceOver's way out, a scrub with two fingers.
    override func accessibilityPerformEscape() -> Bool {
        close()
        return true
    }
}
