import SwiftUI
import Observation

enum SidebarItem: String, CaseIterable, Identifiable, Hashable {
    case dashboard, syllabus, pyqs, notes, habits, content

    var id: String { rawValue }

    var title: String {
        switch self {
        case .dashboard: "Dashboard"
        case .syllabus: "Syllabus"
        case .pyqs: "PYQs & Practice"
        case .notes: "NCERT Notes"
        case .habits: "Habits"
        case .content: "Content & Sources"
        }
    }

    var systemImage: String {
        switch self {
        case .dashboard: "house"
        case .syllabus: "list.bullet.rectangle"
        case .pyqs: "questionmark.square.dashed"
        case .notes: "book.closed"
        case .habits: "checklist"
        case .content: "tray.full"
        }
    }

    var shortcut: KeyEquivalent {
        switch self {
        case .dashboard: "1"
        case .syllabus: "2"
        case .pyqs: "3"
        case .notes: "4"
        case .habits: "5"
        case .content: "6"
        }
    }
}

/// Shared navigation state so any screen (e.g. the dashboard) can open an item in another section.
@MainActor
@Observable
final class AppRouter {
    var section: SidebarItem? = .dashboard
    /// Either a topic id or "paper:<paperId>".
    var syllabusSelection: String?
    var questionSelection: String?
    var noteSelection: String?
    var habitSelection: UUID?

    var showNewHabit = false
    var showNewNote = false
    var showImporter = false
    var pyqTab: PYQTab = .library

    func open(_ ref: ItemRef) {
        switch ref.kind {
        case .topic:
            syllabusSelection = ref.id
            section = .syllabus
        case .paper:
            syllabusSelection = "paper:\(ref.id)"
            section = .syllabus
        case .question:
            questionSelection = ref.id
            pyqTab = .library
            section = .pyqs
        case .note:
            noteSelection = ref.id
            section = .notes
        }
    }
}

enum PYQTab: String, CaseIterable, Identifiable {
    case library, practice, coverage
    var id: String { rawValue }
    var title: String {
        switch self {
        case .library: "Library"
        case .practice: "Practice"
        case .coverage: "Coverage"
        }
    }
}
