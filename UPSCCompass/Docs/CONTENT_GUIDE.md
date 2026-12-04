# Content guide

All study content in UPSC Compass comes from **content packs**: JSON files with this shape.

```json
{
  "schemaVersion": 1,
  "packId": "unique.id",
  "title": "Shown in Content & Sources",
  "description": "Optional",
  "source": { "title": "…", "publisher": "…", "url": "…", "edition": "…", "accessed": "YYYY-MM-DD", "note": "…" },
  "papers":    [ ... ],
  "questions": [ ... ],
  "notes":     [ ... ]
}
```

Any of `papers`, `questions`, `notes` may be omitted. Bundled packs live in `Sources/UPSCCompass/Resources/Content/`; imported packs are copied to `~/Library/Application Support/UPSCCompass/ImportedContent/`. **Records with the same `id` in a later pack replace earlier ones**, so an imported verified pack can upgrade sample content without editing the app.

## Trust labels (`status`)

| Value | Use it when |
|---|---|
| `verified` | You checked the record against a named primary source (official paper, official answer key). Requires a `source` (on the record or the pack). |
| `reference` | Transcribed from an official document but not re-checked (e.g. syllabus wording). |
| `sample` | Illustrative, not exhaustive, not independently reviewed. |
| `generated` | Original practice material. Required for `origin: "generatedPractice"`. |
| `userCreated` | Written by the user. |
| `gap` | Placeholder where content is known to be missing (add a `gapNote`). |

## Questions

| Field | Notes |
|---|---|
| `id` | Unique. Suggested: `pyq-2023-pre-gs1-q045`. |
| `origin` | `pyq` or `generatedPractice`. |
| `year` | **Required for PYQs.** Exam year. |
| `stage` | `prelims`, `mains` or `interview`. |
| `paperCode` | `PRE-GS1`, `PRE-CSAT`, `MAINS-ESSAY`, `MAINS-GS1` … `MAINS-GS4` (these feed the coverage grid). |
| `questionNumber` | As printed (use the series you transcribed from, and say which in the source). |
| `type` | `mcq`, `descriptive`, `essay`, `caseStudy`. |
| `subject`, `topicIds` | `topicIds` link to syllabus item ids (e.g. `pre.gs1.polity`); see the syllabus packs. |
| `text`, `options` | **Verbatim** from the official paper. |
| `correctOptionIndex` | 0-based. Only with an `answerKeySource` (e.g. UPSC's official Prelims key) — otherwise the app shows "unverified key". |
| `explanation`, `explanationStatus` | Your explanation and its status (usually `userCreated`). |
| `modelAnswerGuidance` | For Mains: structure/coverage guidance. UPSC does not publish model answers; don't present guidance as official. |
| `marks`, `wordLimit`, `tags`, `source`, `status` | As named. |

**Rules the app enforces on load and import** (`ContentValidator.swift`):

1. A PYQ without a year, or without a source (record or pack), is skipped.
2. A PYQ still containing template placeholder text is skipped.
3. Generated practice is always shown as `generated`, never as a PYQ.
4. `verified` without a source is downgraded.
5. Out-of-range answer keys are dropped.

## Syllabus papers

A paper has `id`, `stage`, `code`, `title`, `order` (sort position), `isQualifying`, `plainSummary`, `status`, and `sections → topics`. Each topic needs `id`, `officialText`, `plainExplanation`, `preparationFocus`, and may add `includes`, `boundary`, `example`, `keyTerms` (`term`/`meaning`) and `relatedNoteIds`.

To add your optional subject's syllabus, create a pack with a paper whose `id` is `mains-optional` (to replace the gap entry) or a new id such as `mains-optional-pubad-1`.

## Notes

`id`, `subject`, `title`, `summary`, `status` are required. Optional: `ncertBook`, `ncertClass`, `chapter`, `topicIds`, `keyConcepts` (`title`/`detail`), `definitions`, `facts` (`text` + `source` to check it against), `connections`, `studyGuidance` (editorial — kept visually separate from facts), `revisionPoints`, `readingMinutes`, `source`.

Write summaries in your own words. Don't paste textbook passages.

## Workflow for adding verified PYQs

1. Download the official question paper (and for Prelims, the official answer key, which UPSC publishes after the final result) from upsc.gov.in.
2. Either fill `Docs/examples/pyq_pack_template.json`, or fill `Docs/examples/questions_template.csv` and convert it:
   ```bash
   python3 Tools/csv_to_pack.py my.csv my-pack.json --pack-id my.pyq.2023-pre-gs1 --title "Prelims 2023 GS I" --source-title "CSE (Prelims) 2023 GS Paper I" --source-publisher "Union Public Service Commission"
   ```
3. Validate it:
   ```bash
   python3 Tools/validate_content.py my-pack.json
   ```
4. In the app: **Content & Sources → Import pack…** The import summary lists any skipped records and why.
