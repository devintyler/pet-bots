"""sim/demo_timeline.json must stay valid against the contract's entry schema (with 'at' as an offset)."""
import json
from pathlib import Path

import jsonschema

ROOT = Path(__file__).resolve().parents[2]


def test_demo_entries_match_the_entry_schema():
    schema = json.loads((ROOT / "contract" / "timeline-entry.schema.json").read_text())
    demo = json.loads((ROOT / "sim" / "demo_timeline.json").read_text())
    ids = set()
    for e in demo["entries"]:
        e = dict(e)
        e["at"] = e.pop("at_offset_s")
        jsonschema.validate(e, schema)
        assert e["id"] not in ids
        ids.add(e["id"])
    assert len(ids) >= 10
    assert max(e["at_offset_s"] for e in demo["entries"]) <= 3 * 86400
