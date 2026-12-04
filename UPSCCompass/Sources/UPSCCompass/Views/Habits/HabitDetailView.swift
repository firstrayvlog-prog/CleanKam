import SwiftUI

struct HabitDetailView: View {
    @Environment(UserStore.self) private var store
    @Environment(ContentLibrary.self) private var library
    @Environment(AppRouter.self) private var router
    let habit: Habit
    let onEdit: () -> Void

    @State private var month = Date()
    @State private var selectedDay = DayKey.today
    @State private var confirmDelete = false

    var body: some View {
        let logs = store.logs(for: habit.id)
        let week = HabitEngine.weekSummary(for: habit, logs: logs)
        let month28 = HabitEngine.summary(for: habit, logs: logs, days: 28)

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                header

                HStack(alignment: .top, spacing: 12) {
                    StatTile(title: "This week", value: "\(week.showedUpDays) of \(week.plannedDays)", caption: "planned days you showed up")
                    StatTile(title: "Last 4 weeks", value: month28.plannedDays == 0 ? "—" : "\(Int((month28.showUpRate * 100).rounded()))%",
                             caption: "\(month28.showedUpDays) of \(month28.plannedDays) planned days")
                    StatTile(title: "Total, 4 weeks", value: habit.unit == .done ? "\(month28.targetMetDays)×" : habit.format(month28.totalAmount),
                             caption: month28.restDays > 0 ? "\(month28.restDays) rest day\(month28.restDays == 1 ? "" : "s") taken" : "rest days are welcome")
                }

                Card(title: "Calendar", systemImage: "calendar",
                     trailing: AnyView(monthSwitcher)) {
                    HabitCalendar(habit: habit, month: month, logs: logs, selectedDay: $selectedDay)
                    HStack(spacing: 12) {
                        legend("checkmark.circle.fill", .green, "Target met")
                        legend("circle.lefthalf.filled", .green, "Showed up")
                        legend("moon.zzz.fill", .indigo, "Rest")
                        legend("circle.dotted", .secondary, "Not logged")
                    }
                    .font(.caption)
                }

                DayEditor(habit: habit, day: selectedDay)

                Card(title: "Recent notes", systemImage: "text.quote") {
                    let noted = logs.filter { !$0.note.isEmpty }.sorted { $0.day > $1.day }.prefix(5)
                    if noted.isEmpty {
                        Text("Add a one-line note on any day — what you studied, or what got in the way. It makes weekly reflection easier.")
                            .foregroundStyle(.secondary)
                            .fixedSize(horizontal: false, vertical: true)
                    } else {
                        ForEach(Array(noted)) { l in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(l.day).font(.caption).foregroundStyle(.secondary)
                                Text(l.note)
                            }
                        }
                    }
                }
            }
            .padding(24)
            .readableWidth()
        }
        .toolbar {
            ToolbarItemGroup {
                Button(action: onEdit) { Label("Edit habit", systemImage: "pencil") }
                Button {
                    store.setArchived(!habit.archived, habit: habit.id)
                } label: {
                    Label(habit.archived ? "Unarchive" : "Archive", systemImage: "archivebox")
                }
                .help("Archiving pauses a habit without deleting its history")
                Button(role: .destructive) { confirmDelete = true } label: { Label("Delete", systemImage: "trash") }
            }
        }
        .confirmationDialog("Delete “\(habit.name)” and its history?", isPresented: $confirmDelete) {
            Button("Delete", role: .destructive) {
                store.deleteHabit(id: habit.id)
                router.habitSelection = nil
                ReminderService.reschedule(habits: store.data.habits, globallyEnabled: store.preferences.remindersEnabled)
            }
        } message: {
            Text("If you just want a break, Archive keeps the history.")
        }
        .onChange(of: habit.id) { _, _ in selectedDay = DayKey.today; month = Date() }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 6) {
            Label(habit.kind.label, systemImage: habit.kind.systemImage).font(.caption).foregroundStyle(.secondary)
            Text(habit.name).font(.largeTitle.bold())
            if let plan = habit.intentionSentence {
                Label(plan, systemImage: "mappin.and.ellipse").foregroundStyle(.secondary)
            } else {
                Button("Add a when-and-where plan") { onEdit() }.buttonStyle(.link)
            }
            HStack(spacing: 8) {
                Chip(text: "Target: \(habit.format(habit.target))", systemImage: "target")
                if habit.unit != .done {
                    Chip(text: "Small version: \(habit.format(habit.minimum))", systemImage: "leaf")
                }
                Chip(text: weekdayText, systemImage: "calendar")
                if habit.reminderEnabled {
                    Chip(text: String(format: "Reminder %02d:%02d", habit.reminderHour, habit.reminderMinute), systemImage: "bell")
                }
            }
            if let link = habit.linkedRef {
                Button {
                    router.open(link)
                } label: {
                    Label("Linked to: \(title(for: link))", systemImage: "link")
                }
                .buttonStyle(.link)
            }
        }
    }

    private var weekdayText: String {
        if habit.weekdays.count == 7 { return "Every day" }
        let symbols = Calendar.current.shortWeekdaySymbols
        return HabitEngine.orderedWeekdaySymbols().map(\.index).filter { habit.weekdays.contains($0) }
            .map { symbols[$0 - 1] }.joined(separator: " ")
    }

    private func title(for ref: ItemRef) -> String {
        switch ref.kind {
        case .topic: library.topic(ref.id)?.topic.officialText ?? ref.id
        case .paper: library.paper(ref.id)?.title ?? ref.id
        case .question: library.question(ref.id).map { String($0.text.prefix(60)) } ?? ref.id
        case .note: library.note(ref.id)?.title ?? store.userNotes.first(where: { $0.id == ref.id })?.title ?? ref.id
        }
    }

    private var monthSwitcher: some View {
        HStack(spacing: 4) {
            Button { shiftMonth(-1) } label: { Image(systemName: "chevron.left") }
                .accessibilityLabel("Previous month")
            Text(month.formatted(.dateTime.month(.wide).year())).monospacedDigit().frame(minWidth: 120)
            Button { shiftMonth(1) } label: { Image(systemName: "chevron.right") }
                .accessibilityLabel("Next month")
        }
        .buttonStyle(.borderless)
    }

    private func shiftMonth(_ by: Int) {
        month = Calendar.current.date(byAdding: .month, value: by, to: month) ?? month
    }

    private func legend(_ icon: String, _ color: Color, _ text: String) -> some View {
        Label { Text(text) } icon: { Image(systemName: icon).foregroundStyle(color) }
    }
}

struct StatTile: View {
    let title: String
    let value: String
    let caption: String

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.caption).foregroundStyle(.secondary)
            Text(value).font(.title2.bold()).monospacedDigit()
            Text(caption).font(.caption).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.background.secondary, in: RoundedRectangle(cornerRadius: 10))
        .accessibilityElement(children: .combine)
    }
}

struct HabitCalendar: View {
    let habit: Habit
    let month: Date
    let logs: [HabitLog]
    @Binding var selectedDay: String

    var body: some View {
        let byDay = Dictionary(logs.map { ($0.day, $0) }, uniquingKeysWith: { a, _ in a })
        let cells = HabitEngine.monthGrid(containing: month)
        let columns = Array(repeating: GridItem(.flexible(), spacing: 4), count: 7)

        LazyVGrid(columns: columns, spacing: 4) {
            ForEach(HabitEngine.orderedWeekdaySymbols(), id: \.index) { d in
                Text(d.symbol).font(.caption2.weight(.semibold)).foregroundStyle(.secondary)
            }
            ForEach(Array(cells.enumerated()), id: \.offset) { _, date in
                if let date {
                    let key = DayKey.key(date)
                    let state = HabitEngine.state(for: habit, on: date, log: byDay[key])
                    Button {
                        if state != .future { selectedDay = key }
                    } label: {
                        VStack(spacing: 2) {
                            Text("\(Calendar.current.component(.day, from: date))")
                                .font(.caption.monospacedDigit())
                            HabitStateIcon(state: state).font(.caption2)
                        }
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background(selectedDay == key ? Color.accentColor.opacity(0.18) : Color.clear,
                                    in: RoundedRectangle(cornerRadius: 6))
                        .overlay(RoundedRectangle(cornerRadius: 6)
                            .strokeBorder(key == DayKey.today ? Color.accentColor : Color.clear, lineWidth: 1))
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .disabled(state == .future)
                    .accessibilityLabel("\(date.formatted(date: .long, time: .omitted)): \(state.label)")
                } else {
                    Color.clear.frame(minHeight: 36)
                }
            }
        }
    }
}

/// Log, rest-day and link editor for one day. Past days can be filled in — life happens.
struct DayEditor: View {
    @Environment(UserStore.self) private var store
    @Environment(ContentLibrary.self) private var library
    let habit: Habit
    let day: String
    @State private var note = ""
    @State private var showLinkPicker = false

    var body: some View {
        let log = store.log(for: habit.id, day: day)
        let date = DayKey.date(day) ?? Date()
        Card(title: day == DayKey.today ? "Today" : date.formatted(date: .complete, time: .omitted),
             systemImage: "square.and.pencil") {
            HStack {
                CheckInControl(habit: habit, day: day, amount: log?.amount ?? 0, isRest: log?.isRest == true)
                    .controlSize(.regular)
                Spacer()
                Toggle("Rest day", isOn: Binding(
                    get: { log?.isRest == true },
                    set: { store.setRest($0, habitId: habit.id, day: day) }
                ))
                .help("Planned rest isn’t counted against you")
            }
            TextField("One-line note (optional) — what did you cover?", text: $note)
                .textFieldStyle(.roundedBorder)
                .onSubmit(saveNote)
                .onChange(of: note) { _, _ in saveNote() }

            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("Linked study items").font(.callout.weight(.semibold))
                    Spacer()
                    Button("Link item…") { showLinkPicker = true }
                        .help("Optionally connect this session to a syllabus topic, question or note")
                }
                let refs = log?.linkedRefs ?? []
                if refs.isEmpty {
                    Text("Optional. Linking what you covered makes progress easier to see later.")
                        .font(.caption).foregroundStyle(.secondary)
                } else {
                    ForEach(refs) { ref in
                        HStack {
                            Label(LinkPicker.title(for: ref, library: library, store: store), systemImage: icon(ref.kind))
                                .lineLimit(1)
                            Spacer()
                            Button { store.unlink(ref, fromHabit: habit.id, day: day) } label: { Image(systemName: "xmark.circle") }
                                .buttonStyle(.borderless)
                                .accessibilityLabel("Remove link")
                        }
                    }
                }
            }
        }
        .onAppear { note = log?.note ?? "" }
        .onChange(of: day) { _, newDay in note = store.log(for: habit.id, day: newDay)?.note ?? "" }
        .onChange(of: habit.id) { _, _ in note = store.log(for: habit.id, day: day)?.note ?? "" }
        .sheet(isPresented: $showLinkPicker) {
            LinkPicker { ref in store.link(ref, toHabit: habit.id, day: day) }
        }
    }

    private func saveNote() {
        let current = store.log(for: habit.id, day: day)?.note ?? ""
        guard current != note else { return }
        store.updateLog(habitId: habit.id, day: day) { $0.note = note }
    }

    private func icon(_ k: ItemKind) -> String {
        switch k {
        case .topic, .paper: "list.bullet.rectangle"
        case .question: "questionmark.square.dashed"
        case .note: "book.closed"
        }
    }
}

/// Quick searchable picker for linking a habit (or a day's log) to a study item. Recents appear first.
struct LinkPicker: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    let onPick: (ItemRef) -> Void
    @State private var query = ""

    var body: some View {
        let recents = store.data.recent.prefix(6)
        let topics = query.isEmpty ? [] : Array(library.search(topics: query).prefix(12))
        let notes = query.isEmpty ? [] : Array((library.notes + store.userNotes).filter { ContentLibrary.matches($0, query: query) }.prefix(8))
        let questions = query.isEmpty ? [] : Array(library.questions.filter { ContentLibrary.matches($0, query: query) }.prefix(8))

        VStack(alignment: .leading, spacing: 0) {
            TextField("Search syllabus, notes, questions", text: $query)
                .textFieldStyle(.roundedBorder)
                .padding()
            List {
                if query.isEmpty {
                    Section("Recently viewed") {
                        if recents.isEmpty { Text("Nothing yet — search above.").foregroundStyle(.secondary) }
                        ForEach(Array(recents), id: \.ref) { r in pickRow(r.ref, r.title) }
                    }
                    Section("Papers") {
                        ForEach(library.papers) { p in pickRow(ItemRef(kind: .paper, id: p.id), p.title) }
                    }
                } else {
                    if !topics.isEmpty {
                        Section("Syllabus") { ForEach(topics) { t in pickRow(ItemRef(kind: .topic, id: t.id), t.topic.officialText) } }
                    }
                    if !notes.isEmpty {
                        Section("Notes") { ForEach(notes) { n in pickRow(ItemRef(kind: .note, id: n.id), n.title) } }
                    }
                    if !questions.isEmpty {
                        Section("Questions") { ForEach(questions) { q in pickRow(ItemRef(kind: .question, id: q.id), String(q.text.prefix(90))) } }
                    }
                }
            }
            HStack {
                Spacer()
                Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
            }
            .padding()
        }
        .frame(width: 520, height: 520)
    }

    private func pickRow(_ ref: ItemRef, _ title: String) -> some View {
        Button {
            onPick(ref)
            dismiss()
        } label: {
            Text(title).lineLimit(2).frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    @MainActor
    static func title(for ref: ItemRef, library: ContentLibrary, store: UserStore) -> String {
        switch ref.kind {
        case .topic: library.topic(ref.id)?.topic.officialText ?? "Removed topic"
        case .paper: library.paper(ref.id)?.title ?? "Removed paper"
        case .question: library.question(ref.id).map { String($0.text.prefix(70)) } ?? "Removed question"
        case .note: library.note(ref.id)?.title ?? store.userNotes.first(where: { $0.id == ref.id })?.title ?? "Removed note"
        }
    }
}
