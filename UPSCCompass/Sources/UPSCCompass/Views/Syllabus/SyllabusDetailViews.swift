import SwiftUI

struct TopicDetailView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    let ref: TopicRef

    var body: some View {
        let topic = ref.topic
        let itemRef = ItemRef(kind: .topic, id: ref.id)
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(ref.breadcrumb)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    HStack(spacing: 8) {
                        StatusBadge(status: ref.status)
                        if let source = ref.paper.source {
                            Text(source.citation).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                }

                DetailSection(title: "Official wording", systemImage: "quote.opening") {
                    Text(topic.officialText)
                        .font(.title3)
                        .textSelection(.enabled)
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(.tint.opacity(0.07), in: RoundedRectangle(cornerRadius: 8))
                        .overlay(alignment: .leading) {
                            Rectangle().fill(.tint).frame(width: 3)
                        }
                        .accessibilityLabel("Official syllabus wording: \(topic.officialText)")
                }

                DetailSection(title: "In plain words", systemImage: "text.bubble") {
                    Text(topic.plainExplanation).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                }

                DetailSection(title: "What this means for your preparation", systemImage: "target") {
                    Text(topic.preparationFocus).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                }

                if let includes = topic.includes, !includes.isEmpty {
                    DetailSection(title: "Usually includes", systemImage: "checklist") {
                        BulletList(items: includes)
                    }
                }

                if let boundary = topic.boundary {
                    DetailSection(title: "Where the boundary lies", systemImage: "square.dashed") {
                        Text(boundary).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                    }
                }

                if let example = topic.example {
                    DetailSection(title: "Example", systemImage: "lightbulb") {
                        Text(example)
                            .textSelection(.enabled)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(10)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(.yellow.opacity(0.08), in: RoundedRectangle(cornerRadius: 8))
                    }
                }

                if let terms = topic.keyTerms, !terms.isEmpty {
                    DetailSection(title: "Key terms explained", systemImage: "character.book.closed") {
                        VStack(alignment: .leading, spacing: 10) {
                            ForEach(terms) { term in
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(term.term).font(.body.weight(.semibold))
                                    Text(term.meaning).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                                }
                                .textSelection(.enabled)
                                .accessibilityElement(children: .combine)
                            }
                        }
                    }
                }

                relatedContent

                Divider()

                DetailSection(title: "Your status", systemImage: "flag") {
                    Picker("Your status", selection: Binding(
                        get: { store.status(forTopic: ref.id) },
                        set: { store.setStatus($0, forTopic: ref.id) }
                    )) {
                        ForEach(StudyStatus.allCases) { s in
                            Label(s.label, systemImage: s.systemImage).tag(s)
                        }
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()
                    .frame(maxWidth: 420)
                }

                AnnotationEditor(ref: itemRef)
            }
            .padding(24)
            .readableWidth()
        }
        .toolbar {
            ToolbarItem { BookmarkButton(ref: itemRef) }
        }
        .onAppear { store.noteVisit(itemRef, title: topic.officialText) }
        .onChange(of: ref.id) { _, _ in store.noteVisit(itemRef, title: topic.officialText) }
    }

    @ViewBuilder
    private var relatedContent: some View {
        let notes = library.notes(forTopic: ref.id)
        let questions = library.questions(forTopic: ref.id)
        if !notes.isEmpty || !questions.isEmpty {
            DetailSection(title: "Study this topic", systemImage: "arrow.triangle.branch") {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(notes) { note in
                        Button {
                            router.open(ItemRef(kind: .note, id: note.id))
                        } label: {
                            Label("Note: \(note.title)", systemImage: "book.closed")
                        }
                        .buttonStyle(.link)
                    }
                    let pyqCount = questions.filter { $0.origin == .pyq }.count
                    let genCount = questions.count - pyqCount
                    if !questions.isEmpty {
                        Button {
                            router.pyqTab = .library
                            router.questionSelection = questions.first?.id
                            router.section = .pyqs
                        } label: {
                            Label("\(pyqCount) PYQs · \(genCount) generated practice questions linked to this topic",
                                  systemImage: "questionmark.square.dashed")
                        }
                        .buttonStyle(.link)
                    }
                }
            }
        }
    }
}

struct PaperOverview: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    let paper: SyllabusPaper

    var body: some View {
        let topics = library.topics(in: paper)
        let understood = topics.filter { store.status(forTopic: $0.id) == .understood }.count
        let revise = topics.filter { store.status(forTopic: $0.id) == .needsRevision }.count
        let ref = ItemRef(kind: .paper, id: paper.id)

        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 8) {
                    Text(paper.stage.title).font(.caption).foregroundStyle(.secondary)
                    Text(paper.title).font(.largeTitle.bold())
                    HStack(spacing: 8) {
                        StatusBadge(status: paper.status)
                        if let marks = paper.marks { Chip(text: "\(marks) marks", systemImage: "number") }
                        if let h = paper.durationHours { Chip(text: "\(h.formatted()) hours", systemImage: "clock") }
                        if paper.isQualifying { Chip(text: "Qualifying", systemImage: "checkmark.shield") }
                    }
                }

                if let gap = paper.gapNote {
                    GroupBox {
                        Label {
                            VStack(alignment: .leading, spacing: 6) {
                                Text("Coverage gap").font(.headline)
                                Text(gap).fixedSize(horizontal: false, vertical: true)
                                Button("How to import verified content") { router.section = .content }
                                    .buttonStyle(.link)
                            }
                        } icon: {
                            Image(systemName: "exclamationmark.triangle").foregroundStyle(.orange)
                        }
                    }
                }

                DetailSection(title: "In plain words", systemImage: "text.bubble") {
                    Text(paper.plainSummary).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                }

                if let pre = paper.officialPreamble {
                    DetailSection(title: "Official description", systemImage: "quote.opening") {
                        Text(pre)
                            .textSelection(.enabled)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(.tint.opacity(0.07), in: RoundedRectangle(cornerRadius: 8))
                    }
                }

                if let q = paper.qualifyingNote {
                    DetailSection(title: "How it is scored", systemImage: "checkmark.shield") {
                        Text(q).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                    }
                }

                if let approach = paper.preparationApproach {
                    DetailSection(title: "Approach to preparation", systemImage: "target") {
                        Text(approach).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                    }
                }

                if !topics.isEmpty {
                    DetailSection(title: "Your progress", systemImage: "chart.bar") {
                        ProgressRow(title: "Understood", value: understood, total: topics.count, tint: .green)
                        ProgressRow(title: "Marked for revision", value: revise, total: topics.count, tint: .orange)
                    }

                    DetailSection(title: "Sections", systemImage: "list.bullet") {
                        ForEach(paper.sections) { section in
                            VStack(alignment: .leading, spacing: 4) {
                                Text(section.title).font(.body.weight(.semibold))
                                ForEach(section.topics) { t in
                                    Button {
                                        router.syllabusSelection = t.id
                                    } label: {
                                        Label(t.officialText, systemImage: store.status(forTopic: t.id).systemImage)
                                            .multilineTextAlignment(.leading)
                                    }
                                    .buttonStyle(.link)
                                }
                            }
                            .padding(.bottom, 6)
                        }
                    }
                }

                if let source = paper.source {
                    DetailSection(title: "Source", systemImage: "doc.text") {
                        Text(source.citation).textSelection(.enabled)
                        if let note = source.note { Text(note).font(.callout).foregroundStyle(.secondary) }
                        if let url = source.url, let link = URL(string: url) {
                            Link(url, destination: link).font(.callout)
                        }
                    }
                }

                AnnotationEditor(ref: ref)
            }
            .padding(24)
            .readableWidth()
        }
        .toolbar { ToolbarItem { BookmarkButton(ref: ref) } }
        .onAppear { store.noteVisit(ref, title: paper.title) }
    }
}
