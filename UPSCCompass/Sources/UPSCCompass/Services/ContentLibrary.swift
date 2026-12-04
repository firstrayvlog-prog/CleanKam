import Foundation
import Observation

enum PackOrigin: String, Sendable {
    case bundled, imported
}

struct LoadedPack: Identifiable, Hashable, Sendable {
    var id: String
    var title: String
    var description: String?
    var origin: PackOrigin
    var fileURL: URL
    var source: SourceInfo?
    var paperCount: Int
    var topicCount: Int
    var questionCount: Int
    var noteCount: Int
    var warnings: [String]
}

enum ResourceLocator {
    /// Folder of bundled JSON content packs shipped inside the app.
    static var bundledContentDirectory: URL? {
        #if SWIFT_PACKAGE
        return Bundle.module.url(forResource: "Content", withExtension: nil)
        #else
        return Bundle.main.url(forResource: "Content", withExtension: nil)
        #endif
    }

    /// ~/Library/Application Support/UPSCCompass
    static var appSupportDirectory: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Library/Application Support")
        let dir = base.appendingPathComponent("UPSCCompass", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    static var importedContentDirectory: URL {
        let dir = appSupportDirectory.appendingPathComponent("ImportedContent", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }
}

/// Read-only content: syllabus, questions and notes, loaded from bundled packs plus any packs the user imported.
/// Content is kept completely separate from the UI and from user progress, so datasets can be replaced freely.
@MainActor
@Observable
final class ContentLibrary {
    private(set) var papers: [SyllabusPaper] = []
    private(set) var questions: [Question] = []
    private(set) var notes: [StudyNote] = []
    private(set) var packs: [LoadedPack] = []
    private(set) var loadIssues: [String] = []

    private(set) var topicIndex: [String: TopicRef] = [:]
    private(set) var orderedTopics: [TopicRef] = []
    private var questionIndex: [String: Question] = [:]
    private var noteIndex: [String: StudyNote] = [:]

    private let bundledDirectory: URL?
    private let importedDirectory: URL?

    init(bundledDirectory: URL? = ResourceLocator.bundledContentDirectory,
         importedDirectory: URL? = ResourceLocator.importedContentDirectory) {
        self.bundledDirectory = bundledDirectory
        self.importedDirectory = importedDirectory
        reload()
    }

    // MARK: Loading

    func reload() {
        var issues: [String] = []
        var loaded: [(LoadedPack, ContentPack)] = []

        if let bundledDirectory {
            loaded += Self.loadPacks(in: bundledDirectory, origin: .bundled, issues: &issues)
        } else {
            issues.append("Bundled content folder was not found. The app will run, but with no syllabus or notes.")
        }
        if let importedDirectory {
            loaded += Self.loadPacks(in: importedDirectory, origin: .imported, issues: &issues)
        }

        // Later packs (imported) override earlier ones by id, so a verified import can replace sample content.
        var paperByID: [String: SyllabusPaper] = [:]
        var questionByID: [String: Question] = [:]
        var noteByID: [String: StudyNote] = [:]
        for (_, pack) in loaded {
            pack.papers?.forEach { paperByID[$0.id] = $0 }
            pack.questions?.forEach { questionByID[$0.id] = $0 }
            pack.notes?.forEach { noteByID[$0.id] = $0 }
        }

        papers = paperByID.values.sorted { ($0.order, $0.title) < ($1.order, $1.title) }
        questions = questionByID.values.sorted(by: Self.questionOrder)
        notes = noteByID.values.sorted { ($0.subject, $0.title) < ($1.subject, $1.title) }
        packs = loaded.map(\.0)
        loadIssues = issues
        rebuildIndexes()
    }

    private func rebuildIndexes() {
        var index: [String: TopicRef] = [:]
        var ordered: [TopicRef] = []
        for paper in papers {
            for section in paper.sections {
                for topic in section.topics {
                    let ref = TopicRef(topic: topic, paper: paper, section: section)
                    index[topic.id] = ref
                    ordered.append(ref)
                }
            }
        }
        topicIndex = index
        orderedTopics = ordered
        questionIndex = Dictionary(questions.map { ($0.id, $0) }, uniquingKeysWith: { _, b in b })
        noteIndex = Dictionary(notes.map { ($0.id, $0) }, uniquingKeysWith: { _, b in b })
    }

    nonisolated static func questionOrder(_ a: Question, _ b: Question) -> Bool {
        if a.origin != b.origin { return a.origin == .pyq }
        if (a.year ?? 0) != (b.year ?? 0) { return (a.year ?? 0) > (b.year ?? 0) }
        if a.paperCode != b.paperCode { return a.paperCode < b.paperCode }
        return (a.questionNumber ?? Int.max, a.id) < (b.questionNumber ?? Int.max, b.id)
    }

    nonisolated static func loadPacks(in directory: URL, origin: PackOrigin, issues: inout [String]) -> [(LoadedPack, ContentPack)] {
        let files = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)) ?? []
        var result: [(LoadedPack, ContentPack)] = []
        for file in files.filter({ $0.pathExtension.lowercased() == "json" }).sorted(by: { $0.lastPathComponent < $1.lastPathComponent }) {
            do {
                let data = try Data(contentsOf: file)
                let raw = try JSONDecoder().decode(ContentPack.self, from: data)
                let validated = ContentValidator.sanitize(raw, origin: origin)
                let pack = validated.pack
                let loadedPack = LoadedPack(
                    id: pack.packId,
                    title: pack.title,
                    description: pack.description,
                    origin: origin,
                    fileURL: file,
                    source: pack.source,
                    paperCount: pack.papers?.count ?? 0,
                    topicCount: pack.papers?.reduce(0) { $0 + $1.sections.reduce(0) { $0 + $1.topics.count } } ?? 0,
                    questionCount: pack.questions?.count ?? 0,
                    noteCount: pack.notes?.count ?? 0,
                    warnings: validated.warnings
                )
                result.append((loadedPack, pack))
                issues += validated.warnings.map { "\(file.lastPathComponent): \($0)" }
            } catch {
                issues.append("\(file.lastPathComponent) could not be read: \(ContentValidator.describe(error))")
            }
        }
        return result
    }

    // MARK: Lookup

    func topic(_ id: String) -> TopicRef? { topicIndex[id] }
    func question(_ id: String) -> Question? { questionIndex[id] }
    func note(_ id: String) -> StudyNote? { noteIndex[id] }
    func paper(_ id: String) -> SyllabusPaper? { papers.first { $0.id == id } }
    func paper(code: String) -> SyllabusPaper? { papers.first { $0.code == code } }

    func papers(in stage: ExamStage) -> [SyllabusPaper] { papers.filter { $0.stage == stage } }

    func topics(in paper: SyllabusPaper) -> [TopicRef] { orderedTopics.filter { $0.paper.id == paper.id } }

    func questions(forTopic id: String) -> [Question] {
        questions.filter { $0.topicIds?.contains(id) == true }
    }

    func notes(forTopic id: String) -> [StudyNote] {
        var result = notes.filter { $0.topicIds?.contains(id) == true }
        if let explicit = topicIndex[id]?.topic.relatedNoteIds {
            for nid in explicit where !result.contains(where: { $0.id == nid }) {
                if let n = noteIndex[nid] { result.append(n) }
            }
        }
        return result
    }

    var pyqs: [Question] { questions.filter { $0.origin == .pyq } }
    var practiceQuestions: [Question] { questions.filter { $0.origin == .generatedPractice } }

    var subjects: [String] { Array(Set(questions.map(\.subject))).sorted() }
    var noteSubjects: [String] { Array(Set(notes.map(\.subject))).sorted() }

    /// Number of PYQs available for a given year and paper code.
    func pyqCount(year: Int, paperCode: String) -> Int {
        pyqs.filter { $0.year == year && $0.paperCode == paperCode }.count
    }

    func statusCounts() -> [ContentStatus: Int] {
        var counts: [ContentStatus: Int] = [:]
        for t in orderedTopics { counts[t.status, default: 0] += 1 }
        for q in questions { counts[q.status, default: 0] += 1 }
        for n in notes { counts[n.status, default: 0] += 1 }
        for p in papers where p.sections.isEmpty { counts[p.status, default: 0] += 1 }
        return counts
    }

    // MARK: Search

    func search(topics query: String) -> [TopicRef] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return orderedTopics }
        return orderedTopics.filter { ref in
            let t = ref.topic
            var haystack: [String] = [t.officialText, t.plainExplanation, t.preparationFocus,
                                      ref.section.title, ref.paper.title]
            if let example = t.example { haystack.append(example) }
            if let boundary = t.boundary { haystack.append(boundary) }
            haystack += t.includes ?? []
            for term in t.keyTerms ?? [] { haystack += [term.term, term.meaning] }
            return haystack.contains { $0.localizedStandardContains(q) }
        }
    }

    static func matches(_ q: Question, query: String) -> Bool {
        let query = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return true }
        var haystack: [String] = [q.text, q.subject]
        if let explanation = q.explanation { haystack.append(explanation) }
        if let guidance = q.modelAnswerGuidance { haystack.append(guidance) }
        if let year = q.year { haystack.append(String(year)) }
        haystack += q.options ?? []
        haystack += q.tags ?? []
        return haystack.contains { $0.localizedStandardContains(query) }
    }

    static func matches(_ n: StudyNote, query: String) -> Bool {
        let query = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return true }
        var haystack: [String] = [n.title, n.subject, n.summary]
        if let book = n.ncertBook { haystack.append(book) }
        if let chapter = n.chapter { haystack.append(chapter) }
        haystack += (n.keyConcepts ?? []).flatMap { [$0.title, $0.detail] }
        haystack += (n.definitions ?? []).flatMap { [$0.term, $0.meaning] }
        haystack += (n.facts ?? []).map(\.text)
        haystack += (n.revisionPoints ?? []) + (n.connections ?? [])
        return haystack.contains { $0.localizedStandardContains(query) }
    }
}
