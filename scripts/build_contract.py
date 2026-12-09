"""Embed the single JSON suite and rule source into the deployable contract."""
from __future__ import annotations

import argparse
import json
import pprint
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TEMPLATE = ROOT / "contracts" / "second_reading.template.py"
OUTPUT = ROOT / "contracts" / "second_reading.py"
SUITE = ROOT / "data" / "suite.json"
RULES = ROOT / "data" / "rules.json"


def render() -> str:
    template = TEMPLATE.read_text(encoding="utf-8")
    suite = json.loads(SUITE.read_text(encoding="utf-8"))
    rules = json.loads(RULES.read_text(encoding="utf-8"))
    return (
        template.replace("__SUITE__", pprint.pformat(suite, sort_dicts=False, width=100))
        .replace("__RULES__", pprint.pformat(rules, sort_dicts=False, width=100))
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail if the checked-in contract is not generated from JSON")
    args = parser.parse_args()
    result = render()
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text(encoding="utf-8") != result:
            print("contracts/second_reading.py is stale; run python scripts/build_contract.py")
            return 1
        print("contract source matches suite.json and rules.json")
        return 0
    OUTPUT.write_text(result, encoding="utf-8", newline="\n")
    print(f"wrote {OUTPUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
