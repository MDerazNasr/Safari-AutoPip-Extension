import Cocoa

@main
class AppDelegate: NSObject, NSApplicationDelegate {
    private var window: NSWindow!

    func applicationDidFinishLaunching(_ notification: Notification) {
        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 480, height: 260),
            styleMask: [.titled, .closable, .miniaturizable],
            backing: .buffered,
            defer: false
        )
        window.title = "SafariAutoPip"
        window.center()

        let label = NSTextField(wrappingLabelWithString: """
            SafariAutoPip is running.

            To enable the extension:
            1. Open Safari → Settings → Extensions.
            2. Tick the checkbox next to "SafariAutoPip".
            3. If asked, allow access on all websites.

            Then switch tabs or press ⌥P on any page with a playing video.
            """)
        label.isSelectable = true
        label.translatesAutoresizingMaskIntoConstraints = false

        let content = NSView()
        content.addSubview(label)
        NSLayoutConstraint.activate([
            label.topAnchor.constraint(equalTo: content.topAnchor, constant: 20),
            label.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 20),
            label.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -20),
        ])
        window.contentView = content

        let quit = NSMenuItem(
            title: "Quit SafariAutoPip",
            action: #selector(NSApplication.terminate(_:)),
            keyEquivalent: "q"
        )
        let menu = NSMenu()
        menu.addItem(quit)
        NSApp.mainMenu = menu

        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }
}
