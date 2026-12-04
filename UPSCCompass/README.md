# UPSC Compass

A native macOS study companion for UPSC Civil Services Examination aspirants. Offline-first, no account, no backend. Built with SwiftUI.

> Independent study aid. Not affiliated with the Union Public Service Commission, and it cannot guarantee exam results.

## What's in the app

| Section | What it does |
|---|---|
| **Dashboard** | Pick up where you left off, today's habit check-in, suggested next steps (topics you flagged, notes due for revision, questions you missed), and progress across syllabus, notes, practice and habits. |
| **Syllabus** | The official CSE syllabus by stage and paper: Prelims (GS I, CSAT), Mains (Paper A, Paper B, Essay, GS I–IV, Optional) and the Personality Test. Each of the 95 items shows the **official wording**, a **plain-language explanation**, **what it means for preparation**, what it usually includes, where the boundary lies, an example where useful, and key terms explained. Search, filter, bookmark, mark *Understood* / *Needs revision*, and keep private notes. |
| **PYQs & Practice** | Question library with filters for source, year (2016–2025), paper, subject and type; MCQ checking against answer keys; Mains answer guidance; a practice-session mode with results and history; a **coverage grid** of PYQs by year × paper. |
| **NCERT Notes** | Original exam-focused summaries, each with key concepts, definitions, **sourced facts** (each with a "check" reference) kept apart from **editorial study guidance**, syllabus links, and revision points. A **Quick revision** mode shows only the revision points. You can write your own notes. |
| **Habits** | Study habits (revision, answer writing, newspaper, PYQ practice, mock tests, focused sessions, notes review, custom) with a daily target, a "small version" for hard days, planned weekdays, a when-and-where plan, optional reminders, a monthly calendar, 4-week summaries, rest days, a daily note, links to syllabus items/notes/questions, and a weekly reflection. |
| **Content & Sources** | Every loaded content pack with its source and warnings, what each trust label means, and importing verified content. |

### Trust labels

Every item carries one: **Verified** (checked against a named primary source), **Reference** (official text transcribed — check the current notification), **Sample**, **Generated practice – not a PYQ**, **Yours**, **Coverage gap**.

## Content included vs. awaiting verified data

| Content | Status in this build |
|---|---|
| Official syllabus (Prelims, Mains qualifying, Essay, GS I–IV, Interview) | **Complete, labelled *Reference*.** Wording is transcribed from the syllabus text used in recent CSE notifications (Appendix I). It could not be checked against the live notification from the build environment, so confirm it against the current year's notification. Explanations are editorial. |
| Optional subject syllabi (48 subjects) | **Gap.** Subjects are listed; detailed syllabi are not bundled. Import yours as a pack. |
| UPSC PYQs 2016–2025 | **None bundled.** The official papers (upsc.gov.in) were not reachable from the build environment, and writing question text from memory would risk presenting invented questions as real. The data model, filters, practice mode and coverage grid are ready; import verified packs to fill them. |
| Generated practice | 25 original questions (19 MCQs, 4 Mains questions, 1 essay, 1 ethics case study) with keys/guidance. Never counted as PYQs, never given an exam year. |
| NCERT-based notes | 11 **sample** notes (Polity ×3, Economy ×2, Geography ×2, Environment ×2, Art & Culture, Society). Original summaries; no textbook passages reproduced. Not exhaustive NCERT coverage. |

## Build and run

Requirements: macOS 14 Sonoma or later, Xcode 16 or later (Swift 5.10+).

**Quickest — Swift Package Manager:**

```bash
cd UPSCCompass
swift run
```

Or open `Package.swift` in Xcode and press ⌘R. Run the tests with `swift test` or ⌘U.

When run as a bare executable (`swift run`), there is no app bundle, so **reminders are disabled** (macOS notifications require a bundle). Everything else works.

**Full .app bundle (enables reminders, sandboxing):**

```bash
brew install xcodegen
```

```bash
cd UPSCCompass && xcodegen generate && open UPSCCompass.xcodeproj
```

Then select the *UPSCCompass* scheme, set your signing team, and Run or Archive.

**Validate content without Xcode** (works on any machine with Python 3):

```bash
python3 UPSCCompass/Tools/validate_content.py
```

## Keyboard

⌘1–⌘6 switch sections · ⌘D bookmark · ⌘↩ check answer / next · ⌃1–⌃4 choose an option · ⇧⌘N new habit · ⌥⌘N new note · ⇧⌘I import pack · ⇧⌘R quick revision · ⌘, settings.

## Data and privacy

- Your progress, habits, reflections and personal notes live in one JSON file: `~/Library/Application Support/UPSCCompass/user-data.json`. Nothing leaves the Mac.
- Settings → Data: export/restore a backup, show in Finder, erase everything.
- Imported content packs are stored in `~/Library/Application Support/UPSCCompass/ImportedContent/`.

## Adding verified content

See [Docs/CONTENT_GUIDE.md](Docs/CONTENT_GUIDE.md). In short: fill `Docs/examples/pyq_pack_template.json` (or the CSV template plus `Tools/csv_to_pack.py`) with verbatim text from the official paper and answer key, run the validator, then use **Content & Sources → Import pack…**.

## Project layout

```
UPSCCompass/
├── Package.swift                 SwiftPM manifest (app + tests)
├── project.yml                   XcodeGen spec for a signed .app
├── Sources/UPSCCompass/
│   ├── App/                      App entry, commands, router
│   ├── Models/                   Content models (syllabus, questions, notes) and user models
│   ├── Services/                 ContentLibrary, ContentValidator/Importer, UserStore, HabitEngine, ReminderService
│   ├── Views/                    Dashboard, Syllabus, PYQ, Notes, Habits, Content, Settings, shared components
│   └── Resources/Content/        Bundled JSON content packs
├── Tests/UPSCCompassTests/       Content integrity, validator rules, habit logic, persistence
├── Tools/                        validate_content.py, csv_to_pack.py
└── Docs/                         Content guide and import templates
```

Content is data, separate from the UI: adding papers, questions or notes means adding or replacing JSON packs, not changing Swift code.

## Known limitations

- **Not compiled in the authoring environment.** The code was written on Linux without a Swift/Xcode toolchain. Content was validated with the Python validator; the Swift build and tests run in the GitHub Actions macOS workflow (`.github/workflows/upsc-compass.yml`). Check that workflow's result before relying on the build.
- No verified PYQs bundled (see above). Coverage grid will show empty cells until you import.
- Syllabus wording should be re-checked against the current notification; UPSC can change it.
- Optional subject syllabi are not included.
- Reminders need the bundled .app; they don't work under `swift run`.
- No iCloud sync (by design: private and local).
- English interface only.
