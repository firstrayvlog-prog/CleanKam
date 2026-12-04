import SwiftUI
import AppKit
import UniformTypeIdentifiers

struct SettingsView: View {
    var body: some View {
        TabView {
            RemindersSettings().tabItem { Label("Reminders", systemImage: "bell") }
            DataSettings().tabItem { Label("Data", systemImage: "externaldrive") }
            AboutSettings().tabItem { Label("About", systemImage: "info.circle") }
        }
        .frame(width: 520, height: 360)
    }
}

struct RemindersSettings: View {
    @Environment(UserStore.self) private var store
    @State private var status = ""

    var body: some View {
        Form {
            Toggle("Allow gentle habit reminders", isOn: Binding(
                get: { store.preferences.remindersEnabled },
                set: { on in
                    if on {
                        Task {
                            let granted = await ReminderService.requestAuthorization()
                            store.setPreferences { $0.remindersEnabled = granted }
                            status = granted ? "Reminders on. Choose which habits remind you in each habit’s settings." :
                                "macOS didn’t allow notifications. You can enable them in System Settings › Notifications."
                            ReminderService.reschedule(habits: store.data.habits, globallyEnabled: granted)
                        }
                    } else {
                        store.setPreferences { $0.remindersEnabled = false }
                        ReminderService.reschedule(habits: store.data.habits, globallyEnabled: false)
                        status = "All reminders are off."
                    }
                }
            ))
            .disabled(!ReminderService.isAvailable)
            Text(ReminderService.isAvailable
                 ? "Reminders are local notifications on planned days only. Nothing is sent anywhere."
                 : "Reminders need the app bundle built with Xcode; they are unavailable when running via ‘swift run’.")
                .font(.caption)
                .foregroundStyle(.secondary)
            if !status.isEmpty { Text(status).font(.caption) }
        }
        .padding()
    }
}

struct DataSettings: View {
    @Environment(UserStore.self) private var store
    @State private var confirmReset = false
    @State private var message = ""

    var body: some View {
        Form {
            Text("Your progress, habits and notes are stored only on this Mac, in ~/Library/Application Support/UPSCCompass/user-data.json. There is no account and no sync.")
                .fixedSize(horizontal: false, vertical: true)
            HStack {
                Button("Export backup…") { exportBackup() }
                Button("Restore backup…") { restoreBackup() }
                Button("Show in Finder") {
                    NSWorkspace.shared.activateFileViewerSelecting([ResourceLocator.appSupportDirectory])
                }
            }
            Button("Erase all my data…", role: .destructive) { confirmReset = true }
            if !message.isEmpty { Text(message).font(.caption) }
        }
        .padding()
        .confirmationDialog("Erase all progress, habits, reflections and personal notes?", isPresented: $confirmReset) {
            Button("Erase everything", role: .destructive) {
                store.resetAll()
                ReminderService.reschedule(habits: [], globallyEnabled: false)
                message = "All personal data erased."
            }
        } message: {
            Text("Imported content packs are not affected. Consider exporting a backup first.")
        }
    }

    private func exportBackup() {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "UPSCCompass-backup-\(DayKey.today).json"
        panel.allowedContentTypes = [.json]
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do {
            try store.exportData().write(to: url, options: .atomic)
            message = "Backup saved."
        } catch {
            message = "Couldn’t save backup: \(error.localizedDescription)"
        }
    }

    private func restoreBackup() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        panel.allowsMultipleSelection = false
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do {
            try store.importBackup(Data(contentsOf: url))
            ReminderService.reschedule(habits: store.data.habits, globallyEnabled: store.preferences.remindersEnabled)
            message = "Backup restored."
        } catch {
            message = "That file isn’t a valid backup: \(ContentValidator.describe(error))"
        }
    }
}

struct AboutSettings: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("UPSC Compass").font(.title2.bold())
            Text("An independent, offline study aid for the UPSC Civil Services Examination. It is not affiliated with, endorsed by, or connected to the Union Public Service Commission, and it cannot guarantee any exam outcome.")
                .fixedSize(horizontal: false, vertical: true)
            Text("Always confirm syllabus details, eligibility and dates in the official notification on upsc.gov.in. NCERT-based notes are original summaries; refer to the NCERT textbooks for full content.")
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding()
    }
}
