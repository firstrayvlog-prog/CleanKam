import Foundation

// MARK: - Content provenance

/// How much trust a piece of content deserves. Every record shown in the app carries one of these,
/// and the UI always displays it so sample or generated material is never mistaken for verified fact.
enum ContentStatus: String, Codable, CaseIterable, Identifiable, Sendable {
    /// Checked against a named primary source (e.g. the official question paper or answer key).
    case verified
    /// Transcribed or summarised from a named official source but not independently re-checked in this build.
    case reference
    /// Illustrative sample content. Useful, but not exhaustive and not independently reviewed.
    case sample
    /// Original practice material written for this app. Never a real UPSC question.
    case generated
    /// Content the user wrote inside the app.
    case userCreated
    /// A known gap: the structure exists but verified content has not been added yet.
    case gap

    var id: String { rawValue }

    var label: String {
        switch self {
        case .verified: "Verified"
        case .reference: "Official text – check notification"
        case .sample: "Sample"
        case .generated: "Generated practice – not a PYQ"
        case .userCreated: "Your content"
        case .gap: "Coverage gap"
        }
    }

    var shortLabel: String {
        switch self {
        case .verified: "Verified"
        case .reference: "Reference"
        case .sample: "Sample"
        case .generated: "Generated"
        case .userCreated: "Yours"
        case .gap: "Gap"
        }
    }

    var explanation: String {
        switch self {
        case .verified:
            "Checked against the named primary source."
        case .reference:
            "Reproduced from an official UPSC document. Wording can change between years, so confirm against the current notification."
        case .sample:
            "Sample content to show the format and get you started. It is not exhaustive and has not been independently reviewed."
        case .generated:
            "Original practice material written for this app. It is not a UPSC Previous Year Question."
        case .userCreated:
            "Written by you. Stored only on this Mac."
        case .gap:
            "This part of the structure has no verified content yet. You can import it — see Content & Sources."
        }
    }

    var systemImage: String {
        switch self {
        case .verified: "checkmark.seal.fill"
        case .reference: "doc.text.magnifyingglass"
        case .sample: "flask"
        case .generated: "wand.and.stars"
        case .userCreated: "person.crop.circle"
        case .gap: "exclamationmark.triangle"
        }
    }
}

struct SourceInfo: Codable, Hashable, Sendable {
    var title: String
    var publisher: String?
    var url: String?
    var edition: String?
    var accessed: String?
    var note: String?

    var citation: String {
        var parts = [title]
        if let publisher { parts.append(publisher) }
        if let edition { parts.append(edition) }
        if let accessed { parts.append("accessed \(accessed)") }
        return parts.joined(separator: " · ")
    }
}

struct KeyTerm: Codable, Hashable, Sendable, Identifiable {
    var term: String
    var meaning: String
    var id: String { term }
}

// MARK: - Exam structure

enum ExamStage: String, Codable, CaseIterable, Identifiable, Sendable {
    case prelims, mains, interview
    var id: String { rawValue }
    var title: String {
        switch self {
        case .prelims: "Preliminary Examination"
        case .mains: "Main Examination"
        case .interview: "Personality Test"
        }
    }
    var shortTitle: String {
        switch self {
        case .prelims: "Prelims"
        case .mains: "Mains"
        case .interview: "Interview"
        }
    }
}

// MARK: - Syllabus

struct SyllabusPaper: Codable, Identifiable, Hashable, Sendable {
    var id: String
    var stage: ExamStage
    /// Stable code used to link questions to papers, e.g. "PRE-GS1", "MAINS-GS2".
    var code: String
    var title: String
    var order: Int
    var marks: Int?
    var durationHours: Double?
    var isQualifying: Bool
    var qualifyingNote: String?
    var officialPreamble: String?
    var plainSummary: String
    var preparationApproach: String?
    var status: ContentStatus
    var source: SourceInfo?
    var gapNote: String?
    var sections: [SyllabusSection]
}

struct SyllabusSection: Codable, Identifiable, Hashable, Sendable {
    var id: String
    var title: String
    var topics: [SyllabusTopic]
}

struct SyllabusTopic: Codable, Identifiable, Hashable, Sendable {
    var id: String
    /// The syllabus wording as published by UPSC.
    var officialText: String
    var plainExplanation: String
    var preparationFocus: String
    var includes: [String]?
    var boundary: String?
    var example: String?
    var keyTerms: [KeyTerm]?
    var relatedNoteIds: [String]?
    /// Optional per-topic override; otherwise inherits the paper's status.
    var status: ContentStatus?
}

/// A topic together with where it sits in the syllabus tree.
struct TopicRef: Identifiable, Hashable, Sendable {
    var topic: SyllabusTopic
    var paper: SyllabusPaper
    var section: SyllabusSection
    var id: String { topic.id }
    var status: ContentStatus { topic.status ?? paper.status }
    var breadcrumb: String { "\(paper.stage.shortTitle) › \(paper.title) › \(section.title)" }
}

// MARK: - Questions

enum QuestionOrigin: String, Codable, CaseIterable, Identifiable, Sendable {
    /// A real UPSC Previous Year Question. Must carry a source.
    case pyq
    /// Written for practice. Never shown as a PYQ.
    case generatedPractice
    var id: String { rawValue }
    var label: String {
        switch self {
        case .pyq: "UPSC PYQ"
        case .generatedPractice: "Generated practice"
        }
    }
}

enum QuestionType: String, Codable, CaseIterable, Identifiable, Sendable {
    case mcq, descriptive, essay, caseStudy
    var id: String { rawValue }
    var label: String {
        switch self {
        case .mcq: "Multiple choice"
        case .descriptive: "Descriptive"
        case .essay: "Essay"
        case .caseStudy: "Case study"
        }
    }
}

struct Question: Codable, Identifiable, Hashable, Sendable {
    var id: String
    var origin: QuestionOrigin
    var year: Int?
    var stage: ExamStage
    var paperCode: String
    var questionNumber: Int?
    var type: QuestionType
    var subject: String
    var topicIds: [String]?
    var text: String
    var options: [String]?
    var correctOptionIndex: Int?
    var answerKeySource: SourceInfo?
    var explanation: String?
    var explanationStatus: ContentStatus?
    var modelAnswerGuidance: String?
    var marks: Int?
    var wordLimit: Int?
    var status: ContentStatus
    var source: SourceInfo?
    var tags: [String]?

    var isMCQ: Bool { type == .mcq && (options?.isEmpty == false) }
    var hasAnswerKey: Bool { isMCQ && correctOptionIndex != nil }
}

// MARK: - Notes

struct ConceptPoint: Codable, Hashable, Sendable, Identifiable {
    var title: String
    var detail: String
    var id: String { title }
}

/// A fact with an explicit pointer to where it can be checked.
struct SourcedFact: Codable, Hashable, Sendable, Identifiable {
    var text: String
    var source: String
    var id: String { text }
}

struct StudyNote: Codable, Identifiable, Hashable, Sendable {
    var id: String
    var subject: String
    var title: String
    var ncertBook: String?
    var ncertClass: String?
    var chapter: String?
    var topicIds: [String]?
    var summary: String
    var keyConcepts: [ConceptPoint]?
    var definitions: [KeyTerm]?
    var facts: [SourcedFact]?
    var connections: [String]?
    /// Editorial advice — deliberately kept separate from sourced facts.
    var studyGuidance: [String]?
    var revisionPoints: [String]?
    var status: ContentStatus
    var source: SourceInfo?
    var readingMinutes: Int?

    var bookLine: String? {
        let parts = [ncertClass.map { "Class \($0)" }, ncertBook, chapter].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }
}

// MARK: - Content pack (the import/export unit)

struct ContentPack: Codable, Sendable {
    var schemaVersion: Int
    var packId: String
    var title: String
    var description: String?
    var source: SourceInfo?
    var papers: [SyllabusPaper]?
    var questions: [Question]?
    var notes: [StudyNote]?

    static let currentSchemaVersion = 1
}

// MARK: - Exam calendar constants used for coverage reporting

enum PYQCoverage {
    /// The ten most recent completed UPSC CSE exam years supported by the library.
    static let years: [Int] = Array(2016...2025)

    struct PaperSlot: Identifiable, Hashable {
        var code: String
        var title: String
        /// Number of questions in a typical paper, used only to show coverage. `nil` where it varies.
        var typicalCount: Int?
        var id: String { code }
    }

    static let slots: [PaperSlot] = [
        .init(code: "PRE-GS1", title: "Prelims GS Paper I", typicalCount: 100),
        .init(code: "PRE-CSAT", title: "Prelims CSAT (GS II)", typicalCount: 80),
        .init(code: "MAINS-ESSAY", title: "Mains Essay", typicalCount: 8),
        .init(code: "MAINS-GS1", title: "Mains GS I", typicalCount: 20),
        .init(code: "MAINS-GS2", title: "Mains GS II", typicalCount: 20),
        .init(code: "MAINS-GS3", title: "Mains GS III", typicalCount: 20),
        .init(code: "MAINS-GS4", title: "Mains GS IV (Ethics)", typicalCount: nil),
    ]

    static func title(for code: String) -> String {
        slots.first(where: { $0.code == code })?.title ?? code
    }
}
