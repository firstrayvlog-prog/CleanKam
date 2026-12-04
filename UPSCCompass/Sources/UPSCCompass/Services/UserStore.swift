import Foundation
import Observation

/// All of the user's own data — progress, bookmarks, habits, reflections — stored as one JSON file
/// in Application Support. Nothing leaves the Mac. The file is human-readable and easy to back up.
@MainActor
@Observable
final class UserStore {
    private(set) var data: UserData
    private(set) var lastSaveError: String?
    private let fileURL: URL?

    /// - Parameter fileURL: pass `nil` for an in-memory store (previews and tests).
    init(fileURL: URL? = ResourceLocator.appSupportDirectory.appendingPathComponent("user-data.json")) {
        self.fileURL = fileURL
        if let fileURL, let raw = try? Data(contentsOf: fileURL) {
            do {
                data = try Self.decoder.decode(UserData.self, from: raw)
            } catch {
                // Keep the unreadable file rather than overwrite it.
                let backup = fileURL.deletingLastPathComponent()
                    .appendingPathComponent("user-data-unreadable-\(Int(Date().timeIntervalSince1970)).json")
                try? FileManager.default.copyItem(at: fileURL, to: backup)
                data = UserData()
                lastSaveError = "Your saved data could not be read, so a copy was kept at \(backup.lastPathComponent) and a fresh file was started."
            }
        } else {
            data = UserData()
        }
    }

    static let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        e.dateEncodingStrategy = .iso8601
        return e
    }()

    static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }()

    private func update(_ change: (inout UserData) -> Void) {
        change(&data)
        save()
    }

    func save() {
        guard let fileURL else { return }
        do {
            let raw = try Self.encoder.encode(data)
            try raw.write(to: fileURL, options: .atomic)
            lastSaveError = nil
        } catch {
            lastSaveError = "Couldn’t save your progress: \(error.localizedDescription)"
        }
    }

    // MARK: Backup

    func exportData() throws -> Data { try Self.encoder.encode(data) }

    func importBackup(_ raw: Data) throws {
        let decoded = try Self.decoder.decode(UserData.self, from: raw)
        update { $0 = decoded }
    }

    func resetAll() { update { $0 = UserData() } }

    // MARK: Preferences

    var preferences: Preferences { data.preferences }
    func setPreferences(_ change: (inout Preferences) -> Void) { update { change(&$0.preferences) } }

    // MARK: Bookmarks

    func isBookmarked(_ ref: ItemRef) -> Bool { data.bookmarks.contains(ref) }

    func toggleBookmark(_ ref: ItemRef) {
        update { d in
            if d.bookmarks.contains(ref) { d.bookmarks.remove(ref) } else { d.bookmarks.insert(ref) }
        }
    }

    // MARK: Syllabus status

    func status(forTopic id: String) -> StudyStatus { data.topicStatus[id] ?? .notStarted }

    func setStatus(_ status: StudyStatus, forTopic id: String) {
        update { d in
            if status == .notStarted { d.topicStatus[id] = nil } else { d.topicStatus[id] = status }
        }
    }

    // MARK: Notes progress

    func progress(forNote id: String) -> NoteProgress { data.noteProgress[id] ?? NoteProgress() }

    func setNoteStage(_ stage: NoteStage, forNote id: String) {
        update { d in
            var p = d.noteProgress[id] ?? NoteProgress()
            p.stage = stage
            if stage != .notStarted {
                p.lastReviewed = Date()
                p.reviewCount += 1
            }
            d.noteProgress[id] = p
        }
    }

    // MARK: Annotations (personal notes on any item)

    func annotation(for ref: ItemRef) -> String { data.annotations[ref.key] ?? "" }

    func setAnnotation(_ text: String, for ref: ItemRef) {
        update { d in
            let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            d.annotations[ref.key] = trimmed.isEmpty ? nil : text
        }
    }

    // MARK: User-created notes

    var userNotes: [StudyNote] { data.userNotes }

    func saveUserNote(_ note: StudyNote) {
        update { d in
            var n = note
            n.status = .userCreated
            if let i = d.userNotes.firstIndex(where: { $0.id == n.id }) { d.userNotes[i] = n } else { d.userNotes.append(n) }
        }
    }

    func deleteUserNote(id: String) { update { $0.userNotes.removeAll { $0.id == id } } }

    // MARK: Practice

    func record(_ attempt: PracticeAttempt) { update { $0.attempts.append(attempt) } }

    func attempts(for questionId: String) -> [PracticeAttempt] {
        data.attempts.filter { $0.questionId == questionId }
    }

    func lastAttempt(for questionId: String) -> PracticeAttempt? {
        data.attempts.last { $0.questionId == questionId }
    }

    // MARK: Recents

    func noteVisit(_ ref: ItemRef, title: String) {
        // Avoid a save on every re-render when the same item is already on top.
        if data.recent.first?.ref == ref { return }
        update { d in
            d.recent.removeAll { $0.ref == ref }
            d.recent.insert(RecentItem(ref: ref, title: title, date: Date()), at: 0)
            if d.recent.count > 20 { d.recent.removeLast(d.recent.count - 20) }
        }
    }

    // MARK: Habits

    var activeHabits: [Habit] { data.habits.filter { !$0.archived } }

    func saveHabit(_ habit: Habit) {
        update { d in
            var h = habit
            if h.unit == .done { h.target = 1; h.minimum = 1 }
            h.minimum = max(1, min(h.minimum, h.target))
            if let i = d.habits.firstIndex(where: { $0.id == h.id }) { d.habits[i] = h } else { d.habits.append(h) }
        }
    }

    func deleteHabit(id: UUID) {
        update { d in
            d.habits.removeAll { $0.id == id }
            d.habitLogs.removeAll { $0.habitId == id }
        }
    }

    func setArchived(_ archived: Bool, habit id: UUID) {
        update { d in
            if let i = d.habits.firstIndex(where: { $0.id == id }) { d.habits[i].archived = archived }
        }
    }

    func log(for habitId: UUID, day: String) -> HabitLog? {
        data.habitLogs.first { $0.habitId == habitId && $0.day == day }
    }

    func logs(for habitId: UUID) -> [HabitLog] { data.habitLogs.filter { $0.habitId == habitId } }

    func updateLog(habitId: UUID, day: String, _ change: (inout HabitLog) -> Void) {
        update { d in
            if let i = d.habitLogs.firstIndex(where: { $0.habitId == habitId && $0.day == day }) {
                change(&d.habitLogs[i])
                let l = d.habitLogs[i]
                if l.amount == 0 && !l.isRest && l.note.isEmpty && l.linkedRefs.isEmpty { d.habitLogs.remove(at: i) }
            } else {
                var l = HabitLog(habitId: habitId, day: day)
                change(&l)
                if l.amount != 0 || l.isRest || !l.note.isEmpty || !l.linkedRefs.isEmpty { d.habitLogs.append(l) }
            }
        }
    }

    func add(_ amount: Int, to habitId: UUID, day: String) {
        updateLog(habitId: habitId, day: day) { l in
            l.amount = max(0, l.amount + amount)
            if l.amount > 0 { l.isRest = false }
        }
    }

    func setAmount(_ amount: Int, habitId: UUID, day: String) {
        updateLog(habitId: habitId, day: day) { l in
            l.amount = max(0, amount)
            if l.amount > 0 { l.isRest = false }
        }
    }

    func setRest(_ rest: Bool, habitId: UUID, day: String) {
        updateLog(habitId: habitId, day: day) { l in
            l.isRest = rest
            if rest { l.amount = 0 }
        }
    }

    func link(_ ref: ItemRef, toHabit habitId: UUID, day: String) {
        updateLog(habitId: habitId, day: day) { l in
            if !l.linkedRefs.contains(ref) { l.linkedRefs.append(ref) }
        }
    }

    func unlink(_ ref: ItemRef, fromHabit habitId: UUID, day: String) {
        updateLog(habitId: habitId, day: day) { l in l.linkedRefs.removeAll { $0 == ref } }
    }

    // MARK: Reflections

    var reflections: [Reflection] { data.reflections.sorted { $0.date > $1.date } }

    func saveReflection(_ r: Reflection) {
        update { d in
            if let i = d.reflections.firstIndex(where: { $0.id == r.id }) { d.reflections[i] = r } else { d.reflections.append(r) }
        }
    }

    func deleteReflection(id: UUID) { update { $0.reflections.removeAll { $0.id == id } } }
}
