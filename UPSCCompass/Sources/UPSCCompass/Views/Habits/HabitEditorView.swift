import SwiftUI

struct HabitEditorView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(UserStore.self) private var store
    @Environment(ContentLibrary.self) private var library
    @State private var habit: Habit
    let isNew: Bool
    let onSave: (Habit) -> Void
    @State private var showLinkPicker = false
    @State private var reminderDenied = false

    init(habit: Habit, isNew: Bool, onSave: @escaping (Habit) -> Void) {
        _habit = State(initialValue: habit)
        self.isNew = isNew
        self.onSave = onSave
    }

    private var reminderTime: Binding<Date> {
        Binding(
            get: {
                Calendar.current.date(bySettingHour: habit.reminderHour, minute: habit.reminderMinute, second: 0, of: Date()) ?? Date()
            },
            set: { d in
                let c = Calendar.current.dateComponents([.hour, .minute], from: d)
                habit.reminderHour = c.hour ?? 7
                habit.reminderMinute = c.minute ?? 0
            }
        )
    }

    var body: some View {
        VStack(spacing: 0) {
            Form {
                Section {
                    TextField("Name", text: $habit.name, prompt: Text("e.g. Answer writing"))
                    Picker("Type", selection: $habit.kind) {
                        ForEach(HabitKind.allCases) { Label($0.label, systemImage: $0.systemImage).tag($0) }
                    }
                }

                Section {
                    Picker("Measure by", selection: $habit.unit) {
                        ForEach(HabitUnit.allCases) { Text($0.label).tag($0) }
                    }
                    if habit.unit == .count {
                        TextField("What are you counting?", text: $habit.countLabel, prompt: Text("answers, questions, pages…"))
                    }
                    if habit.unit != .done {
                        Stepper("Daily target: \(habit.format(habit.target))", value: $habit.target, in: 1...600, step: habit.unit == .minutes ? 5 : 1)
                        Stepper("Small version: \(habit.format(min(habit.minimum, habit.target)))", value: $habit.minimum, in: 1...max(1, habit.target), step: habit.unit == .minutes ? 5 : 1)
                    }
                } header: {
                    Text("Target")
                } footer: {
                    Text("Pick a target you could hit on an ordinary day, not your best day. The small version is what you’ll do when time or energy is short — it still counts as showing up.")
                }

                Section {
                    WeekdayPicker(selection: $habit.weekdays)
                } header: {
                    Text("Planned days")
                } footer: {
                    Text("Unplanned days are never counted against you. Leaving a day free for rest is a good idea.")
                }

                Section {
                    TextField("When", text: $habit.cue, prompt: Text("e.g. Right after breakfast"))
                    TextField("Where", text: $habit.place, prompt: Text("e.g. my study desk"))
                    if let s = habit.intentionSentence {
                        Label(s, systemImage: "mappin.and.ellipse").foregroundStyle(.secondary)
                    }
                } header: {
                    Text("Your plan")
                } footer: {
                    Text("Tying a habit to an existing routine and a fixed place gives you a clear cue to start.")
                }

                Section {
                    Toggle("Gentle reminder", isOn: $habit.reminderEnabled)
                        .disabled(!ReminderService.isAvailable)
                    if habit.reminderEnabled {
                        DatePicker("Time", selection: reminderTime, displayedComponents: .hourAndMinute)
                    }
                } header: {
                    Text("Reminder (optional)")
                } footer: {
                    if !ReminderService.isAvailable {
                        Text("Reminders need the bundled .app (built with Xcode). They’re unavailable when running with ‘swift run’.")
                    } else if reminderDenied {
                        Text("Notifications are turned off for UPSC Compass in System Settings › Notifications.")
                    } else if !store.preferences.remindersEnabled && habit.reminderEnabled {
                        Text("Saving will also turn on reminders in Settings. You can switch them all off there at any time.")
                    } else {
                        Text("Sent only on planned days. Off by default.")
                    }
                }

                Section("Link (optional)") {
                    HStack {
                        if let link = habit.linkedRef {
                            Text(LinkPicker.title(for: link, library: library, store: store)).lineLimit(1)
                            Spacer()
                            Button("Remove") { habit.linkedRef = nil }
                        } else {
                            Text("Connect to a paper, topic or note").foregroundStyle(.secondary)
                            Spacer()
                        }
                        Button("Choose…") { showLinkPicker = true }
                    }
                }
            }
            .formStyle(.grouped)

            HStack {
                Spacer()
                Button("Cancel", role: .cancel) { dismiss() }
                    .keyboardShortcut(.cancelAction)
                Button(isNew ? "Add habit" : "Save") { save() }
                    .keyboardShortcut(.defaultAction)
                    .disabled(habit.name.trimmingCharacters(in: .whitespaces).isEmpty || habit.weekdays.isEmpty)
            }
            .padding()
        }
        .frame(width: 540, height: 680)
        .sheet(isPresented: $showLinkPicker) {
            LinkPicker { ref in habit.linkedRef = ref }
        }
    }

    private func save() {
        var h = habit
        h.name = h.name.trimmingCharacters(in: .whitespaces)
        if h.unit == .count && h.countLabel.trimmingCharacters(in: .whitespaces).isEmpty { h.countLabel = "times" }
        if h.reminderEnabled && !store.preferences.remindersEnabled {
            Task {
                let granted = await ReminderService.requestAuthorization()
                store.setPreferences { $0.remindersEnabled = granted }
                ReminderService.reschedule(habits: store.data.habits, globallyEnabled: granted)
            }
        }
        onSave(h)
        dismiss()
    }
}

struct WeekdayPicker: View {
    @Binding var selection: Set<Int>

    var body: some View {
        HStack(spacing: 6) {
            ForEach(HabitEngine.orderedWeekdaySymbols(), id: \.index) { day in
                let on = selection.contains(day.index)
                Button {
                    if on { selection.remove(day.index) } else { selection.insert(day.index) }
                } label: {
                    Text(day.symbol)
                        .font(.callout.weight(.semibold))
                        .frame(width: 30, height: 30)
                        .background(on ? Color.accentColor : Color.secondary.opacity(0.12), in: Circle())
                        .foregroundStyle(on ? Color.white : Color.primary)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Calendar.current.weekdaySymbols[day.index - 1])
                .accessibilityAddTraits(on ? .isSelected : [])
            }
            Spacer()
            Menu("Presets") {
                Button("Every day") { selection = Set(1...7) }
                Button("Weekdays") { selection = [2, 3, 4, 5, 6] }
                Button("Six days, Sunday off") { selection = [2, 3, 4, 5, 6, 7] }
                Button("Three days a week") { selection = [2, 4, 6] }
            }
            .fixedSize()
        }
    }
}

struct ReflectionSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(UserStore.self) private var store
    @State private var draft = Reflection()

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Form {
                Section {
                    weekSummary
                } header: {
                    Text("This week at a glance")
                }
                Section("What worked?") {
                    TextEditor(text: $draft.whatWorked).frame(minHeight: 60)
                }
                Section("What got in the way?") {
                    TextEditor(text: $draft.whatGotInTheWay).frame(minHeight: 60)
                }
                Section {
                    TextEditor(text: $draft.adjustment).frame(minHeight: 60)
                } header: {
                    Text("One small adjustment for next week")
                } footer: {
                    Text("E.g. move answer writing to after lunch, lower the target for a busy week, or add a rest day. Adjusting the plan is progress, not failure.")
                }
                if !store.reflections.isEmpty {
                    Section("Earlier reflections") {
                        ForEach(store.reflections.prefix(5)) { r in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(r.date.formatted(date: .abbreviated, time: .omitted)).font(.caption).foregroundStyle(.secondary)
                                if !r.adjustment.isEmpty { Text("Adjustment: \(r.adjustment)") }
                                if !r.whatWorked.isEmpty { Text("Worked: \(r.whatWorked)").foregroundStyle(.secondary) }
                            }
                        }
                    }
                }
            }
            .formStyle(.grouped)
            HStack {
                Text("Private to this Mac.").font(.caption).foregroundStyle(.secondary)
                Spacer()
                Button("Cancel", role: .cancel) { dismiss() }.keyboardShortcut(.cancelAction)
                Button("Save reflection") {
                    store.saveReflection(draft)
                    dismiss()
                }
                .keyboardShortcut(.defaultAction)
                .disabled([draft.whatWorked, draft.whatGotInTheWay, draft.adjustment].allSatisfy { $0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty })
            }
            .padding()
        }
        .frame(width: 520, height: 640)
    }

    @ViewBuilder
    private var weekSummary: some View {
        if store.activeHabits.isEmpty {
            Text("No habits yet.").foregroundStyle(.secondary)
        } else {
            ForEach(store.activeHabits) { h in
                let s = HabitEngine.weekSummary(for: h, logs: store.logs(for: h.id))
                LabeledContent(h.name, value: "\(s.showedUpDays) of \(s.plannedDays) planned days")
            }
        }
    }
}
