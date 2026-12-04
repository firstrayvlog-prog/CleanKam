import SwiftUI

struct QuestionDetailView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    let question: Question

    @State private var selected: Int?
    @State private var revealed = false

    var body: some View {
        let ref = ItemRef(kind: .question, id: question.id)
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                QuestionHeader(question: question)

                Text(question.text)
                    .font(.title3)
                    .textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)

                if question.isMCQ {
                    MCQOptions(question: question, selected: $selected, revealed: revealed)
                    HStack {
                        Button(revealed ? "Hide answer" : (question.hasAnswerKey ? "Check answer" : "Show explanation")) {
                            if !revealed, question.hasAnswerKey, let selected {
                                store.record(PracticeAttempt(questionId: question.id, selectedIndex: selected,
                                                             isCorrect: selected == question.correctOptionIndex))
                            }
                            revealed.toggle()
                        }
                        .keyboardShortcut(.return, modifiers: .command)
                        if question.hasAnswerKey && selected == nil && !revealed {
                            Text("Choose an option first, or reveal to just read.").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                } else {
                    if let limit = question.wordLimit {
                        Chip(text: "About \(limit) words", systemImage: "text.word.spacing")
                    }
                    Button(revealed ? "Hide guidance" : "Show answer guidance") { revealed.toggle() }
                        .keyboardShortcut(.return, modifiers: .command)
                }

                if revealed {
                    AnswerPanel(question: question, selected: selected)
                }

                if let ids = question.topicIds, !ids.isEmpty {
                    DetailSection(title: "Syllabus links", systemImage: "list.bullet.rectangle") {
                        ForEach(ids, id: \.self) { id in
                            if let t = library.topic(id) {
                                Button {
                                    router.open(ItemRef(kind: .topic, id: id))
                                } label: {
                                    Label(t.topic.officialText, systemImage: "arrow.up.right.square")
                                        .multilineTextAlignment(.leading)
                                }
                                .buttonStyle(.link)
                            }
                        }
                    }
                }

                let attempts = store.attempts(for: question.id)
                if !attempts.isEmpty {
                    DetailSection(title: "Your attempts", systemImage: "clock.arrow.circlepath") {
                        let correct = attempts.filter { $0.isCorrect == true }.count
                        let checked = attempts.filter { $0.isCorrect != nil }.count
                        Text(checked > 0 ? "\(attempts.count) attempts · \(correct) of \(checked) correct" : "\(attempts.count) attempts")
                            .foregroundStyle(.secondary)
                        if let last = attempts.last {
                            Text("Last: \(last.date.relativeDescription)").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }

                AnnotationEditor(ref: ref)
            }
            .padding(24)
            .readableWidth()
        }
        .toolbar { ToolbarItem { BookmarkButton(ref: ref) } }
        .onChange(of: question.id) { _, _ in
            selected = nil
            revealed = false
        }
        .onAppear { store.noteVisit(ref, title: String(question.text.prefix(80))) }
    }
}

struct QuestionHeader: View {
    let question: Question
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                StatusBadge(status: question.status)
                Chip(text: question.origin.label, systemImage: question.origin == .pyq ? "building.columns" : "wand.and.stars")
                if let y = question.year, question.origin == .pyq { Chip(text: String(y)) }
                Chip(text: PYQCoverage.title(for: question.paperCode))
                if let n = question.questionNumber, question.origin == .pyq { Chip(text: "Q\(n)") }
                if let m = question.marks { Chip(text: "\(m) marks") }
            }
            HStack(spacing: 6) {
                Chip(text: question.subject)
                Chip(text: question.type.label)
            }
            if question.origin == .generatedPractice {
                Text("Written for practice in this app. This is not a UPSC Previous Year Question.")
                    .font(.caption)
                    .foregroundStyle(.purple)
            } else if let source = question.source {
                Text("Source: \(source.citation)").font(.caption).foregroundStyle(.secondary).textSelection(.enabled)
            }
        }
    }
}

struct MCQOptions: View {
    let question: Question
    @Binding var selected: Int?
    let revealed: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array((question.options ?? []).enumerated()), id: \.offset) { index, option in
                Button {
                    if !revealed { selected = index }
                } label: {
                    HStack(alignment: .top, spacing: 10) {
                        Image(systemName: icon(index))
                            .foregroundStyle(tint(index))
                            .accessibilityHidden(true)
                        Text(option)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 0)
                    }
                    .padding(10)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(background(index), in: RoundedRectangle(cornerRadius: 8))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .modifier(OptionShortcut(index: index))
                .accessibilityLabel("Option \(index + 1): \(option)")
                .accessibilityValue(accessibilityValue(index))
                .accessibilityAddTraits(selected == index ? .isSelected : [])
            }
            Text("Tip: press ⌃1–⌃\(min(question.options?.count ?? 4, 9)) to choose, ⌘↩ to check.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }

    private func icon(_ i: Int) -> String {
        if revealed, let key = question.correctOptionIndex {
            if i == key { return "checkmark.circle.fill" }
            if i == selected { return "xmark.circle.fill" }
        }
        return selected == i ? "largecircle.fill.circle" : "circle"
    }

    private func tint(_ i: Int) -> Color {
        if revealed, let key = question.correctOptionIndex {
            if i == key { return .green }
            if i == selected { return .orange }
        }
        return selected == i ? .accentColor : .secondary
    }

    private func background(_ i: Int) -> Color {
        if revealed, let key = question.correctOptionIndex, i == key { return .green.opacity(0.12) }
        if revealed, i == selected, i != question.correctOptionIndex { return .orange.opacity(0.12) }
        return selected == i ? Color.accentColor.opacity(0.1) : Color.secondary.opacity(0.06)
    }

    private func accessibilityValue(_ i: Int) -> String {
        guard revealed, let key = question.correctOptionIndex else { return selected == i ? "Selected" : "" }
        if i == key { return "Correct answer" }
        if i == selected { return "Your choice, incorrect" }
        return ""
    }
}

struct AnswerPanel: View {
    let question: Question
    let selected: Int?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if question.isMCQ {
                if let key = question.correctOptionIndex, let options = question.options {
                    HStack(alignment: .firstTextBaseline) {
                        Text("Answer: \(options[key])").font(.headline)
                        if let selected {
                            Text(selected == key ? "— you got it" : "— not this time")
                                .foregroundStyle(selected == key ? .green : .orange)
                        }
                    }
                    keyProvenance
                } else {
                    Label("No verified answer key is attached to this question.", systemImage: "exclamationmark.triangle")
                        .foregroundStyle(.orange)
                }
            }

            if let explanation = question.explanation {
                DetailSection(title: "Explanation", systemImage: "text.alignleft") {
                    Text(explanation).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                    if let s = question.explanationStatus {
                        StatusBadge(status: s, compact: true)
                    }
                }
            }

            if let guidance = question.modelAnswerGuidance {
                DetailSection(title: "How to approach the answer", systemImage: "list.number") {
                    Text(guidance).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                    Text("Guidance on structure and coverage, not an official model answer. UPSC does not publish model answers for Mains.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.background.secondary, in: RoundedRectangle(cornerRadius: 10))
    }

    @ViewBuilder
    private var keyProvenance: some View {
        switch question.origin {
        case .generatedPractice:
            Text("Key written with this practice question (not an official key).").font(.caption).foregroundStyle(.secondary)
        case .pyq:
            if let s = question.answerKeySource {
                Text("Answer key source: \(s.citation)").font(.caption).foregroundStyle(.secondary)
            } else {
                Label("Unverified key — no answer-key source was provided with this question.", systemImage: "exclamationmark.triangle")
                    .font(.caption)
                    .foregroundStyle(.orange)
            }
        }
    }
}

/// Control-1…Control-9 picks an option. Control (not plain digits) so typing in “My notes” is never hijacked.
struct OptionShortcut: ViewModifier {
    let index: Int
    @ViewBuilder
    func body(content: Content) -> some View {
        if index < 9 {
            content.keyboardShortcut(KeyEquivalent(Character(String(index + 1))), modifiers: .control)
        } else {
            content
        }
    }
}
