import SwiftUI

struct DashboardView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                header

                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .top, spacing: 16) {
                        VStack(spacing: 16) { TodayCheckIn(compact: true); ResumeCard() }
                        VStack(spacing: 16) { NextStepsCard(); ProgressCard() }
                    }
                    VStack(spacing: 16) {
                        TodayCheckIn(compact: true)
                        ResumeCard()
                        NextStepsCard()
                        ProgressCard()
                    }
                }

                ContentStatusStrip()
            }
            .padding(24)
            .frame(maxWidth: 1200, alignment: .leading)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .navigationTitle("Dashboard")
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(greeting).font(.largeTitle.bold())
            Text(Date().formatted(date: .complete, time: .omitted))
                .foregroundStyle(.secondary)
        }
    }

    private var greeting: String {
        let h = Calendar.current.component(.hour, from: Date())
        switch h {
        case 4..<12: return "Good morning"
        case 12..<17: return "Good afternoon"
        default: return "Good evening"
        }
    }
}

struct ResumeCard: View {
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router

    var body: some View {
        Card(title: "Pick up where you left off", systemImage: "arrow.uturn.backward") {
            let recent = Array(store.data.recent.prefix(5))
            if recent.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Nothing opened yet. A good first step: read the Prelims GS Paper I overview.")
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                    Button("Open the syllabus") { router.section = .syllabus }
                }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(recent, id: \.ref) { item in
                        Button {
                            router.open(item.ref)
                        } label: {
                            HStack {
                                Image(systemName: icon(item.ref.kind)).frame(width: 18).foregroundStyle(.tint)
                                Text(item.title).lineLimit(1)
                                Spacer()
                                Text(item.date.relativeDescription).font(.caption).foregroundStyle(.secondary)
                            }
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private func icon(_ k: ItemKind) -> String {
        switch k {
        case .topic, .paper: "list.bullet.rectangle"
        case .question: "questionmark.square.dashed"
        case .note: "book.closed"
        }
    }
}

/// Suggests a few concrete next actions: revise what you flagged, then continue the syllabus in order.
struct NextStepsCard: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router

    var body: some View {
        let revise = library.orderedTopics.filter { store.status(forTopic: $0.id) == .needsRevision }.prefix(3)
        let next = library.orderedTopics.first { store.status(forTopic: $0.id) == .notStarted }
        let staleNotes = library.notes.filter { n in
            let p = store.progress(forNote: n.id)
            guard p.stage != .notStarted, let last = p.lastReviewed else { return false }
            return Date().timeIntervalSince(last) > 14 * 86_400
        }.prefix(2)
        let missed = Set(store.data.attempts.map(\.questionId)).filter { store.lastAttempt(for: $0)?.isCorrect == false }.count

        Card(title: "Suggested next", systemImage: "signpost.right") {
            VStack(alignment: .leading, spacing: 10) {
                if !revise.isEmpty {
                    Text("You flagged for revision").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    ForEach(Array(revise)) { t in link(t.topic.officialText, ItemRef(kind: .topic, id: t.id), "arrow.clockwise.circle") }
                }
                if !staleNotes.isEmpty {
                    Text("Notes not reviewed for two weeks").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    ForEach(Array(staleNotes)) { n in link(n.title, ItemRef(kind: .note, id: n.id), "book.closed") }
                }
                if let next {
                    Text("Continue the syllabus").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    link("\(next.paper.title): \(next.topic.officialText)", ItemRef(kind: .topic, id: next.id), "arrow.right.circle")
                }
                if missed > 0 {
                    Button {
                        router.pyqTab = .practice
                        router.section = .pyqs
                    } label: {
                        Label("Practise again: \(missed) answer\(missed == 1 ? "" : "s") to revisit", systemImage: "list.bullet.clipboard")
                    }
                    .buttonStyle(.link)
                }
                if revise.isEmpty && next == nil && staleNotes.isEmpty {
                    Text("You’ve marked every syllabus item. Use Practice and Quick revision to keep it fresh.")
                        .foregroundStyle(.secondary)
                }
            }
        }
    }

    private func link(_ title: String, _ ref: ItemRef, _ icon: String) -> some View {
        Button { router.open(ref) } label: {
            Label(title, systemImage: icon).lineLimit(2).multilineTextAlignment(.leading)
        }
        .buttonStyle(.link)
    }
}

struct ProgressCard: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store

    var body: some View {
        Card(title: "Progress", systemImage: "chart.bar.xaxis") {
            VStack(alignment: .leading, spacing: 10) {
                ForEach(ExamStage.allCases) { stage in
                    let topics = library.orderedTopics.filter { $0.paper.stage == stage }
                    if !topics.isEmpty {
                        ProgressRow(title: "\(stage.shortTitle) syllabus understood",
                                    value: topics.filter { store.status(forTopic: $0.id) == .understood }.count,
                                    total: topics.count, tint: .green)
                    }
                }
                let allNotes = library.notes + store.userNotes
                ProgressRow(title: "Notes read or revised",
                            value: allNotes.filter { store.progress(forNote: $0.id).stage != .notStarted }.count,
                            total: allNotes.count, tint: .blue)

                let weekAgo = Calendar.current.date(byAdding: .day, value: -7, to: Date()) ?? Date()
                let weekAttempts = store.data.attempts.filter { $0.date >= weekAgo }
                let checked = weekAttempts.compactMap(\.isCorrect)
                HStack {
                    Text("Questions practised this week")
                    Spacer()
                    Text(checked.isEmpty ? "\(weekAttempts.count)" : "\(weekAttempts.count) · \(checked.filter { $0 }.count)/\(checked.count) MCQs correct")
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                }
                .font(.callout)

                let habits = store.activeHabits
                if !habits.isEmpty {
                    let summaries = habits.map { HabitEngine.weekSummary(for: $0, logs: store.logs(for: $0.id)) }
                    let planned = summaries.reduce(0) { $0 + $1.plannedDays }
                    let showed = summaries.reduce(0) { $0 + $1.showedUpDays }
                    ProgressRow(title: "Habit check-ins this week", value: showed, total: planned, tint: .teal)
                }
            }
        }
    }
}

struct ContentStatusStrip: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(AppRouter.self) private var router

    var body: some View {
        let counts = library.statusCounts()
        HStack(spacing: 10) {
            Text("Content in this library:").font(.caption).foregroundStyle(.secondary)
            ForEach(ContentStatus.allCases.filter { counts[$0, default: 0] > 0 }) { s in
                HStack(spacing: 4) {
                    StatusBadge(status: s, compact: true)
                    Text("\(counts[s, default: 0])").font(.caption.monospacedDigit())
                }
            }
            Spacer()
            Button("Details") { router.section = .content }.buttonStyle(.link).font(.caption)
        }
        .padding(10)
        .background(.background.secondary, in: RoundedRectangle(cornerRadius: 8))
    }
}
