#!/usr/bin/env python3
"""Validate UPSC Compass content packs without needing Xcode.

Usage:
    python3 Tools/validate_content.py                      # bundled content
    python3 Tools/validate_content.py path/to/pack.json ...  # extra packs, checked together with bundled content

Checks schema shape, enum values, unique ids, cross-references, answer-key ranges,
and the honesty rules the app enforces (PYQs need a year and a source; generated
practice is never a PYQ; "verified" needs a source). Exit code 1 on any error.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUNDLED = ROOT / "Sources" / "UPSCCompass" / "Resources" / "Content"

STATUSES = {"verified", "reference", "sample", "generated", "userCreated", "gap"}
STAGES = {"prelims", "mains", "interview"}
ORIGINS = {"pyq", "generatedPractice"}
QTYPES = {"mcq", "descriptive", "essay", "caseStudy"}

errors, warnings = [], []


def err(where, msg):
    errors.append(f"{where}: {msg}")


def warn(where, msg):
    warnings.append(f"{where}: {msg}")


def require(obj, keys, where):
    for k in keys:
        if k not in obj or obj[k] in (None, ""):
            err(where, f"missing required field '{k}'")


def check_pack(path):
    where = path.name
    try:
        pack = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        err(where, f"invalid JSON: {e}")
        return None
    require(pack, ["schemaVersion", "packId", "title"], where)
    if pack.get("schemaVersion", 0) > 1:
        warn(where, "schemaVersion newer than 1")
    return pack


def main(extra):
    files = sorted(BUNDLED.glob("*.json")) + [Path(p) for p in extra]
    packs = [(f, p) for f in files if (p := check_pack(f)) is not None]

    pack_ids, topic_ids, note_ids, question_ids, paper_codes = set(), set(), set(), set(), set()
    topic_refs, note_refs = [], []
    counts = {"papers": 0, "topics": 0, "notes": 0, "pyq": 0, "generated": 0}

    for f, pack in packs:
        w = f.name
        if pack["packId"] in pack_ids:
            err(w, f"duplicate packId {pack['packId']}")
        pack_ids.add(pack["packId"])
        pack_source = pack.get("source")

        for p in pack.get("papers") or []:
            pw = f"{w} paper {p.get('id')}"
            require(p, ["id", "stage", "code", "title", "order", "plainSummary", "status"], pw)
            if "isQualifying" not in p:
                err(pw, "missing 'isQualifying'")
            if p.get("stage") not in STAGES:
                err(pw, f"bad stage {p.get('stage')}")
            if p.get("status") not in STATUSES:
                err(pw, f"bad status {p.get('status')}")
            if p.get("status") == "gap" and not p.get("gapNote"):
                warn(pw, "gap paper without gapNote")
            paper_codes.add(p.get("code"))
            counts["papers"] += 1
            for s in p.get("sections", []):
                require(s, ["id", "title", "topics"], f"{pw} section {s.get('id')}")
                for t in s.get("topics", []):
                    tw = f"{pw} topic {t.get('id')}"
                    require(t, ["id", "officialText", "plainExplanation", "preparationFocus"], tw)
                    if t.get("id") in topic_ids:
                        err(tw, "duplicate topic id")
                    topic_ids.add(t.get("id"))
                    if t.get("status") and t["status"] not in STATUSES:
                        err(tw, "bad status")
                    for k in t.get("keyTerms") or []:
                        require(k, ["term", "meaning"], f"{tw} keyTerm")
                    note_refs += [(tw, n) for n in t.get("relatedNoteIds") or []]
                    counts["topics"] += 1

        for n in pack.get("notes") or []:
            nw = f"{w} note {n.get('id')}"
            require(n, ["id", "subject", "title", "summary", "status"], nw)
            if n.get("status") not in STATUSES:
                err(nw, "bad status")
            if n.get("id") in note_ids:
                err(nw, "duplicate note id")
            note_ids.add(n.get("id"))
            for fact in n.get("facts") or []:
                require(fact, ["text", "source"], f"{nw} fact")
            if n.get("status") == "verified" and not (n.get("source") or pack_source):
                err(nw, "verified note without a source")
            topic_refs += [(nw, t) for t in n.get("topicIds") or []]
            counts["notes"] += 1

        for q in pack.get("questions") or []:
            qw = f"{w} question {q.get('id')}"
            require(q, ["id", "origin", "stage", "paperCode", "type", "subject", "text", "status"], qw)
            if q.get("id") in question_ids:
                err(qw, "duplicate question id")
            question_ids.add(q.get("id"))
            if q.get("origin") not in ORIGINS:
                err(qw, "bad origin")
            if q.get("type") not in QTYPES:
                err(qw, "bad type")
            if q.get("stage") not in STAGES:
                err(qw, "bad stage")
            if q.get("status") not in STATUSES:
                err(qw, "bad status")
            opts = q.get("options") or []
            key = q.get("correctOptionIndex")
            if q.get("type") == "mcq" and len(opts) < 2:
                err(qw, "MCQ needs at least two options")
            if key is not None and not (0 <= key < len(opts)):
                err(qw, "correctOptionIndex out of range")
            if q.get("origin") == "pyq":
                counts["pyq"] += 1
                if not q.get("year"):
                    err(qw, "PYQ without year (the app will skip it)")
                if not (q.get("source") or pack_source):
                    err(qw, "PYQ without source (the app will skip it)")
                if key is not None and not q.get("answerKeySource"):
                    warn(qw, "PYQ answer key without answerKeySource — shown as unverified key")
                if "REPLACE" in q.get("text", ""):
                    warn(qw, "still contains template placeholder text (the app will skip it)")
            else:
                counts["generated"] += 1
                if q.get("status") not in ("generated", "userCreated"):
                    err(qw, "generated practice must have status 'generated'")
                if q.get("year"):
                    err(qw, "generated practice must not carry an exam year")
            topic_refs += [(qw, t) for t in q.get("topicIds") or []]

    for where, t in topic_refs:
        if t not in topic_ids:
            err(where, f"links to unknown topic '{t}'")
    for where, n in note_refs:
        if n not in note_ids:
            err(where, f"links to unknown note '{n}'")

    print(f"Checked {len(packs)} packs: {counts['papers']} papers, {counts['topics']} syllabus items, "
          f"{counts['notes']} notes, {counts['pyq']} PYQs, {counts['generated']} generated questions.")
    for wmsg in warnings:
        print("WARNING", wmsg)
    for emsg in errors:
        print("ERROR  ", emsg)
    print("OK" if not errors else f"{len(errors)} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
