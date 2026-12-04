import XCTest
@testable import UPSCCompass

final class HabitEngineTests: XCTestCase {
    private let cal = Calendar.current

    private func habit(createdDaysAgo: Int, now: Date) -> Habit {
        var h = Habit(name: "Revision", kind: .revision, unit: .minutes, target: 30, minimum: 10)
        h.createdAt = cal.date(byAdding: .day, value: -createdDaysAgo, to: now)!
        return h
    }

    private func key(_ offset: Int, from now: Date) -> String {
        DayKey.key(cal.date(byAdding: .day, value: -offset, to: now)!)
    }

    func testStatesNeverIncludeFailure() {
        let now = Date()
        let h = habit(createdDaysAgo: 10, now: now)
        XCTAssertEqual(HabitEngine.state(for: h, on: now, log: nil, now: now), .open)
        let yesterday = cal.date(byAdding: .day, value: -1, to: now)!
        XCTAssertEqual(HabitEngine.state(for: h, on: yesterday, log: nil, now: now), .notLogged)
        let partial = HabitLog(habitId: h.id, day: DayKey.key(now), amount: 10)
        XCTAssertEqual(HabitEngine.state(for: h, on: now, log: partial, now: now), .showedUp)
        let full = HabitLog(habitId: h.id, day: DayKey.key(now), amount: 30)
        XCTAssertEqual(HabitEngine.state(for: h, on: now, log: full, now: now), .targetMet)
    }

    func testRestDaysAreExcludedFromConsistency() {
        let now = Date()
        let h = habit(createdDaysAgo: 30, now: now)
        let logs = [
            HabitLog(habitId: h.id, day: key(1, from: now), amount: 30),
            HabitLog(habitId: h.id, day: key(2, from: now), isRest: true),
        ]
        let s = HabitEngine.summary(for: h, logs: logs, days: 3, now: now)
        // Today is open (not counted), yesterday met, day before a rest day.
        XCTAssertEqual(s.plannedDays, 1)
        XCTAssertEqual(s.showedUpDays, 1)
        XCTAssertEqual(s.restDays, 1)
        XCTAssertEqual(s.showUpRate, 1.0)
    }

    func testDaysBeforeCreationDoNotCount() {
        let now = Date()
        let h = habit(createdDaysAgo: 0, now: now)
        let s = HabitEngine.summary(for: h, logs: [], days: 28, now: now)
        XCTAssertEqual(s.plannedDays, 0)
    }

    func testGentleRestartAfterMissedDay() {
        let now = Date()
        let h = habit(createdDaysAgo: 10, now: now)
        XCTAssertTrue(HabitEngine.needsGentleRestart(h, logs: [], now: now))
        let logs = [HabitLog(habitId: h.id, day: key(1, from: now), amount: 10)]
        XCTAssertFalse(HabitEngine.needsGentleRestart(h, logs: logs, now: now))
    }

    func testMonthGridHasAllDays() {
        let grid = HabitEngine.monthGrid(containing: Date())
        let days = cal.range(of: .day, in: .month, for: Date())!.count
        XCTAssertEqual(grid.compactMap { $0 }.count, days)
    }
}
