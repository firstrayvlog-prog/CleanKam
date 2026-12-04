import SwiftUI

struct PYQSectionView: View {
    @Environment(AppRouter.self) private var router

    var body: some View {
        @Bindable var router = router
        VStack(spacing: 0) {
            Picker("View", selection: $router.pyqTab) {
                ForEach(PYQTab.allCases) { Text($0.title).tag($0) }
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            .frame(maxWidth: 360)
            .padding(.vertical, 10)
            Divider()
            switch router.pyqTab {
            case .library: QuestionLibraryView()
            case .practice: PracticeSetupView()
            case .coverage: CoverageView()
            }
        }
        .navigationTitle("PYQs & Practice")
    }
}

// MARK: - Filters shared by library and practice

enum OriginFilter: String, CaseIterable, Identifiable {
    case all, pyq, generated
    var id: String { rawValue }
    var label: String {
        switch self {
        case .all: "All questions"
        case .pyq: "UPSC PYQs only"
        case .generated: "Generated practice only"
        }
    }
    func accepts(_ q: Question) -> Bool {
        switch self {
        case .all: true
        case .pyq: q.origin == .pyq
        case .generated: q.origin == .generatedPractice
        }
    }
}

struct QuestionFilter: Equatable {
    var origin: OriginFilter = .all
    var year: Int?
    var paperCode: String?
    var subject: String?
    var type: QuestionType?
    var bookmarkedOnly = false
    var query = ""

    @MainActor
    func apply(_ questions: [Question], store: UserStore) -> [Question] {
        questions.filter { q in
            origin.accepts(q)
                && (year == nil || q.year == year)
                && (paperCode == nil || q.paperCode == paperCode)
                && (subject == nil || q.subject == subject)
                && (type == nil || q.type == type)
                && (!bookmarkedOnly || store.isBookmarked(ItemRef(kind: .question, id: q.id)))
                && ContentLibrary.matches(q, query: query)
        }
    }
}

struct QuestionFilterControls: View {
    @Environment(ContentLibrary.self) private var library
    @Binding var filter: QuestionFilter

    var body: some View {
        Picker("Source", selection: $filter.origin) {
            ForEach(OriginFilter.allCases) { Text($0.label).tag($0) }
        }
        Picker("Year", selection: $filter.year) {
            Text("Any year").tag(Int?.none)
            ForEach(PYQCoverage.years.reversed(), id: \.self) { Text(String($0)).tag(Int?.some($0)) }
        }
        Picker("Paper", selection: $filter.paperCode) {
            Text("Any paper").tag(String?.none)
            ForEach(PYQCoverage.slots) { Text($0.title).tag(String?.some($0.code)) }
        }
        Picker("Subject", selection: $filter.subject) {
            Text("Any subject").tag(String?.none)
            ForEach(library.subjects, id: \.self) { Text($0).tag(String?.some($0)) }
        }
        Picker("Type", selection: $filter.type) {
            Text("Any type").tag(QuestionType?.none)
            ForEach(QuestionType.allCases) { Text($0.label).tag(QuestionType?.some($0)) }
        }
        Toggle("Bookmarked only", isOn: $filter.bookmarkedOnly)
    }
}

// MARK: - Library

struct QuestionLibraryView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(UserStore.self) private var store
    @Environment(AppRouter.self) private var router
    @State private var filter = QuestionFilter()

    var body: some View {
        @Bindable var router = router
        let results = filter.apply(library.questions, store: store)

        HSplitView {
            VStack(spacing: 0) {
                if library.pyqs.isEmpty {
                    NoPYQBanner()
                }
                List(selection: $router.questionSelection) {
                    ForEach(results) { q in
                        QuestionRow(question: q).tag(q.id)
                    }
                }
                .overlay {
                    if results.isEmpty {
                        if filter.origin == .pyq && library.pyqs.isEmpty {
                            ContentUnavailableView {
                                Label("No verified PYQs yet", systemImage: "tray")
                            } description: {
                                Text("This build ships without UPSC question text because it could not be checked against the official papers. Import a pack with sources to fill the library.")
                            } actions: {
                                Button("Open Content & Sources") { router.section = .content }
                                Button("Show generated practice") { filter.origin = .generated }
                            }
                        } else {
                            ContentUnavailableView.search(text: filter.query)
                        }
                    }
                }
                Divider()
                Text("\(results.count) shown · \(library.pyqs.count) PYQs · \(library.practiceQuestions.count) generated")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .padding(6)
            }
            .frame(minWidth: 320, idealWidth: 400, maxWidth: 560)

            Group {
                if let id = router.questionSelection, let q = library.question(id) {
                    QuestionDetailView(question: q)
                } else {
                    ContentUnavailableView("Select a question", systemImage: "questionmark.square.dashed",
                                           description: Text("Read the question, check the answer where a key is available, and add your own notes."))
                }
            }
            .frame(minWidth: 440, maxWidth: .infinity, maxHeight: .infinity)
        }
        .searchable(text: $filter.query, placement: .toolbar, prompt: "Search questions")
        .toolbar {
            ToolbarItem {
                Menu {
                    QuestionFilterControls(filter: $filter)
                    Divider()
                    Button("Clear filters") { filter = QuestionFilter() }
                } label: {
                    Label("Filter", systemImage: filter == QuestionFilter() ? "line.3.horizontal.decrease.circle" : "line.3.horizontal.decrease.circle.fill")
                }
                .help("Filter by source, year, paper, subject and type")
            }
        }
    }
}

struct NoPYQBanner: View {
    @Environment(AppRouter.self) private var router
    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "info.circle.fill").foregroundStyle(.blue)
            VStack(alignment: .leading, spacing: 4) {
                Text("No UPSC PYQs are bundled").font(.callout.weight(.semibold))
                Text("Question text and answer keys must come from the official papers, which weren’t available to verify. Everything listed now is generated practice. Import verified PYQs for 2016–2025 from Content & Sources.")
                    .font(.caption)
                    .fixedSize(horizontal: false, vertical: true)
                Button("Import PYQs…") {
                    router.section = .content
                    router.showImporter = true
                }
                .buttonStyle(.link)
                .font(.caption)
            }
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.blue.opacity(0.08))
    }
}

struct QuestionRow: View {
    @Environment(UserStore.self) private var store
    let question: Question

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                if question.origin == .pyq {
                    Text(question.year.map { "\($0) · " } ?? "")
                        .font(.caption.weight(.semibold))
                    + Text(PYQCoverage.title(for: question.paperCode)).font(.caption.weight(.semibold))
                } else {
                    Label("Generated practice", systemImage: "wand.and.stars")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.purple)
                }
                Spacer()
                if let last = store.lastAttempt(for: question.id) {
                    attemptIcon(last)
                }
                if store.isBookmarked(ItemRef(kind: .question, id: question.id)) {
                    Image(systemName: "bookmark.fill").foregroundStyle(.tint).accessibilityLabel("Bookmarked")
                }
            }
            Text(question.text).lineLimit(3)
            HStack(spacing: 6) {
                Chip(text: question.subject)
                Chip(text: question.type.label)
            }
        }
        .padding(.vertical, 3)
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private func attemptIcon(_ a: PracticeAttempt) -> some View {
        switch a.isCorrect {
        case .some(true): Image(systemName: "checkmark.circle.fill").foregroundStyle(.green).accessibilityLabel("Last attempt correct")
        case .some(false): Image(systemName: "xmark.circle").foregroundStyle(.orange).accessibilityLabel("Last attempt incorrect")
        case .none: Image(systemName: "pencil.circle").foregroundStyle(.secondary).accessibilityLabel("Attempted")
        }
    }
}

// MARK: - Coverage

struct CoverageView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(AppRouter.self) private var router

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("PYQ coverage, 2016–2025")
                    .font(.title2.bold())
                Text("Counts of UPSC Previous Year Questions currently in your library, by year and paper. Generated practice questions are never counted here. “Typical” is the usual number of questions in that paper and is shown only as a guide.")
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)

                Grid(alignment: .center, horizontalSpacing: 6, verticalSpacing: 6) {
                    GridRow {
                        Text("Paper").font(.caption.weight(.semibold)).gridColumnAlignment(.leading)
                        ForEach(PYQCoverage.years, id: \.self) { y in
                            Text(String(y)).font(.caption.weight(.semibold)).monospacedDigit()
                        }
                    }
                    ForEach(PYQCoverage.slots) { slot in
                        GridRow {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(slot.title).font(.callout)
                                Text(slot.typicalCount.map { "Typical: \($0)" } ?? "Typical: varies")
                                    .font(.caption2).foregroundStyle(.secondary)
                            }
                            ForEach(PYQCoverage.years, id: \.self) { y in
                                CoverageCell(count: library.pyqCount(year: y, paperCode: slot.code), typical: slot.typicalCount)
                            }
                        }
                    }
                }
                .padding(12)
                .background(.background.secondary, in: RoundedRectangle(cornerRadius: 10))

                HStack(spacing: 14) {
                    legend(.red.opacity(0.18), "None yet")
                    legend(.orange.opacity(0.25), "Partial")
                    legend(.green.opacity(0.3), "Typical count reached")
                }
                .font(.caption)

                GroupBox("Why the grid may be empty") {
                    Text("UPSC publishes question papers and, after the final result, answer keys for the Preliminary examination on its website. This app only lists a question as a PYQ when it arrives with that kind of source. To fill a cell, prepare a JSON pack (a template is in Content & Sources) using verbatim text from the official paper, then import it.")
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                Button("Go to Content & Sources") { router.section = .content }
            }
            .padding(24)
        }
    }

    private func legend(_ color: Color, _ text: String) -> some View {
        HStack(spacing: 4) {
            RoundedRectangle(cornerRadius: 3).fill(color).frame(width: 14, height: 14)
            Text(text)
        }
    }
}

struct CoverageCell: View {
    let count: Int
    let typical: Int?

    var body: some View {
        Text(count == 0 ? "–" : "\(count)")
            .font(.callout.monospacedDigit())
            .frame(minWidth: 38, minHeight: 28)
            .background(color, in: RoundedRectangle(cornerRadius: 5))
            .accessibilityLabel(count == 0 ? "No questions" : "\(count) questions")
    }

    private var color: Color {
        if count == 0 { return .red.opacity(0.18) }
        if let typical, count >= typical { return .green.opacity(0.3) }
        return .orange.opacity(0.25)
    }
}
