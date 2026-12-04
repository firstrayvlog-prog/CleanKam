import SwiftUI

struct HabitsView: View {
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router

    @State private var editing: Habit?
    @State private var showArchived = false
    @State private var showReflection = false
    @State private var showApproach = false

    var body: some View {
        @Bindable var router = router
        let habits = store.data.habits.filter { showArchived || !$0.archived }

        HSplitView {
            VStack(spacing: 0) {
                List(selection: $router.habitSelection) {
                    if !habits.isEmpty {
                        Section("Today · \(Date().formatted(.dateTime.weekday(.wide).day().month()))") {
                            ForEach(habits) { habit in
                                HabitListRow(habit: habit).tag(habit.id)
                            }
                        }
                    }
                    Section("Reflection") {
                        Button {
                            showReflection = true
                        } label: {
                            Label("Weekly check-in…", systemImage: "text.bubble")
                        }
                        .buttonStyle(.plain)
                        if let last = store.reflections.first {
                            Text("Last: \(last.date.relativeDescription)").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
                .overlay {
                    if habits.isEmpty {
                        ContentUnavailableView {
                            Label("No habits yet", systemImage: "checklist")
                        } description: {
                            Text("Start with one small, specific study habit. You can add more once it feels routine.")
                        } actions: {
                            Button("Create a habit") { editing = newHabit() }
                        }
                    }
                }
                Divider()
                HStack {
                    Menu {
                        ForEach(HabitEngine.templates, id: \.name) { t in
                            Button(t.name) { editing = fromTemplate(t) }
                        }
                        Divider()
                        Button("Blank habit") { editing = newHabit() }
                    } label: {
                        Label("Add habit", systemImage: "plus")
                    }
                    .menuStyle(.borderlessButton)
                    .fixedSize()
                    Spacer()
                    Toggle("Archived", isOn: $showArchived).toggleStyle(.checkbox).font(.caption)
                }
                .padding(8)
            }
            .frame(minWidth: 280, idealWidth: 320, maxWidth: 440)

            Group {
                if let id = router.habitSelection, let habit = store.data.habits.first(where: { $0.id == id }) {
                    HabitDetailView(habit: habit, onEdit: { editing = habit })
                } else {
                    HabitsOverview(onCreate: { editing = newHabit() })
                }
            }
            .frame(minWidth: 460, maxWidth: .infinity, maxHeight: .infinity)
        }
        .navigationTitle("Habits")
        .toolbar {
            ToolbarItem {
                Button { showApproach = true } label: { Label("About this approach", systemImage: "info.circle") }
                    .help("How the habit tracker is designed")
                    .popover(isPresented: $showApproach) { ApproachPopover() }
            }
        }
        .sheet(item: $editing) { habit in
            HabitEditorView(habit: habit, isNew: !store.data.habits.contains(where: { $0.id == habit.id })) { saved in
                store.saveHabit(saved)
                router.habitSelection = saved.id
                ReminderService.reschedule(habits: store.data.habits, globallyEnabled: store.preferences.remindersEnabled)
            }
        }
        .sheet(isPresented: $showReflection) { ReflectionSheet() }
        .onChange(of: router.showNewHabit) { _, show in
            if show { editing = newHabit(); router.showNewHabit = false }
        }
        .onAppear {
            if router.showNewHabit { editing = newHabit(); router.showNewHabit = false }
        }
    }

    private func newHabit() -> Habit {
        Habit(name: "", kind: .focusedStudy, unit: .minutes, target: 30, minimum: 10)
    }

    private func fromTemplate(_ t: Habit) -> Habit {
        var h = t
        h.id = UUID()
        h.createdAt = Date()
        return h
    }
}

struct HabitListRow: View {
    @Environment(UserStore.self) private var store
    let habit: Habit

    var body: some View {
        let today = DayKey.today
        let log = store.log(for: habit.id, day: today)
        let state = HabitEngine.state(for: habit, on: Date(), log: log)
        HStack(spacing: 10) {
            Image(systemName: habit.kind.systemImage)
                .frame(width: 20)
                .foregroundStyle(.tint)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(habit.name).lineLimit(1)
                Text(rowDetail(state: state, log: log))
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            HabitStateIcon(state: state)
        }
        .opacity(habit.archived ? 0.5 : 1)
        .accessibilityElement(children: .combine)
    }

    private func rowDetail(state: HabitDayState, log: HabitLog?) -> String {
        switch state {
        case .notPlanned: return "Not planned today"
        case .rest: return "Rest day"
        default:
            let amount = log?.amount ?? 0
            if habit.unit == .done { return state == .targetMet ? "Done" : "Planned" }
            return "\(habit.format(amount)) of \(habit.format(habit.target))"
        }
    }
}

struct HabitStateIcon: View {
    let state: HabitDayState
    var body: some View {
        Group {
            switch state {
            case .targetMet: Image(systemName: "checkmark.circle.fill").foregroundStyle(.green)
            case .showedUp: Image(systemName: "circle.lefthalf.filled").foregroundStyle(.green)
            case .rest: Image(systemName: "moon.zzz.fill").foregroundStyle(.indigo)
            case .open: Image(systemName: "circle").foregroundStyle(.secondary)
            case .notLogged: Image(systemName: "circle.dotted").foregroundStyle(.secondary)
            default: Image(systemName: "minus").foregroundStyle(.tertiary)
            }
        }
        .accessibilityLabel(state.label)
    }
}

// MARK: - Overview (nothing selected)

struct HabitsOverview: View {
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    let onCreate: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("Your study routine").font(.largeTitle.bold())
                Text("Check in quickly below, or select a habit for its calendar and history.")
                    .foregroundStyle(.secondary)
                TodayCheckIn()
                if !store.activeHabits.isEmpty {
                    Card(title: "Last 4 weeks", systemImage: "calendar") {
                        ForEach(store.activeHabits) { habit in
                            let s = HabitEngine.summary(for: habit, logs: store.logs(for: habit.id), days: 28)
                            ProgressRow(title: habit.name, value: s.showedUpDays, total: s.plannedDays, tint: .green)
                        }
                        Text("Counts planned days where you did at least the small version. Rest days are left out.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                } else {
                    Button("Create your first habit", action: onCreate).controlSize(.large)
                }
            }
            .padding(24)
            .readableWidth()
        }
    }
}

/// The quick daily check-in, used on both the Habits overview and the Dashboard.
struct TodayCheckIn: View {
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    var compact = false

    var body: some View {
        let today = DayKey.today
        let planned = store.activeHabits.filter { HabitEngine.isPlanned($0, on: Date()) }
        Card(title: "Today’s check-in", systemImage: "sun.max") {
            if planned.isEmpty {
                Text(store.activeHabits.isEmpty
                     ? "No habits yet. Add one in Habits — one small habit is a fine start."
                     : "Nothing planned today. Rest is part of a sustainable routine.")
                    .foregroundStyle(.secondary)
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    ForEach(planned) { habit in
                        CheckInRow(habit: habit, day: today, compact: compact)
                        if habit.id != planned.last?.id { Divider() }
                    }
                }
            }
        }
    }
}

struct CheckInRow: View {
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    let habit: Habit
    let day: String
    var compact = false

    var body: some View {
        let log = store.log(for: habit.id, day: day)
        let amount = log?.amount ?? 0
        let date = DayKey.date(day) ?? Date()
        let state = HabitEngine.state(for: habit, on: date, log: log)
        let restart = HabitEngine.needsGentleRestart(habit, logs: store.logs(for: habit.id))

        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 10) {
                Image(systemName: habit.kind.systemImage).foregroundStyle(.tint).frame(width: 20).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) {
                    Button(habit.name) {
                        router.habitSelection = habit.id
                        router.section = .habits
                    }
                    .buttonStyle(.plain)
                    .font(.body.weight(.medium))
                    if !compact, let plan = habit.intentionSentence {
                        Text(plan).font(.caption).foregroundStyle(.secondary)
                    }
                }
                Spacer()
                CheckInControl(habit: habit, day: day, amount: amount, isRest: log?.isRest == true)
                HabitStateIcon(state: state)
            }
            if restart && amount == 0 {
                Text("Fresh start today. A missed day doesn’t undo your progress — the small version (\(habit.format(habit.minimum))) is a perfectly good way back in.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

struct CheckInControl: View {
    @Environment(UserStore.self) private var store
    let habit: Habit
    let day: String
    let amount: Int
    let isRest: Bool

    var body: some View {
        HStack(spacing: 6) {
            switch habit.unit {
            case .done:
                Toggle(isOn: Binding(
                    get: { amount > 0 },
                    set: { store.setAmount($0 ? 1 : 0, habitId: habit.id, day: day) }
                )) { Text("Done") }
                .toggleStyle(.checkbox)
                .accessibilityLabel("\(habit.name) done")
            case .minutes:
                Text(habit.format(amount)).monospacedDigit().frame(minWidth: 60, alignment: .trailing)
                Button("+\(habit.minimum)") { store.add(habit.minimum, to: habit.id, day: day) }
                    .help("Log the small version")
                    .accessibilityLabel("Add \(habit.minimum) minutes to \(habit.name)")
                Button("+30") { store.add(30, to: habit.id, day: day) }
                    .accessibilityLabel("Add 30 minutes to \(habit.name)")
                Menu {
                    Button("Set to target (\(habit.target) min)") { store.setAmount(habit.target, habitId: habit.id, day: day) }
                    Button("Remove 10 min") { store.add(-10, to: habit.id, day: day) }
                    Button("Clear") { store.setAmount(0, habitId: habit.id, day: day) }
                    Divider()
                    Button(isRest ? "Undo rest day" : "Mark as rest day") { store.setRest(!isRest, habitId: habit.id, day: day) }
                } label: { Image(systemName: "ellipsis.circle") }
                .menuStyle(.borderlessButton)
                .fixedSize()
                .accessibilityLabel("More options for \(habit.name)")
            case .count:
                Stepper(value: Binding(
                    get: { amount },
                    set: { store.setAmount($0, habitId: habit.id, day: day) }
                ), in: 0...999) {
                    Text(habit.format(amount)).monospacedDigit()
                }
                .accessibilityLabel(habit.name)
                .accessibilityValue(habit.format(amount))
                Menu {
                    Button(isRest ? "Undo rest day" : "Mark as rest day") { store.setRest(!isRest, habitId: habit.id, day: day) }
                } label: { Image(systemName: "ellipsis.circle") }
                .menuStyle(.borderlessButton)
                .fixedSize()
                .accessibilityLabel("More options for \(habit.name)")
            }
        }
        .controlSize(.small)
    }
}

struct ApproachPopover: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("How this tracker is designed").font(.headline)
            BulletList(items: [
                "Small, specific targets — plus a “small version” for hard days that still counts as showing up.",
                "A plan for when and where (an implementation intention), which many people find makes starting easier.",
                "Visible progress over weeks, shown as days you showed up out of days you planned — not an all-or-nothing streak.",
                "Rest days you can plan without being marked down.",
                "A short weekly reflection to adjust the plan instead of blaming yourself.",
            ])
            Text("These ideas come from research and practice on habit formation and self-monitoring. They help many people but are not guarantees, and this is not medical or psychological advice. If studying is affecting your health or sleep, please talk to someone you trust or a professional.")
                .font(.caption)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(16)
        .frame(width: 380)
    }
}
