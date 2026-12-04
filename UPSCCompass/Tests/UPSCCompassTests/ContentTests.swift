import XCTest
@testable import UPSCCompass

@MainActor
final class ContentTests: XCTestCase {
    private func bundledLibrary() -> ContentLibrary {
        ContentLibrary(bundledDirectory: ResourceLocator.bundledContentDirectory, importedDirectory: nil)
    }

    func testBundledContentLoadsCleanly() {
        let library = bundledLibrary()
        XCTAssertEqual(library.loadIssues, [], "Bundled packs should load without warnings")
        XCTAssertGreaterThanOrEqual(library.papers.count, 10)
        XCTAssertGreaterThan(library.orderedTopics.count, 60)
        XCTAssertGreaterThan(library.notes.count, 0)
        XCTAssertGreaterThan(library.practiceQuestions.count, 0)
    }

    func testNoUnverifiedPYQsAreBundled() {
        // The app must never ship invented question text presented as a real PYQ.
        XCTAssertTrue(bundledLibrary().pyqs.isEmpty)
    }

    func testEveryExamStageAndCorePaperIsPresent() {
        let codes = Set(bundledLibrary().papers.map(\.code))
        for code in ["PRE-GS1", "PRE-CSAT", "MAINS-A", "MAINS-B", "MAINS-ESSAY", "MAINS-GS1", "MAINS-GS2", "MAINS-GS3", "MAINS-GS4", "MAINS-OPT", "INTERVIEW"] {
            XCTAssertTrue(codes.contains(code), "Missing paper \(code)")
        }
    }

    func testEveryTopicIsExplained() {
        for ref in bundledLibrary().orderedTopics {
            XCTAssertFalse(ref.topic.officialText.isEmpty, ref.id)
            XCTAssertFalse(ref.topic.plainExplanation.isEmpty, ref.id)
            XCTAssertFalse(ref.topic.preparationFocus.isEmpty, ref.id)
        }
    }

    func testCrossReferencesResolve() {
        let library = bundledLibrary()
        for ref in library.orderedTopics {
            for id in ref.topic.relatedNoteIds ?? [] {
                XCTAssertNotNil(library.note(id), "Topic \(ref.id) links to missing note \(id)")
            }
        }
        for note in library.notes {
            for id in note.topicIds ?? [] { XCTAssertNotNil(library.topic(id), "Note \(note.id) links to missing topic \(id)") }
        }
        for q in library.questions {
            for id in q.topicIds ?? [] { XCTAssertNotNil(library.topic(id), "Question \(q.id) links to missing topic \(id)") }
            if let key = q.correctOptionIndex { XCTAssertLessThan(key, q.options?.count ?? 0, q.id) }
        }
    }

    func testGeneratedQuestionsAreNeverPYQs() {
        for q in bundledLibrary().practiceQuestions {
            XCTAssertEqual(q.status, .generated)
            XCTAssertNil(q.year, "Generated practice should not carry an exam year: \(q.id)")
        }
    }

    func testValidatorRejectsPYQWithoutSource() {
        let q = Question(id: "x", origin: .pyq, year: 2020, stage: .prelims, paperCode: "PRE-GS1", type: .mcq,
                         subject: "Polity", text: "t", options: ["a", "b"], correctOptionIndex: 0, status: .verified)
        let pack = ContentPack(schemaVersion: 1, packId: "t", title: "t", questions: [q])
        let result = ContentValidator.sanitize(pack, origin: .imported)
        XCTAssertEqual(result.pack.questions?.count, 0)
        XCTAssertFalse(result.warnings.isEmpty)
    }

    func testValidatorDowngradesGeneratedClaimingVerified() {
        let q = Question(id: "g", origin: .generatedPractice, stage: .prelims, paperCode: "PRE-GS1", type: .mcq,
                         subject: "Polity", text: "t", options: ["a", "b"], correctOptionIndex: 5, status: .verified)
        let pack = ContentPack(schemaVersion: 1, packId: "t", title: "t", questions: [q])
        let out = ContentValidator.sanitize(pack, origin: .imported).pack.questions!.first!
        XCTAssertEqual(out.status, .generated)
        XCTAssertNil(out.correctOptionIndex, "Out-of-range answer key must be dropped")
    }

    func testImportedPackOverridesById() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: dir) }
        // An unfilled template must be rejected…
        try Data(ContentImporter.templateJSON.utf8).write(to: dir.appendingPathComponent("template.json"))
        XCTAssertEqual(ContentLibrary(bundledDirectory: nil, importedDirectory: dir).pyqs.count, 0)
        // …while a filled-in one (test text only) is accepted and counted.
        let filled = ContentImporter.templateJSON
            .replacingOccurrences(of: "REPLACE WITH THE VERBATIM QUESTION TEXT", with: "Test question text")
            .replacingOccurrences(of: "REPLACE", with: "option")
        try Data(filled.utf8).write(to: dir.appendingPathComponent("template.json"))
        let library = ContentLibrary(bundledDirectory: ResourceLocator.bundledContentDirectory, importedDirectory: dir)
        XCTAssertEqual(library.pyqs.count, 1)
        XCTAssertEqual(library.pyqCount(year: 2024, paperCode: "PRE-GS1"), 1)
    }
}
