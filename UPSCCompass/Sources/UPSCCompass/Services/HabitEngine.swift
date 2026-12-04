import Foundation

/// How a habit went on one day. There is deliberately no "failed" state:
/// an unlogged planned day is just "not logged", and rest days are first-class.
enum HabitDayState: Equatable, Sendable {
    case targetMet
    case showedUp      // reached the small "minimum" version, or made some progress
    case rest
    case notLogged     // planned, in the past, nothing recorded
    case open          // planned, today, nothing recorded yet
    case notPlanned
    case future
    case beforeStart

    var countsAsShowingUp: Bool { self == .targetMet || self == .showedUp }
    var countsInDenominator: Bool { self == .targetMet || self == .showedUp || self == .notLogged }

    var label: String {
        switch self {
        case .targetMet: "Target met"
        case .showedUp: "Showed up"
        case .rest: "Rest day"
        case .notLogged: "Not logged"
        case .open: "Planned today"
        case .notPlanned: "Not planned"
        case .future: "Upcoming"
        case .beforeStart: "Before this habit started"
        }
    }
}

struct HabitSummary: Sendable {
    var plannedDays: Int
    var showedUpDays: Int
    var targetMetDays: Int
    var restDays: Int
    var totalAmount: Int

    var showUpRate: Double { plannedDays == 0 ? 0 : Double(showedUpDays) / Double(plannedDays) }
}

enum DayKey {
    static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    static func key(_ date: Date) -> String { formatter.string(from: date) }
    static func date(_ key: String) -> Date? { formatter.date(from: key) }
    static var today: String { key(Date()) }
}

enum HabitEngine {
    static var calendar: Calendar { Calendar.current }

    static func isPlanned(_ habit: Habit, on date: Date) -> Bool {
        habit.weekdays.contains(calendar.component(.weekday, from: date))
    }

    static func state(for habit: Habit, on date: Date, log: HabitLog?, now: Date = Date()) -> HabitDayState {
        let day = calendar.startOfDay(for: date)
        let today = calendar.startOfDay(for: now)
        if let log, log.isRest { return .rest }
        if let log, log.amount > 0 {
            return log.amount >= habit.target ? .targetMet : .showedUp
        }
        if day > today { return .future }
        if day < calendar.startOfDay(for: habit.createdAt) { return .beforeStart }
        guard isPlanned(habit, on: date) else { return .notPlanned }
        return day == today ? .open : .notLogged
    }

    /// Summary over `days` days ending today (inclusive). Today only counts once something is logged,
    /// so an evening study plan never looks "missed" in the morning.
    static func summary(for habit: Habit, logs: [HabitLog], days: Int, now: Date = Date()) -> HabitSummary {
        let byDay = Dictionary(logs.map { ($0.day, $0) }, uniquingKeysWith: { a, _ in a })
        var planned = 0, showed = 0, met = 0, rest = 0, total = 0
        for offset in 0..<days {
            guard let date = calendar.date(byAdding: .day, value: -offset, to: now) else { continue }
            let log = byDay[DayKey.key(date)]
            let s = state(for: habit, on: date, log: log, now: now)
            total += log?.amount ?? 0
            if s == .rest { rest += 1 }
            if s.countsInDenominator { planned += 1 }
            if s.countsAsShowingUp { showed += 1 }
            if s == .targetMet { met += 1 }
        }
        return HabitSummary(plannedDays: planned, showedUpDays: showed, targetMetDays: met, restDays: rest, totalAmount: total)
    }

    /// Days in the current week (starting on the locale's first weekday) up to today.
    static func weekSummary(for habit: Habit, logs: [HabitLog], now: Date = Date()) -> HabitSummary {
        let startOfWeek = calendar.dateInterval(of: .weekOfYear, for: now)?.start ?? now
        let days = (calendar.dateComponents([.day], from: calendar.startOfDay(for: startOfWeek), to: calendar.startOfDay(for: now)).day ?? 0) + 1
        return summary(for: habit, logs: logs, days: max(1, days), now: now)
    }

    /// True when the most recent planned day before today went unlogged and today is still open.
    /// Used only to show a supportive "fresh start" message — never a penalty.
    static func needsGentleRestart(_ habit: Habit, logs: [HabitLog], now: Date = Date()) -> Bool {
        let byDay = Dictionary(logs.map { ($0.day, $0) }, uniquingKeysWith: { a, _ in a })
        guard state(for: habit, on: now, log: byDay[DayKey.key(now)], now: now) == .open else { return false }
        for offset in 1...7 {
            guard let date = calendar.date(byAdding: .day, value: -offset, to: now) else { continue }
            let s = state(for: habit, on: date, log: byDay[DayKey.key(date)], now: now)
            switch s {
            case .notPlanned: continue
            case .notLogged: return true
            default: return false
            }
        }
        return false
    }

    /// Calendar grid for a month: leading `nil`s pad the first week.
    static func monthGrid(containing date: Date) -> [Date?] {
        guard let interval = calendar.dateInterval(of: .month, for: date) else { return [] }
        let firstWeekday = calendar.component(.weekday, from: interval.start)
        let leading = (firstWeekday - calendar.firstWeekday + 7) % 7
        let dayCount = calendar.range(of: .day, in: .month, for: date)?.count ?? 30
        var cells: [Date?] = Array(repeating: nil, count: leading)
        for d in 0..<dayCount {
            cells.append(calendar.date(byAdding: .day, value: d, to: interval.start))
        }
        return cells
    }

    static func orderedWeekdaySymbols() -> [(index: Int, symbol: String)] {
        let symbols = calendar.veryShortWeekdaySymbols
        return (0..<7).map { i in
            let weekday = (calendar.firstWeekday - 1 + i) % 7 + 1
            return (weekday, symbols[weekday - 1])
        }
    }

    // MARK: Templates grounded in common behaviour-change practice: small targets, a cue, a fallback version.

    static let templates: [Habit] = [
        Habit(name: "Daily revision", kind: .revision, unit: .minutes, target: 45, minimum: 10,
              weekdays: Set(1...7), cue: "After morning tea", place: "my study desk"),
        Habit(name: "Answer writing", kind: .answerWriting, unit: .count, target: 2, minimum: 1, countLabel: "answers",
              weekdays: [2, 3, 4, 5, 6], cue: "Right after lunch", place: "my study desk"),
        Habit(name: "Newspaper & current affairs", kind: .newspaper, unit: .minutes, target: 45, minimum: 15,
              weekdays: Set(1...7), cue: "With breakfast", place: "the reading corner"),
        Habit(name: "PYQ practice", kind: .pyqPractice, unit: .count, target: 15, minimum: 5, countLabel: "questions",
              weekdays: [2, 4, 6], cue: "Before dinner", place: "my study desk"),
        Habit(name: "Focused study block", kind: .focusedStudy, unit: .minutes, target: 90, minimum: 25,
              weekdays: [2, 3, 4, 5, 6, 7], cue: "At 6 am after a glass of water", place: "the library"),
        Habit(name: "Weekly mock test", kind: .mockTest, unit: .done, target: 1, minimum: 1,
              weekdays: [1], cue: "Sunday at 9:30 am", place: "a quiet room, timed"),
        Habit(name: "NCERT notes review", kind: .notesReview, unit: .minutes, target: 30, minimum: 10,
              weekdays: [1, 3, 5, 7], cue: "After evening walk", place: "my study desk"),
    ]
}
