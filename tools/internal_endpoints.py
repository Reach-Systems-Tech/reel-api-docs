#!/usr/bin/env python3
"""
Update docs/internal-endpoints.json, the endpoints only Reach uses.

The compare page leaves these out of its totals. Specs mark them with
x-reach-internal, starting with the version after 1.6.2. The file also keeps
the ones no current version has, so comparing with an older version still knows
them.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from tools.doc_templates import load_versions_json, version_sort_key

MARK = "x-reach-internal"
METHODS = ("get", "put", "post", "patch", "delete")


def _marks(spec: dict) -> dict[str, str | None]:
    return {
        f"{method.upper()} {path}": operations[method].get(MARK)
        for path, operations in spec["paths"].items()
        for method in METHODS
        if method in operations
    }


def write_internal_endpoints(docs_dir: Path) -> None:
    target = docs_dir / "internal-endpoints.json"
    versions = sorted(load_versions_json(docs_dir), key=version_sort_key, reverse=True)
    for version in versions:
        spec_file = docs_dir / version / "openapi.json"
        if not spec_file.exists():
            continue
        marks = _marks(json.loads(spec_file.read_text(encoding="utf-8")))
        if not any(marks.values()):
            continue
        # The newest marked spec decides for every endpoint it has.
        known = json.loads(target.read_text(encoding="utf-8")) if target.exists() else {}
        internal = {
            name: caller for name, caller in {**known, **marks}.items() if caller
        }
        target.write_text(json.dumps(internal, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"Wrote {target} from {version}")
        return
    print(f"No published spec has {MARK}: internal-endpoints.json left as it is")


def main() -> int:
    parser = argparse.ArgumentParser(description="Update docs/internal-endpoints.json")
    parser.add_argument("--docs-dir", default="docs")
    args = parser.parse_args()
    write_internal_endpoints(Path(args.docs_dir))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
