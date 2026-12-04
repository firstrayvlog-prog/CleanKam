import SwiftUI

struct SyllabusView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router

    @State private var query = ""
    @State private var stage: ExamStage?
    @State private var statusFilter: StudyStatus?
    @State private var bookmarkedOnly = false

    private var matchingTopicIDs: Set<String> {
        Set(library.search(topics: query).map(\.id))
    }

    private func topics(for paper: SyllabusPaper, matching ids: Set<String>) -> [TopicRef] {
        library.topics(in: paper).filter { ref in
            ids.contains(ref.id)
                && (statusFilter == nil || store.status(forTopic: ref.id) == statusFilter)
                && (!bookmarkedOnly || store.isBookmarked(ItemRef(kind: .topic, id: ref.id)))
        }
    }

    private var isFiltering: Bool {
        !query.trimmingCharacters(in: .whitespaces).isEmpty || statusFilter != nil || bookmarkedOnly
    }

    var body: some View {
        @Bindable var router = router
        let ids = matchingTopicIDs
        let papers = library.papers.filter { stage == nil || $0.stage == stage }

        HSplitView {
            List(selection: $router.syllabusSelection) {
                ForEach(papers) { paper in
                    let visible = topics(for: paper, matching: ids)
                    if !isFiltering || !visible.isEmpty {
                        Section {
                            PaperRow(paper: paper, topicCount: library.topics(in: paper).count)
                                .tag("paper:\(paper.id)")
                            ForEach(visible) { ref in
                                TopicRow(ref: ref)
                                    .tag(ref.id)
                            }
                        } header: {
                            Text("\(paper.stage.shortTitle) · \(paper.title)")
                        }
                    }
                }
            }
            .frame(minWidth: 300, idealWidth: 380, maxWidth: 520)
            .overlay {
                if isFiltering && papers.allSatisfy({ topics(for: $0, matching: ids).isEmpty }) {
                    ContentUnavailableView.search(text: query)
                }
            }

            Group {
                if let selection = router.syllabusSelection {
                    if selection.hasPrefix("paper:"), let paper = library.paper(String(selection.dropFirst(6))) {
                        PaperOverview(paper: paper)
                    } else if let ref = library.topic(selection) {
                        TopicDetailView(ref: ref)
                    } else {
                        ContentUnavailableView("Item not found", systemImage: "questionmark.folder",
                                               description: Text("This syllabus item may have been removed by a content update."))
                    }
                } else {
                    ContentUnavailableView {
                        Label("Choose a syllabus item", systemImage: "list.bullet.rectangle")
                    } description: {
                        Text("Pick a paper to see its overview, or a line of the syllabus to see what it means in plain language and how to prepare for it.")
                    }
                }
            }
            .frame(minWidth: 440, maxWidth: .infinity, maxHeight: .infinity)
        }
        .navigationTitle("Syllabus")
        .navigationSubtitle(subtitle)
        .searchable(text: $query, placement: .toolbar, prompt: "Search wording, terms, explanations")
        .toolbar {
            ToolbarItemGroup {
                Picker("Stage", selection: $stage) {
                    Text("All stages").tag(ExamStage?.none)
                    ForEach(ExamStage.allCases) { Text($0.shortTitle).tag(ExamStage?.some($0)) }
                }
                .help("Filter by exam stage")
                Picker("Status", selection: $statusFilter) {
                    Text("Any status").tag(StudyStatus?.none)
                    ForEach(StudyStatus.allCases) { Text($0.label).tag(StudyStatus?.some($0)) }
                }
                .help("Filter by your study status")
                Toggle(isOn: $bookmarkedOnly) {
                    Label("Bookmarked", systemImage: bookmarkedOnly ? "bookmark.fill" : "bookmark")
                }
                .help("Show only bookmarked topics")
            }
        }
    }

    private var subtitle: String {
        let all = library.orderedTopics
        let understood = all.filter { store.status(forTopic: $0.id) == .understood }.count
        return "\(understood) of \(all.count) items understood"
    }
}

struct PaperRow: View {
    let paper: SyllabusPaper
    let topicCount: Int

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "doc.richtext")
                .foregroundStyle(.secondary)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text("Paper overview").font(.callout.weight(.semibold))
                Text(details).font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            if paper.status == .gap { StatusBadge(status: .gap, compact: true) }
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .combine)
    }

    private var details: String {
        var parts: [String] = []
        if let marks = paper.marks { parts.append("\(marks) marks") }
        if paper.isQualifying { parts.append("qualifying") }
        parts.append(topicCount == 0 ? "no items yet" : "\(topicCount) items")
        return parts.joined(separator: " · ")
    }
}

struct TopicRow: View {
    @Environment(UserStore.self) private var store
    let ref: TopicRef

    var body: some View {
        let status = store.status(forTopic: ref.id)
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: status.systemImage)
                .foregroundStyle(color(status))
                .accessibilityLabel(status.label)
            VStack(alignment: .leading, spacing: 2) {
                Text(ref.topic.officialText)
                    .lineLimit(2)
                Text(ref.section.title)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer(minLength: 0)
            if store.isBookmarked(ItemRef(kind: .topic, id: ref.id)) {
                Image(systemName: "bookmark.fill")
                    .foregroundStyle(.tint)
                    .accessibilityLabel("Bookmarked")
            }
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .combine)
    }

    private func color(_ s: StudyStatus) -> Color {
        switch s {
        case .notStarted: .secondary
        case .understood: .green
        case .needsRevision: .orange
        }
    }
}
