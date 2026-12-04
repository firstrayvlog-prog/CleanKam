import Foundation

/// Rules that protect the honesty of the library. Applied to every pack, bundled or imported.
enum ContentValidator {
    struct Result {
        var pack: ContentPack
        var warnings: [String]
    }

    static func sanitize(_ input: ContentPack, origin: PackOrigin) -> Result {
        var pack = input
        var warnings: [String] = []

        if pack.schemaVersion > ContentPack.currentSchemaVersion {
            warnings.append("Pack uses schema version \(pack.schemaVersion); this app understands version \(ContentPack.currentSchemaVersion). Some fields may be ignored.")
        }

        if var questions = pack.questions {
            var kept: [Question] = []
            for var q in questions {
                // 1. A PYQ must say where it came from, and which year.
                if q.origin == .pyq {
                    if q.source == nil && pack.source == nil {
                        warnings.append("Skipped “\(q.id)”: marked as a PYQ but has no source. Add the official paper reference.")
                        continue
                    }
                    if q.year == nil {
                        warnings.append("Skipped “\(q.id)”: marked as a PYQ but has no exam year.")
                        continue
                    }
                    if q.text.contains("REPLACE WITH") || (q.options ?? []).contains(where: { $0.contains("REPLACE") }) {
                        warnings.append("Skipped “\(q.id)”: still contains template placeholder text.")
                        continue
                    }
                    if q.source == nil { q.source = pack.source }
                    if q.status == .generated {
                        warnings.append("“\(q.id)” is marked as a PYQ but has status ‘generated’. Treated as sample.")
                        q.status = .sample
                    }
                }
                // 2. Generated practice can never be presented as verified or as a PYQ.
                if q.origin == .generatedPractice && q.status != .generated && q.status != .userCreated {
                    q.status = .generated
                }
                // 3. "Verified" requires a source.
                if q.status == .verified && q.source == nil {
                    warnings.append("“\(q.id)” claims verified status without a source. Downgraded to sample.")
                    q.status = .sample
                }
                // 4. Answer keys must point at a real option.
                if let idx = q.correctOptionIndex {
                    let count = q.options?.count ?? 0
                    if idx < 0 || idx >= count {
                        warnings.append("“\(q.id)” has an answer index outside its options. The key was removed.")
                        q.correctOptionIndex = nil
                    }
                }
                // 5. A PYQ answer key is only shown as official when its source is given.
                if q.origin == .pyq, q.correctOptionIndex != nil, q.answerKeySource == nil {
                    warnings.append("“\(q.id)” has an answer key without an answer-key source. It will be labelled ‘unverified key’.")
                }
                kept.append(q)
            }
            questions = kept
            pack.questions = questions
        }

        if let notes = pack.notes {
            pack.notes = notes.map { n in
                var n = n
                if n.status == .verified && n.source == nil && pack.source == nil {
                    warnings.append("Note “\(n.id)” claims verified status without a source. Downgraded to sample.")
                    n.status = .sample
                }
                return n
            }
        }

        if let papers = pack.papers {
            pack.papers = papers.map { p in
                var p = p
                if p.status == .verified && p.source == nil && pack.source == nil {
                    warnings.append("Paper “\(p.id)” claims verified status without a source. Downgraded to reference.")
                    p.status = .reference
                }
                return p
            }
        }

        return Result(pack: pack, warnings: warnings)
    }

    /// Turns a decoding error into a sentence a non-programmer can act on.
    static func describe(_ error: Error) -> String {
        guard let e = error as? DecodingError else { return error.localizedDescription }
        func path(_ ctx: DecodingError.Context) -> String {
            let p = ctx.codingPath.map { $0.intValue.map { "[\($0)]" } ?? $0.stringValue }.joined(separator: ".")
            return p.isEmpty ? "top level" : p
        }
        switch e {
        case .keyNotFound(let key, let ctx): return "missing field “\(key.stringValue)” at \(path(ctx))"
        case .typeMismatch(_, let ctx): return "wrong type at \(path(ctx)) — \(ctx.debugDescription)"
        case .valueNotFound(_, let ctx): return "empty value at \(path(ctx))"
        case .dataCorrupted(let ctx): return "invalid JSON at \(path(ctx)) — \(ctx.debugDescription)"
        @unknown default: return error.localizedDescription
        }
    }
}

/// Copies a user-chosen JSON pack into the app's import folder after checking it decodes.
enum ContentImporter {
    struct Outcome {
        var packTitle: String
        var destination: URL
        var warnings: [String]
        var counts: (papers: Int, questions: Int, notes: Int)
    }

    enum ImportError: LocalizedError {
        case unreadable(String)
        case bundledIDClash(String)
        var errorDescription: String? {
            switch self {
            case .unreadable(let why): "This file isn’t a valid content pack: \(why)."
            case .bundledIDClash(let id): "The pack id “\(id)” is used by built-in content. Choose a different packId."
            }
        }
    }

    static func importPack(from url: URL, into directory: URL, reservedIDs: Set<String>) throws -> Outcome {
        let accessing = url.startAccessingSecurityScopedResource()
        defer { if accessing { url.stopAccessingSecurityScopedResource() } }

        let data: Data
        let pack: ContentPack
        do {
            data = try Data(contentsOf: url)
            pack = try JSONDecoder().decode(ContentPack.self, from: data)
        } catch {
            throw ImportError.unreadable(ContentValidator.describe(error))
        }
        if reservedIDs.contains(pack.packId) { throw ImportError.bundledIDClash(pack.packId) }

        let result = ContentValidator.sanitize(pack, origin: .imported)
        let safeName = pack.packId.map { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" || $0 == "." ? $0 : "_" }
        let destination = directory.appendingPathComponent(String(safeName)).appendingPathExtension("json")
        try data.write(to: destination, options: .atomic)
        return Outcome(
            packTitle: pack.title,
            destination: destination,
            warnings: result.warnings,
            counts: (result.pack.papers?.count ?? 0, result.pack.questions?.count ?? 0, result.pack.notes?.count ?? 0)
        )
    }

    /// A minimal, clearly-labelled template users can fill in with verified questions.
    static let templateJSON: String = """
    {
      "schemaVersion": 1,
      "packId": "my.pyq.prelims-2024",
      "title": "Prelims 2024 GS Paper I (verified by me)",
      "description": "Replace every placeholder below with verbatim text from the official UPSC question paper.",
      "source": {
        "title": "Civil Services (Preliminary) Examination 2024 – General Studies Paper I, Question Paper",
        "publisher": "Union Public Service Commission",
        "url": "https://upsc.gov.in/examinations/previous-question-papers",
        "accessed": "YYYY-MM-DD"
      },
      "questions": [
        {
          "id": "pyq-2024-pre-gs1-q001",
          "origin": "pyq",
          "year": 2024,
          "stage": "prelims",
          "paperCode": "PRE-GS1",
          "questionNumber": 1,
          "type": "mcq",
          "subject": "Polity",
          "topicIds": ["pre.gs1.polity"],
          "text": "REPLACE WITH THE VERBATIM QUESTION TEXT",
          "options": ["(a) REPLACE", "(b) REPLACE", "(c) REPLACE", "(d) REPLACE"],
          "correctOptionIndex": 0,
          "answerKeySource": {
            "title": "UPSC official answer key, CSE (Prelims) 2024, GS Paper I (Series A)",
            "publisher": "Union Public Service Commission"
          },
          "explanation": "Your own explanation, if you have one.",
          "explanationStatus": "userCreated",
          "status": "verified"
        }
      ]
    }
    """
}
