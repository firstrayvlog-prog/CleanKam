import XCTest
@testable import UPSCCompass

@MainActor
final class UserStoreTests: XCTestCase {
    func testPersistsAndReloads() throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).json")
        defer { try? FileManager.default.removeItem(at: url) }

        let store = UserStore(fileURL: url)
        store.setStatus(.understood, forTopic: "pre.gs1.polity")
        store.toggleBookmark(ItemRef(kind: .note, id: "note-env-ecosystem"))
        let h = Habit(name: "Answer writing", kind: .answerWriting, unit: .count, target: 2, minimum: 1)
        store.saveHabit(h)
        store.add(1, to: h.id, day: DayKey.today)

        let reloaded = UserStore(fileURL: url)
        XCTAssertEqual(reloaded.status(forTopic: "pre.gs1.polity"), .understood)
        XCTAssertTrue(reloaded.isBookmarked(ItemRef(kind: .note, id: "note-env-ecosystem")))
        XCTAssertEqual(reloaded.log(for: h.id, day: DayKey.today)?.amount, 1)
    }

    func testEmptyLogsAreRemoved() {
        let store = UserStore(fileURL: nil)
        let id = UUID()
        store.add(5, to: id, day: "2026-01-01")
        store.add(-5, to: id, day: "2026-01-01")
        XCTAssertNil(store.log(for: id, day: "2026-01-01"))
    }

    func testTolerantDecodingOfOlderBackups() throws {
        let data = Data(#"{"schemaVersion":1,"bookmarks":[]}"#.utf8)
        let decoded = try UserStore.decoder.decode(UserData.self, from: data)
        XCTAssertTrue(decoded.habits.isEmpty)
    }
}
