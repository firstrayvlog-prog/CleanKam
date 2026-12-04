import SwiftUI

struct NotesView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router

    @State private var query = ""
    @State private var subject: String?
    @State private var stage: NoteStage?
    @State private var bookmarkedOnly = false
    @State private var quickRevision = false
    @State private var editing: StudyNote?

    private var allNotes: [StudyNote] { library.notes + store.userNotes }

    private var filtered: [StudyNote] {
        allNotes.filter { n in
            (subject == nil || n.subject == subject)
                && (stage == nil || store.progress(forNote: n.id).stage == stage)
                && (!bookmarkedOnly || store.isBookmarked(ItemRef(kind: .note, id: n.id)))
                && ContentLibrary.matches(n, query: query)
        }
    }

    private var subjects: [String] { Array(Set(allNotes.map(\.subject))).sorted() }

    var body: some View {
        @Bindable var router = router
        let notes = filtered
        let grouped = Dictionary(grouping: notes, by: \.subject)

        Group {
            if quickRevision {
                QuickRevisionView(notes: notes)
            } else {
                HSplitView {
                    VStack(spacing: 0) {
                        HStack(alignment: .top, spacing: 8) {
                            Image(systemName: "flask").foregroundStyle(.orange)
                            Text("Bundled notes are original, sample summaries of selected NCERT chapters — not complete NCERT coverage. Check facts against the current NCERT edition.")
                                .font(.caption)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .padding(10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(.orange.opacity(0.08))

                        List(selection: $router.noteSelection) {
                            ForEach(grouped.keys.sorted(), id: \.self) { key in
                                Section(key) {
                                    ForEach(grouped[key] ?? []) { note in
                                        NoteRow(note: note).tag(note.id)
                                    }
                                }
                            }
                        }
                        .overlay {
                            if notes.isEmpty {
                                ContentUnavailableView {
                                    Label("No notes match", systemImage: "book.closed")
                                } description: {
                                    Text("Try clearing filters, or write your own note.")
                                } actions: {
                                    Button("New note") { startNewNote() }
                                }
                            }
                        }
                    }
                    .frame(minWidth: 300, idealWidth: 360, maxWidth: 500)

                    Group {
                        if let id = router.noteSelection, let note = allNotes.first(where: { $0.id == id }) {
                            NoteDetailView(note: note, onEdit: { editing = note })
                        } else {
                            ContentUnavailableView("Select a note", systemImage: "book.closed",
                                                   description: Text("Each note links key NCERT concepts to the UPSC syllabus, with sourced facts kept apart from study tips."))
                        }
                    }
                    .frame(minWidth: 440, maxWidth: .infinity, maxHeight: .infinity)
                }
            }
        }
        .navigationTitle("NCERT Notes")
        .navigationSubtitle("\(allNotes.filter { store.progress(forNote: $0.id).stage != .notStarted }.count) of \(allNotes.count) read")
        .searchable(text: $query, placement: .toolbar, prompt: "Search notes")
        .toolbar {
            ToolbarItemGroup {
                Picker("Subject", selection: $subject) {
                    Text("All subjects").tag(String?.none)
                    ForEach(subjects, id: \.self) { Text($0).tag(String?.some($0)) }
                }
                Picker("Progress", selection: $stage) {
                    Text("Any progress").tag(NoteStage?.none)
                    ForEach(NoteStage.allCases) { Text($0.label).tag(NoteStage?.some($0)) }
                }
                Toggle(isOn: $bookmarkedOnly) {
                    Label("Bookmarked", systemImage: bookmarkedOnly ? "bookmark.fill" : "bookmark")
                }
                Toggle(isOn: $quickRevision) {
                    Label("Quick revision", systemImage: "bolt")
                }
                .help("Show only the revision points of the filtered notes")
                .keyboardShortcut("r", modifiers: [.command, .shift])
                Button { startNewNote() } label: { Label("New note", systemImage: "square.and.pencil") }
                    .help("Write your own note")
            }
        }
        .sheet(item: $editing) { note in
            NoteEditorView(note: note) { saved in
                store.saveUserNote(saved)
                router.noteSelection = saved.id
            }
        }
        .onChange(of: router.showNewNote) { _, show in
            if show {
                startNewNote()
                router.showNewNote = false
            }
        }
        .onAppear {
            if router.showNewNote {
                startNewNote()
                router.showNewNote = false
            }
        }
    }

    private func startNewNote() {
        editing = StudyNote(id: "user-\(UUID().uuidString)", subject: subject ?? "My notes", title: "",
                            summary: "", status: .userCreated)
    }
}

struct NoteRow: View {
    @Environment(UserStore.self) private var store
    let note: StudyNote

    var body: some View {
        let p = store.progress(forNote: note.id)
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: p.stage.systemImage)
                .foregroundStyle(p.stage == .notStarted ? Color.secondary : Color.green)
                .accessibilityLabel(p.stage.label)
            VStack(alignment: .leading, spacing: 2) {
                Text(note.title.isEmpty ? "Untitled" : note.title).lineLimit(2)
                if let line = note.bookLine {
                    Text(line).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            StatusBadge(status: note.status, compact: true)
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .combine)
    }
}

struct NoteDetailView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    let note: StudyNote
    let onEdit: () -> Void
    @State private var confirmDelete = false

    var body: some View {
        let ref = ItemRef(kind: .note, id: note.id)
        let progress = store.progress(forNote: note.id)
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(note.subject).font(.caption).foregroundStyle(.secondary)
                    Text(note.title.isEmpty ? "Untitled" : note.title).font(.largeTitle.bold())
                    if let line = note.bookLine { Text(line).foregroundStyle(.secondary) }
                    HStack(spacing: 8) {
                        StatusBadge(status: note.status)
                        if let m = note.readingMinutes { Chip(text: "\(m) min read", systemImage: "clock") }
                    }
                }

                DetailSection(title: "Summary", systemImage: "text.alignleft") {
                    Text(note.summary).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                }

                if let concepts = note.keyConcepts, !concepts.isEmpty {
                    DetailSection(title: "Key concepts", systemImage: "lightbulb") {
                        VStack(alignment: .leading, spacing: 10) {
                            ForEach(concepts) { c in
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(c.title).font(.body.weight(.semibold))
                                    Text(c.detail).fixedSize(horizontal: false, vertical: true)
                                }
                                .textSelection(.enabled)
                            }
                        }
                    }
                }

                if let defs = note.definitions, !defs.isEmpty {
                    DetailSection(title: "Definitions", systemImage: "character.book.closed") {
                        VStack(alignment: .leading, spacing: 8) {
                            ForEach(defs) { d in
                                (Text(d.term).bold() + Text(" — ") + Text(d.meaning))
                                    .textSelection(.enabled)
                                    .fixedSize(horizontal: false, vertical: true)
                            }
                        }
                    }
                }

                if let facts = note.facts, !facts.isEmpty {
                    DetailSection(title: "Sourced facts", systemImage: "checkmark.seal") {
                        VStack(alignment: .leading, spacing: 8) {
                            ForEach(facts) { f in
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(f.text).fixedSize(horizontal: false, vertical: true)
                                    Text("Check: \(f.source)").font(.caption).foregroundStyle(.secondary)
                                }
                                .textSelection(.enabled)
                            }
                        }
                    }
                }

                if let links = note.connections, !links.isEmpty {
                    DetailSection(title: "Connections across the syllabus", systemImage: "point.3.connected.trianglepath.dotted") {
                        BulletList(items: links)
                    }
                }

                if let tips = note.studyGuidance, !tips.isEmpty {
                    DetailSection(title: "Study guidance (editorial)", systemImage: "graduationcap") {
                        BulletList(items: tips)
                        Text("Advice from the app’s authors, not sourced fact.").font(.caption).foregroundStyle(.secondary)
                    }
                }

                if let points = note.revisionPoints, !points.isEmpty {
                    DetailSection(title: "Quick revision", systemImage: "bolt") {
                        BulletList(items: points, symbol: "checkmark")
                    }
                }

                if let ids = note.topicIds, !ids.isEmpty {
                    DetailSection(title: "Syllabus links", systemImage: "list.bullet.rectangle") {
                        ForEach(ids, id: \.self) { id in
                            if let t = library.topic(id) {
                                Button { router.open(ItemRef(kind: .topic, id: id)) } label: {
                                    Label("\(t.paper.title): \(t.topic.officialText)", systemImage: "arrow.up.right.square")
                                        .multilineTextAlignment(.leading)
                                }
                                .buttonStyle(.link)
                            }
                        }
                    }
                }

                if let source = note.source {
                    DetailSection(title: "Based on", systemImage: "doc.text") {
                        Text(source.citation).textSelection(.enabled)
                        if let n = source.note { Text(n).font(.callout).foregroundStyle(.secondary) }
                    }
                }

                Divider()

                DetailSection(title: "Your progress", systemImage: "flag") {
                    Picker("Progress", selection: Binding(
                        get: { progress.stage },
                        set: { store.setNoteStage($0, forNote: note.id) }
                    )) {
                        ForEach(NoteStage.allCases) { Label($0.label, systemImage: $0.systemImage).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()
                    .frame(maxWidth: 380)
                    HStack {
                        Button("Mark revised today") { store.setNoteStage(.revised, forNote: note.id) }
                        if let last = progress.lastReviewed {
                            Text("Last reviewed \(last.relativeDescription) · \(progress.reviewCount) review\(progress.reviewCount == 1 ? "" : "s")")
                                .font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }

                AnnotationEditor(ref: ref)
            }
            .padding(24)
            .readableWidth()
        }
        .toolbar {
            ToolbarItemGroup {
                if note.status == .userCreated {
                    Button(action: onEdit) { Label("Edit", systemImage: "pencil") }
                    Button(role: .destructive) { confirmDelete = true } label: { Label("Delete", systemImage: "trash") }
                }
                BookmarkButton(ref: ref)
            }
        }
        .confirmationDialog("Delete this note?", isPresented: $confirmDelete) {
            Button("Delete", role: .destructive) {
                store.deleteUserNote(id: note.id)
                router.noteSelection = nil
            }
        } message: {
            Text("This removes your note from this Mac. It can’t be undone unless you have a backup.")
        }
        .onAppear { store.noteVisit(ref, title: note.title) }
    }
}

struct QuickRevisionView: View {
    @Environment(UserStore.self) private var store
    let notes: [StudyNote]

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 18) {
                Text("Quick revision").font(.largeTitle.bold())
                Text("Revision points from \(notes.count) note\(notes.count == 1 ? "" : "s"). Tick a note as revised when you can recall its points without looking.")
                    .foregroundStyle(.secondary)
                ForEach(notes) { note in
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(note.title).font(.headline)
                            StatusBadge(status: note.status, compact: true)
                            Spacer()
                            let revised = store.progress(forNote: note.id).stage == .revised
                            Button(revised ? "Revised" : "Mark revised") {
                                store.setNoteStage(.revised, forNote: note.id)
                            }
                            .disabled(revised)
                        }
                        BulletList(items: note.revisionPoints?.isEmpty == false ? note.revisionPoints! : [note.summary], symbol: "checkmark")
                    }
                    .padding(14)
                    .background(.background.secondary, in: RoundedRectangle(cornerRadius: 10))
                }
            }
            .padding(24)
            .readableWidth()
        }
    }
}

struct NoteEditorView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(ContentLibrary.self) private var library
    @State var note: StudyNote
    let onSave: (StudyNote) -> Void
    @State private var pointsText = ""
    @State private var topicID: String?

    init(note: StudyNote, onSave: @escaping (StudyNote) -> Void) {
        _note = State(initialValue: note)
        self.onSave = onSave
        _pointsText = State(initialValue: (note.revisionPoints ?? []).joined(separator: "\n"))
        _topicID = State(initialValue: note.topicIds?.first)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Form {
                TextField("Title", text: $note.title)
                TextField("Subject", text: $note.subject)
                TextField("Book / source (optional)", text: Binding(
                    get: { note.ncertBook ?? "" },
                    set: { note.ncertBook = $0.isEmpty ? nil : $0 }
                ))
                Picker("Syllabus topic", selection: $topicID) {
                    Text("None").tag(String?.none)
                    ForEach(library.orderedTopics) { t in
                        Text("\(t.paper.code): \(t.topic.officialText)").lineLimit(1).tag(String?.some(t.id))
                    }
                }
                Section("Summary") {
                    TextEditor(text: $note.summary).frame(minHeight: 120)
                }
                Section("Revision points (one per line)") {
                    TextEditor(text: $pointsText).frame(minHeight: 100)
                }
            }
            .formStyle(.grouped)
            HStack {
                Text("Saved as ‘Your content’ on this Mac.").font(.caption).foregroundStyle(.secondary)
                Spacer()
                Button("Cancel", role: .cancel) { dismiss() }
                    .keyboardShortcut(.cancelAction)
                Button("Save") {
                    var n = note
                    n.revisionPoints = pointsText.split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
                    n.topicIds = topicID.map { [$0] }
                    n.status = .userCreated
                    if n.title.trimmingCharacters(in: .whitespaces).isEmpty { n.title = "Untitled note" }
                    onSave(n)
                    dismiss()
                }
                .keyboardShortcut(.defaultAction)
            }
            .padding()
        }
        .frame(width: 560, height: 600)
    }
}
