import SwiftUI
import AppKit
import UniformTypeIdentifiers

struct ContentSourcesView: View {
    @Environment(ContentLibrary.self) private var library
    @Environment(AppRouter.self) private var router

    @State private var importMessage: ImportMessage?
    @State private var packToRemove: LoadedPack?

    struct ImportMessage: Identifiable {
        let id = UUID()
        let title: String
        let body: String
    }

    var body: some View {
        @Bindable var router = router
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("Content & Sources").font(.largeTitle.bold())
                Text("Everything you study in this app comes from content packs — plain JSON files kept separate from the app’s design. Bundled packs ship with the app; you can import verified packs to add PYQs, notes or optional-subject syllabi.")
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)

                Card(title: "What each label means", systemImage: "tag") {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(ContentStatus.allCases) { s in
                            HStack(alignment: .top, spacing: 10) {
                                StatusBadge(status: s, compact: true).frame(width: 110, alignment: .leading)
                                Text(s.explanation).font(.callout).fixedSize(horizontal: false, vertical: true)
                            }
                        }
                    }
                }

                Card(title: "What’s included in this build", systemImage: "shippingbox") {
                    VStack(alignment: .leading, spacing: 6) {
                        includedRow("Official syllabus", "Prelims, Mains (qualifying language papers, Essay, GS I–IV) and the Personality Test, line by line with plain-language explanations. Wording is transcribed from the UPSC notification — check it against the current year’s notification.")
                        includedRow("Optional subjects", "Listed, but their detailed syllabi are a coverage gap. Import them from the official notification.")
                        includedRow("UPSC PYQs (2016–2025)", "None bundled. The data model, filters, practice mode and coverage grid are ready; import verified packs to fill them.")
                        includedRow("Generated practice", "\(library.practiceQuestions.count) original questions, clearly labelled — never presented as PYQs.")
                        includedRow("NCERT-based notes", "\(library.notes.count) original sample notes. Not exhaustive NCERT coverage.")
                    }
                }

                Card(title: "Loaded packs", systemImage: "tray.full",
                     trailing: AnyView(Button {
                         router.showImporter = true
                     } label: {
                         Label("Import pack…", systemImage: "square.and.arrow.down")
                     })) {
                    VStack(alignment: .leading, spacing: 12) {
                        ForEach(library.packs) { pack in
                            PackRow(pack: pack, onRemove: { packToRemove = pack })
                            if pack.id != library.packs.last?.id { Divider() }
                        }
                        if library.packs.isEmpty {
                            Text("No packs loaded.").foregroundStyle(.secondary)
                        }
                    }
                }

                if !library.loadIssues.isEmpty {
                    Card(title: "Checks and warnings", systemImage: "exclamationmark.triangle") {
                        BulletList(items: library.loadIssues)
                    }
                }

                Card(title: "Add verified content", systemImage: "square.and.arrow.down.on.square") {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("1. Save the template and fill it with verbatim text from the official paper (upsc.gov.in › Examinations › Previous Question Papers) and, for Prelims, the official answer key.")
                        Text("2. Give every PYQ an exam year and a source. Questions without them are rejected rather than shown as PYQs.")
                        Text("3. Import the file. It is copied to the app’s folder, checked, and merged. Records with the same id replace older ones, so you can upgrade sample content to verified content.")
                        Text("Spreadsheet users: the project’s Tools/csv_to_pack.py converts a CSV of questions into a pack.")
                            .foregroundStyle(.secondary)
                        HStack {
                            Button("Save template…") { saveTemplate() }
                            Button("Show import folder in Finder") {
                                NSWorkspace.shared.activateFileViewerSelecting([ResourceLocator.importedContentDirectory])
                            }
                            Button("Reload content") { library.reload() }
                        }
                    }
                    .fixedSize(horizontal: false, vertical: true)
                }
            }
            .padding(24)
            .readableWidth()
        }
        .navigationTitle("Content & Sources")
        .fileImporter(isPresented: $router.showImporter, allowedContentTypes: [.json], allowsMultipleSelection: true) { result in
            handleImport(result)
        }
        .alert(item: $importMessage) { msg in
            Alert(title: Text(msg.title), message: Text(msg.body))
        }
        .confirmationDialog("Remove “\(packToRemove?.title ?? "")”?", isPresented: Binding(
            get: { packToRemove != nil }, set: { if !$0 { packToRemove = nil } }
        )) {
            Button("Remove pack", role: .destructive) {
                if let p = packToRemove {
                    try? FileManager.default.removeItem(at: p.fileURL)
                    library.reload()
                }
                packToRemove = nil
            }
        } message: {
            Text("Your progress on its items is kept and will reappear if you import the pack again.")
        }
    }

    private func includedRow(_ title: String, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.callout.weight(.semibold))
            Text(detail).font(.callout).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func handleImport(_ result: Result<[URL], Error>) {
        switch result {
        case .failure(let error):
            importMessage = ImportMessage(title: "Import failed", body: error.localizedDescription)
        case .success(let urls):
            var lines: [String] = []
            let reserved = Set(library.packs.filter { $0.origin == .bundled }.map(\.id))
            for url in urls {
                do {
                    let outcome = try ContentImporter.importPack(from: url, into: ResourceLocator.importedContentDirectory, reservedIDs: reserved)
                    var line = "✓ \(outcome.packTitle): \(outcome.counts.questions) questions, \(outcome.counts.notes) notes, \(outcome.counts.papers) papers."
                    if !outcome.warnings.isEmpty {
                        line += "\n  " + outcome.warnings.prefix(5).joined(separator: "\n  ")
                        if outcome.warnings.count > 5 { line += "\n  …and \(outcome.warnings.count - 5) more (see Checks and warnings)." }
                    }
                    lines.append(line)
                } catch {
                    lines.append("✗ \(url.lastPathComponent): \(error.localizedDescription)")
                }
            }
            library.reload()
            importMessage = ImportMessage(title: "Import finished", body: lines.joined(separator: "\n\n"))
        }
    }

    private func saveTemplate() {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "pyq-pack-template.json"
        panel.allowedContentTypes = [.json]
        if panel.runModal() == .OK, let url = panel.url {
            do {
                try ContentImporter.templateJSON.write(to: url, atomically: true, encoding: .utf8)
            } catch {
                importMessage = ImportMessage(title: "Couldn’t save template", body: error.localizedDescription)
            }
        }
    }
}

struct PackRow: View {
    let pack: LoadedPack
    let onRemove: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(pack.title).font(.body.weight(.semibold))
                Chip(text: pack.origin == .bundled ? "Built in" : "Imported",
                     systemImage: pack.origin == .bundled ? "shippingbox" : "square.and.arrow.down")
                Spacer()
                if pack.origin == .imported {
                    Button("Remove", role: .destructive, action: onRemove).buttonStyle(.borderless)
                }
            }
            if let d = pack.description {
                Text(d).font(.callout).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
            }
            Text(counts).font(.caption).foregroundStyle(.secondary)
            if let s = pack.source {
                Text("Source: \(s.citation)").font(.caption).foregroundStyle(.secondary).textSelection(.enabled)
            }
            if !pack.warnings.isEmpty {
                Label("\(pack.warnings.count) warning\(pack.warnings.count == 1 ? "" : "s")", systemImage: "exclamationmark.triangle")
                    .font(.caption).foregroundStyle(.orange)
            }
        }
    }

    private var counts: String {
        var parts: [String] = []
        if pack.paperCount > 0 { parts.append("\(pack.paperCount) papers, \(pack.topicCount) syllabus items") }
        if pack.questionCount > 0 { parts.append("\(pack.questionCount) questions") }
        if pack.noteCount > 0 { parts.append("\(pack.noteCount) notes") }
        return parts.isEmpty ? "Empty pack" : parts.joined(separator: " · ")
    }
}
