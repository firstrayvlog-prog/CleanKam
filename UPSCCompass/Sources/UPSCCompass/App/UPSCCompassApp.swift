import SwiftUI
import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        // Needed when launched with `swift run` (no .app bundle) so the window comes to the front.
        NSApp.setActivationPolicy(.regular)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

@main
struct UPSCCompassApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var library = ContentLibrary()
    @State private var store = UserStore()
    @State private var router = AppRouter()

    var body: some Scene {
        WindowGroup("UPSC Compass") {
            RootView()
                .environment(library)
                .environment(store)
                .environment(router)
                .frame(minWidth: 980, minHeight: 640)
        }
        .commands {
            AppCommands(router: router)
        }

        Settings {
            SettingsView()
                .environment(library)
                .environment(store)
                .environment(router)
        }
    }
}

struct AppCommands: Commands {
    let router: AppRouter

    var body: some Commands {
        CommandMenu("Go") {
            ForEach(SidebarItem.allCases) { item in
                Button(item.title) { router.section = item }
                    .keyboardShortcut(item.shortcut, modifiers: .command)
            }
        }
        CommandGroup(after: .newItem) {
            Button("New Habit…") {
                router.section = .habits
                router.showNewHabit = true
            }
            .keyboardShortcut("n", modifiers: [.command, .shift])
            Button("New Personal Note…") {
                router.section = .notes
                router.showNewNote = true
            }
            .keyboardShortcut("n", modifiers: [.command, .option])
            Button("Import Content Pack…") {
                router.section = .content
                router.showImporter = true
            }
            .keyboardShortcut("i", modifiers: [.command, .shift])
        }
    }
}
