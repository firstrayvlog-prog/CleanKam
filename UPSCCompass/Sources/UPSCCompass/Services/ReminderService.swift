import Foundation
import UserNotifications

/// Optional, gentle local reminders. Off by default; only scheduled for habits the user opts in.
/// Uses macOS's own notification permissions, so the user can silence them in System Settings at any time.
@MainActor
enum ReminderService {
    /// `UNUserNotificationCenter` requires a real app bundle. When running via `swift run`
    /// there is no bundle identifier, so reminders are reported as unavailable instead of crashing.
    static var isAvailable: Bool {
        Bundle.main.bundleIdentifier != nil && Bundle.main.bundlePath.hasSuffix(".app")
    }

    static func requestAuthorization() async -> Bool {
        guard isAvailable else { return false }
        do {
            return try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
        } catch {
            return false
        }
    }

    static func reschedule(habits: [Habit], globallyEnabled: Bool) {
        guard isAvailable else { return }
        let center = UNUserNotificationCenter.current()
        // The app schedules nothing except habit reminders, so clearing everything is safe and avoids races.
        center.removeAllPendingNotificationRequests()
        guard globallyEnabled else { return }

        for habit in habits where habit.reminderEnabled && !habit.archived {
            for weekday in habit.weekdays {
                var components = DateComponents()
                components.weekday = weekday
                components.hour = habit.reminderHour
                components.minute = habit.reminderMinute
                let content = UNMutableNotificationContent()
                content.title = habit.name
                if let plan = habit.intentionSentence {
                    content.body = "Your plan: \(plan). The small version (\(habit.format(habit.minimum))) still counts."
                } else {
                    content.body = "A good moment for this? Even \(habit.format(habit.minimum)) counts."
                }
                let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: true)
                let request = UNNotificationRequest(identifier: "habit.\(habit.id.uuidString).\(weekday)", content: content, trigger: trigger)
                center.add(request)
            }
        }
    }
}
