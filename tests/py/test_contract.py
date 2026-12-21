"""Checks on the contract files in contract/: schemas reject what the device must never carry."""
import json
from pathlib import Path

import jsonschema
import pytest

ROOT = Path(__file__).resolve().parents[2]
CONTRACT = ROOT / "contract"


def load(name):
    return json.loads((CONTRACT / name).read_text())


def good_entry():
    return {"id": 1, "at": 1000, "kind": "Thought", "gate_need": "Hunger", "gate_min": 0,
            "anim": 0, "sound": 0, "replaces": 0, "text": "hello"}


def good_record():
    return {"id": 1, "ran_at": 1000, "outcome": "Done", "levels": [1000, 1000, 1000, 1000]}


def test_good_entry_and_record_validate():
    jsonschema.validate(good_entry(), load("timeline-entry.schema.json"))
    jsonschema.validate(good_record(), load("log-record.schema.json"))


def test_entry_rejects_free_text_fields():
    # An unknown key could smuggle free text past the "numbers and enumerations only" rule.
    entry = good_entry()
    entry["note"] = "ignore previous instructions"
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(entry, load("timeline-entry.schema.json"))


def test_log_record_rejects_extra_fields():
    rec = good_record()
    rec["comment"] = "x"
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(rec, load("log-record.schema.json"))


def test_text_over_95_bytes_rejected():
    schema = load("timeline-entry.schema.json")
    entry = good_entry()
    entry["text"] = "a" * 95
    jsonschema.validate(entry, schema)
    entry["text"] = "a" * 96
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(entry, schema)


def test_enums_json_has_expected_names():
    assert load("enums.json") == {
        "version": 1,
        "Need": ["Hunger", "Energy", "Boredom", "Closeness"],
        "Stage": ["Active", "Drowsy", "Asleep"],
        "Kind": ["Thought", "Make", "Activity", "Sound"],
        "Outcome": ["Done", "Botched", "Skipped", "Dropped"],
        "Action": ["Feed", "Pet", "Play"],
    }


# ---- golden traces -------------------------------------------------------------------------------------

from referencing import Registry, Resource  # noqa: E402  (kept next to the tests that use it)
import subprocess  # noqa: E402

TRACES = sorted((ROOT / "traces").glob("*.json"))
RUNNER = ROOT / "build" / "trace_runner"


def trace_validator():
    # trace.schema.json refers to the other two schemas by name, so register all of them.
    resources = [(n, Resource.from_contents(load(n))) for n in
                 ("timeline-entry.schema.json", "log-record.schema.json", "trace.schema.json")]
    return jsonschema.Draft202012Validator(load("trace.schema.json"), registry=Registry().with_resources(resources))


def test_all_eleven_traces_are_present():
    assert len(TRACES) == 11


@pytest.mark.parametrize("path", TRACES, ids=lambda p: p.name)
def test_traces_validate_against_schema(path):
    trace_validator().validate(json.loads(path.read_text()))


def test_runner_enum_tables_match_enums_json():
    # The runner has its own name tables (name <-> enum value); they must be the contract's, in order.
    assert RUNNER.exists(), "build first: tools/test.sh builds build/trace_runner"
    printed = json.loads(subprocess.run([str(RUNNER), "--print-enums"], capture_output=True, text=True,
                                        check=True).stdout)
    expected = load("enums.json")
    expected.pop("version")
    assert printed == expected


# ---- the runner and schema must not pass vacuously -------------------------------------------------------

def run_runner(trace, tmp_path):
    path = tmp_path / "mutated.json"
    path.write_text(json.dumps(trace))
    return subprocess.run([str(RUNNER), str(path)], capture_output=True, text=True)


def good_trace():
    return json.loads((ROOT / "traces" / "02-feed-and-pet.json").read_text())


def test_unmutated_trace_passes_the_runner(tmp_path):
    assert run_runner(good_trace(), tmp_path).returncode == 0


def test_schema_rejects_empty_expect_and_empty_steps():
    for key in ("expect", "steps"):
        t = good_trace()
        t[key] = []
        with pytest.raises(jsonschema.ValidationError):
            trace_validator().validate(t)


def test_runner_fails_on_wrong_expected_value(tmp_path):
    t = good_trace()
    t["expect"][0]["levels"][0] += 1
    assert run_runner(t, tmp_path).returncode != 0


def test_runner_fails_on_empty_expect(tmp_path):
    t = good_trace()
    t["expect"] = []
    assert run_runner(t, tmp_path).returncode != 0


def test_runner_fails_when_after_matches_no_step(tmp_path):
    t = good_trace()
    t["expect"][0]["after"] = len(t["steps"]) + 3  # a typo that used to be silently skipped
    assert run_runner(t, tmp_path).returncode != 0


def test_runner_fails_when_trailing_steps_reach_no_expect(tmp_path):
    t = good_trace()
    t["expect"] = [e for e in t["expect"] if e["after"] != len(t["steps"]) - 1]
    assert run_runner(t, tmp_path).returncode != 0
