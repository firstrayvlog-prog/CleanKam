import Foundation

// MARK: - References to study items

enum ItemKind: String, Codable, CaseIterable, Sendable {
    case topic, paper, question, note
}

/// A typed pointer to any piece of content. Used for bookmarks, recents and habit links.
struct ItemRef: Codable, Hashable, Sendable, Identifiable {
    var kind: ItemKind
    var id: String
    var key: String { "\(kind.rawValue):\(id)" }
}

// MARK: - Study progress

enum StudyStatus: String, Codable, CaseIterable, Identifiable, Sendable {
    case notStarted, understood, needsRevision
    var id: String { rawValue }
    var label: String {
        switch self {
        case .notStarted: "Not started"
        case .understood: "Understood"
        case .needsRevision: "Needs revision"
        }
    }
    var systemImage: String {
        switch self {
        case .notStarted: "circle"
        case .understood: "checkmark.circle.fill"
        case .needsRevision: "arrow.clockwise.circle.fill"
        }
    }
}

enum NoteStage: String, Codable, CaseIterable, Identifiable, Sendable {
    case notStarted, read, revised
    var id: String { rawValue }
    var label: String {
        switch self {
        case .notStarted: "Not started"
        case .read: "Read"
        case .revised: "Revised"
        }
    }
    var systemImage: String {
        switch self {
        case .notStarted: "circle"
        case .read: "book.closed.fill"
        case .revised: "checkmark.circle.fill"
        }
    }
}

struct NoteProgress: Codable, Hashable, Sendable {
    var stage: NoteStage = .notStarted
    var lastReviewed: Date?
    var reviewCount: Int = 0
}

enum SelfAssessment: String, Codable, CaseIterable, Identifiable, Sendable {
    case confident, partly, needsWork
    var id: String { rawValue }
    var label: String {
        switch self {
        case .confident: "Covered it well"
        case .partly: "Partly covered"
        case .needsWork: "Needs more work"
        }
    }
}

struct PracticeAttempt: Codable, Identifiable, Hashable, Sendable {
    var id = UUID()
    var questionId: String
    var date = Date()
    var selectedIndex: Int?
    /// `nil` when there is no verified key to check against.
    var isCorrect: Bool?
    var selfAssessment: SelfAssessment?
    var secondsSpent: Int?
}

struct RecentItem: Codable, Hashable, Sendable {
    var ref: ItemRef
    var title: String
    var date: Date
}

// MARK: - Habits

enum HabitKind: String, Codable, CaseIterable, Identifiable, Sendable {
    case revision, answerWriting, mockTest, newspaper, focusedStudy, pyqPractice, notesReview, custom
    var id: String { rawValue }
    var label: String {
        switch self {
        case .revision: "Revision"
        case .answerWriting: "Answer writing"
        case .mockTest: "Mock test"
        case .newspaper: "Newspaper / current affairs"
        case .focusedStudy: "Focused study session"
        case .pyqPractice: "PYQ practice"
        case .notesReview: "Notes review"
        case .custom: "Custom"
        }
    }
    var systemImage: String {
        switch self {
        case .revision: "arrow.triangle.2.circlepath"
        case .answerWriting: "pencil.and.outline"
        case .mockTest: "timer"
        case .newspaper: "newspaper"
        case .focusedStudy: "brain.head.profile"
        case .pyqPractice: "list.bullet.clipboard"
        case .notesReview: "book"
        case .custom: "star"
        }
    }
}

enum HabitUnit: String, Codable, CaseIterable, Identifiable, Sendable {
    case done, minutes, count
    var id: String { rawValue }
    var label: String {
        switch self {
        case .done: "Done / not done"
        case .minutes: "Minutes"
        case .count: "Count"
        }
    }
}

struct Habit: Codable, Identifiable, Hashable, Sendable {
    var id = UUID()
    var name: String
    var kind: HabitKind
    var unit: HabitUnit
    /// Daily target in `unit`s. For `.done` this is always 1.
    var target: Int
    /// The small version that still counts as showing up on a hard day (in `unit`s).
    var minimum: Int
    /// Label for `.count` units, e.g. "answers" or "questions".
    var countLabel: String = "times"
    /// Calendar weekday numbers (1 = Sunday … 7 = Saturday) on which the habit is planned.
    var weekdays: Set<Int> = Set(1...7)
    /// Implementation intention: "When …" (a cue such as "after breakfast").
    var cue: String = ""
    /// Implementation intention: "Where …".
    var place: String = ""
    var reminderEnabled = false
    var reminderHour = 7
    var reminderMinute = 0
    /// Optional default link, e.g. a GS paper this habit supports.
    var linkedRef: ItemRef?
    var createdAt = Date()
    var archived = false

    /// The implementation intention as one line, e.g. "After breakfast, at my study desk → Daily revision".
    var intentionSentence: String? {
        let when = cue.trimmingCharacters(in: .whitespacesAndNewlines)
        let place = self.place.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !when.isEmpty || !place.isEmpty else { return nil }
        let lead = [when.capitalizedFirst, place.isEmpty ? nil : "at \(place)"]
            .compactMap { $0 }
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
        return "\(lead.capitalizedFirst) → \(name)"
    }

    func format(_ amount: Int) -> String {
        switch unit {
        case .done: amount > 0 ? "Done" : "Not yet"
        case .minutes: "\(amount) min"
        case .count: "\(amount) \(countLabel)"
        }
    }
}

struct HabitLog: Codable, Identifiable, Hashable, Sendable {
    var id = UUID()
    var habitId: UUID
    /// Local calendar day in yyyy-MM-dd form.
    var day: String
    var amount: Int = 0
    /// A planned rest day. Rest days are excluded from consistency, never counted against the user.
    var isRest = false
    var note: String = ""
    var linkedRefs: [ItemRef] = []
}

struct Reflection: Codable, Identifiable, Hashable, Sendable {
    var id = UUID()
    var date = Date()
    var whatWorked: String = ""
    var whatGotInTheWay: String = ""
    var adjustment: String = ""
}

struct Preferences: Codable, Hashable, Sendable {
    var remindersEnabled = false
    var showGeneratedPracticeInLibrary = true
    var hasSeenWelcome = false
}

// MARK: - The whole local user database

struct UserData: Codable, Sendable {
    var schemaVersion = 1
    var topicStatus: [String: StudyStatus] = [:]
    var bookmarks: Set<ItemRef> = []
    var noteProgress: [String: NoteProgress] = [:]
    var attempts: [PracticeAttempt] = []
    var annotations: [String: String] = [:]
    var userNotes: [StudyNote] = []
    var habits: [Habit] = []
    var habitLogs: [HabitLog] = []
    var reflections: [Reflection] = []
    var recent: [RecentItem] = []
    var preferences = Preferences()

    init() {}

    // Tolerant decoding: missing keys fall back to defaults so older backups keep loading.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        schemaVersion = try c.decodeIfPresent(Int.self, forKey: .schemaVersion) ?? 1
        topicStatus = try c.decodeIfPresent([String: StudyStatus].self, forKey: .topicStatus) ?? [:]
        bookmarks = try c.decodeIfPresent(Set<ItemRef>.self, forKey: .bookmarks) ?? []
        noteProgress = try c.decodeIfPresent([String: NoteProgress].self, forKey: .noteProgress) ?? [:]
        attempts = try c.decodeIfPresent([PracticeAttempt].self, forKey: .attempts) ?? []
        annotations = try c.decodeIfPresent([String: String].self, forKey: .annotations) ?? [:]
        userNotes = try c.decodeIfPresent([StudyNote].self, forKey: .userNotes) ?? []
        habits = try c.decodeIfPresent([Habit].self, forKey: .habits) ?? []
        habitLogs = try c.decodeIfPresent([HabitLog].self, forKey: .habitLogs) ?? []
        reflections = try c.decodeIfPresent([Reflection].self, forKey: .reflections) ?? []
        recent = try c.decodeIfPresent([RecentItem].self, forKey: .recent) ?? []
        preferences = try c.decodeIfPresent(Preferences.self, forKey: .preferences) ?? Preferences()
    }
}

extension String {
    var lowercasedFirst: String {
        guard let first else { return self }
        return first.lowercased() + dropFirst()
    }

    var capitalizedFirst: String {
        guard let first else { return self }
        return first.uppercased() + dropFirst()
    }
}
