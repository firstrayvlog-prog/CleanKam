#!/usr/bin/env python3
"""Convert a CSV of questions into a UPSC Compass content pack (JSON).

Usage:
    python3 Tools/csv_to_pack.py questions.csv out.json \
        --pack-id my.pyq.prelims-2023 --title "Prelims 2023 GS I" \
        --source-title "CSE (Prelims) 2023 GS Paper I question paper" \
        --source-publisher "Union Public Service Commission" \
        --source-url "https://upsc.gov.in/examinations/previous-question-papers"

CSV columns (header row required; unknown columns are ignored):
    id, origin (pyq|generatedPractice), year, stage (prelims|mains), paperCode (e.g. PRE-GS1),
    questionNumber, type (mcq|descriptive|essay|caseStudy), subject, topicIds (separated by ;),
    text, optionA, optionB, optionC, optionD, answer (A-D, blank if unknown),
    answerKeySource (text), explanation, marks, wordLimit, status

Only enter question text you have copied verbatim from the official paper.
Run Tools/validate_content.py on the output before importing it.
"""
import argparse
import csv
import json
import sys


def to_int(v):
    v = (v or "").strip()
    return int(v) if v else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_path")
    ap.add_argument("out_path")
    ap.add_argument("--pack-id", required=True)
    ap.add_argument("--title", required=True)
    ap.add_argument("--source-title")
    ap.add_argument("--source-publisher")
    ap.add_argument("--source-url")
    args = ap.parse_args()

    questions = []
    with open(args.csv_path, newline="", encoding="utf-8-sig") as f:
        for i, row in enumerate(csv.DictReader(f), start=2):
            options = [row.get(k, "").strip() for k in ("optionA", "optionB", "optionC", "optionD")]
            options = [o for o in options if o]
            answer = (row.get("answer") or "").strip().upper()
            q = {
                "id": row["id"].strip(),
                "origin": (row.get("origin") or "pyq").strip(),
                "year": to_int(row.get("year")),
                "stage": (row.get("stage") or "prelims").strip(),
                "paperCode": row["paperCode"].strip(),
                "questionNumber": to_int(row.get("questionNumber")),
                "type": (row.get("type") or ("mcq" if options else "descriptive")).strip(),
                "subject": (row.get("subject") or "General").strip(),
                "topicIds": [t.strip() for t in (row.get("topicIds") or "").split(";") if t.strip()],
                "text": row["text"].strip(),
                "status": (row.get("status") or "reference").strip(),
            }
            if options:
                q["options"] = options
            if answer:
                if answer not in "ABCD" or "ABCD".index(answer) >= len(options):
                    sys.exit(f"Row {i}: answer '{answer}' does not match an option")
                q["correctOptionIndex"] = "ABCD".index(answer)
            if (row.get("answerKeySource") or "").strip():
                q["answerKeySource"] = {"title": row["answerKeySource"].strip()}
            for k in ("explanation",):
                if (row.get(k) or "").strip():
                    q[k] = row[k].strip()
            for k in ("marks", "wordLimit"):
                if to_int(row.get(k)) is not None:
                    q[k] = to_int(row.get(k))
            questions.append({k: v for k, v in q.items() if v not in (None, [], "")})

    pack = {"schemaVersion": 1, "packId": args.pack_id, "title": args.title, "questions": questions}
    if args.source_title:
        pack["source"] = {k: v for k, v in {
            "title": args.source_title, "publisher": args.source_publisher, "url": args.source_url}.items() if v}
    with open(args.out_path, "w", encoding="utf-8") as f:
        json.dump(pack, f, ensure_ascii=False, indent=2)
    print(f"Wrote {len(questions)} questions to {args.out_path}")


if __name__ == "__main__":
    main()
