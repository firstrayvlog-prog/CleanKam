import SwiftUI

enum PracticeFocus: String, CaseIterable, Identifiable {
    case all, unattempted, missed, bookmarked
    var id: String { rawValue }
    var label: String {
        switch self {
        case .all: "Any question"
        case .unattempted: "Not yet attempted"
        case .missed: "Got wrong last time"
        case .bookmarked: "Bookmarked"
        }
    }
}

struct PracticeSetupView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store

    @State private var filter = QuestionFilter()
    @State private var focus: PracticeFocus = .all
    @State private var count = 10
    @State private var shuffle = true
    @State private var session: [Question]?

    private var pool: [Question] {
        filter.apply(library.questions, store: store).filter { q in
            switch focus {
            case .all: return true
            case .unattempted: return store.lastAttempt(for: q.id) == nil
            case .missed: return store.lastAttempt(for: q.id)?.isCorrect == false
                || store.lastAttempt(for: q.id)?.selfAssessment == .needsWork
            case .bookmarked: return store.isBookmarked(ItemRef(kind: .question, id: q.id))
            }
        }
    }

    var body: some View {
        if let session {
            PracticeSessionView(questions: session) { self.session = nil }
        } else {
            setup
        }
    }

    private var setup: some View {
        let available = pool
        return ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("Practice session").font(.title2.bold())
                Text("Pick a set, answer one question at a time, then review. Results are saved so you can come back to the ones you missed.")
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)

                if library.pyqs.isEmpty {
                    Label("No UPSC PYQs are loaded yet, so sessions use generated practice questions. They are labelled as such throughout.", systemImage: "info.circle")
                        .font(.callout)
                        .foregroundStyle(.blue)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Form {
                    QuestionFilterControls(filter: $filter)
                    Picker("Focus", selection: $focus) {
                        ForEach(PracticeFocus.allCases) { Text($0.label).tag($0) }
                    }
                    Stepper("Questions: \(min(count, max(available.count, 1)))", value: $count, in: 1...100)
                    Toggle("Shuffle order", isOn: $shuffle)
                }
                .formStyle(.grouped)
                .frame(maxWidth: 560)

                HStack {
                    Button {
                        var set = shuffle ? available.shuffled() : available
                        set = Array(set.prefix(count))
                        session = set
                    } label: {
                        Label("Start \(min(count, available.count)) questions", systemImage: "play.fill")
                    }
                    .controlSize(.large)
                    .buttonStyle(.borderedProminent)
                    .disabled(available.isEmpty)
                    .keyboardShortcut(.defaultAction)
                    Text("\(available.count) match these settings").foregroundStyle(.secondary)
                }

                PracticeHistorySummary()
            }
            .padding(24)
            .readableWidth()
        }
    }
}

struct PracticeHistorySummary: View {
    @Environment(UserStore.self) private var store
    @Environment(ContentLibrary.self) private var library

    var body: some View {
        let attempts = store.data.attempts
        let checked = attempts.filter { $0.isCorrect != nil }
        let correct = checked.filter { $0.isCorrect == true }.count
        let weekAgo = Calendar.current.date(byAdding: .day, value: -7, to: Date()) ?? Date()
        let thisWeek = attempts.filter { $0.date >= weekAgo }.count
        let pyqAttempts = attempts.filter { library.question($0.questionId)?.origin == .pyq }.count

        Card(title: "Your practice so far", systemImage: "chart.bar") {
            if attempts.isEmpty {
                Text("No attempts yet. Your first session will appear here.").foregroundStyle(.secondary)
            } else {
                Grid(alignment: .leading, horizontalSpacing: 24, verticalSpacing: 6) {
                    GridRow { Text("Questions attempted"); Text("\(attempts.count)").monospacedDigit() }
                    GridRow { Text("…of which UPSC PYQs"); Text("\(pyqAttempts)").monospacedDigit() }
                    GridRow { Text("In the last 7 days"); Text("\(thisWeek)").monospacedDigit() }
                    if !checked.isEmpty {
                        GridRow {
                            Text("MCQ accuracy")
                            Text("\(Int((Double(correct) / Double(checked.count) * 100).rounded()))% (\(correct)/\(checked.count))").monospacedDigit()
                        }
                    }
                }
            }
        }
        .frame(maxWidth: 560)
    }
}

struct PracticeSessionView: View {
    @Environment(UserStore.self) private var store
    let questions: [Question]
    let onFinish: () -> Void

    @State private var index = 0
    @State private var selected: Int?
    @State private var revealed = false
    @State private var startedAt = Date()
    @State private var results: [String: PracticeAttempt] = [:]
    @State private var draft = ""
    @State private var finished = false

    var body: some View {
        if finished {
            PracticeResultsView(questions: questions, results: results, onDone: onFinish)
        } else {
            let q = questions[index]
            VStack(spacing: 0) {
                HStack {
                    Button("End session", action: { finished = true })
                    Spacer()
                    Text("Question \(index + 1) of \(questions.count)").monospacedDigit()
                    Spacer()
                    ProgressView(value: Double(index), total: Double(questions.count))
                        .frame(width: 160)
                        .accessibilityLabel("Session progress")
                }
                .padding(12)
                Divider()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        QuestionHeader(question: q)
                        Text(q.text)
                            .font(.title3)
                            .textSelection(.enabled)
                            .fixedSize(horizontal: false, vertical: true)

                        if q.isMCQ {
                            MCQOptions(question: q, selected: $selected, revealed: revealed)
                        } else {
                            DetailSection(title: "Your answer outline (optional)", systemImage: "pencil") {
                                TextEditor(text: $draft)
                                    .frame(minHeight: 140)
                                    .scrollContentBackground(.hidden)
                                    .padding(6)
                                    .background(.background.secondary, in: RoundedRectangle(cornerRadius: 8))
                                    .accessibilityLabel("Answer outline")
                                Text("\(draft.split { $0.isWhitespace }.count) words\(q.wordLimit.map { " · aim for about \($0)" } ?? "")")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                        }

                        if revealed {
                            AnswerPanel(question: q, selected: selected)
                            if !q.hasAnswerKey {
                                DetailSection(title: "How did it go?", systemImage: "hand.raised") {
                                    HStack {
                                        ForEach(SelfAssessment.allCases) { s in
                                            Button(s.label) { assess(s, question: q) }
                                                .buttonStyle(.bordered)
                                                .tint(results[q.id]?.selfAssessment == s ? .accentColor : nil)
                                        }
                                    }
                                }
                            }
                        }
                    }
                    .padding(24)
                    .readableWidth()
                }
                Divider()
                HStack {
                    Spacer()
                    if !revealed {
                        Button(q.hasAnswerKey ? "Check answer" : "Reveal guidance") { reveal(q) }
                            .keyboardShortcut(.return, modifiers: .command)
                            .buttonStyle(.borderedProminent)
                            .disabled(q.hasAnswerKey && selected == nil)
                    } else {
                        Button(index + 1 < questions.count ? "Next question" : "See results") { next() }
                            .keyboardShortcut(.return, modifiers: .command)
                            .buttonStyle(.borderedProminent)
                    }
                }
                .padding(12)
            }
        }
    }

    private func reveal(_ q: Question) {
        revealed = true
        let seconds = Int(Date().timeIntervalSince(startedAt))
        if q.hasAnswerKey {
            let attempt = PracticeAttempt(questionId: q.id, selectedIndex: selected,
                                          isCorrect: selected == q.correctOptionIndex, secondsSpent: seconds)
            results[q.id] = attempt
            store.record(attempt)
        }
    }

    private func assess(_ s: SelfAssessment, question q: Question) {
        let attempt = PracticeAttempt(questionId: q.id, selfAssessment: s, secondsSpent: Int(Date().timeIntervalSince(startedAt)))
        let isNew = results[q.id] == nil
        results[q.id] = attempt
        if isNew { store.record(attempt) }
    }

    private func next() {
        let q = questions[index]
        if results[q.id] == nil {
            // Revealed without self-assessing: still record that it was practised.
            let attempt = PracticeAttempt(questionId: q.id, secondsSpent: Int(Date().timeIntervalSince(startedAt)))
            results[q.id] = attempt
            store.record(attempt)
        }
        if index + 1 < questions.count {
            index += 1
            selected = nil
            revealed = false
            draft = ""
            startedAt = Date()
        } else {
            finished = true
        }
    }
}

struct PracticeResultsView: View {
    @Environment(AppRouter.self) private var router
    let questions: [Question]
    let results: [String: PracticeAttempt]
    let onDone: () -> Void

    var body: some View {
        let done = questions.filter { results[$0.id] != nil }
        let checked = done.compactMap { results[$0.id]?.isCorrect }
        let correct = checked.filter { $0 }.count

        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Session complete").font(.largeTitle.bold())
                Text(summary(done: done.count, checked: checked.count, correct: correct))
                    .font(.title3)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)

                ForEach(done) { q in
                    HStack(alignment: .top) {
                        Image(systemName: icon(results[q.id]))
                            .foregroundStyle(results[q.id]?.isCorrect == false ? .orange : .green)
                            .accessibilityHidden(true)
                        VStack(alignment: .leading) {
                            Text(q.text).lineLimit(2)
                            Text(q.origin == .pyq ? "\(q.year.map(String.init) ?? "") \(PYQCoverage.title(for: q.paperCode))" : "Generated practice")
                                .font(.caption).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Button("Review") { router.open(ItemRef(kind: .question, id: q.id)) }
                            .buttonStyle(.link)
                    }
                    .accessibilityElement(children: .combine)
                }

                Text("Tip: questions you missed are easy to find again — choose “Got wrong last time” as the focus for your next session.")
                    .font(.callout)
                    .foregroundStyle(.secondary)

                Button("Done", action: onDone)
                    .keyboardShortcut(.defaultAction)
                    .controlSize(.large)
            }
            .padding(24)
            .readableWidth()
        }
    }

    private func summary(done: Int, checked: Int, correct: Int) -> String {
        guard done > 0 else { return "No questions answered this time — that’s fine. Starting is the hard part." }
        var s = "You worked through \(done) question\(done == 1 ? "" : "s")."
        if checked > 0 { s += " \(correct) of \(checked) multiple-choice answers were correct." }
        if checked > 0 && correct < checked { s += " Each miss shows you exactly what to revise next." }
        return s
    }

    private func icon(_ a: PracticeAttempt?) -> String {
        switch a?.isCorrect {
        case .some(true): "checkmark.circle.fill"
        case .some(false): "xmark.circle"
        case .none: "pencil.circle"
        }
    }
}
