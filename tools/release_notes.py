#!/usr/bin/env python3
"""
Write docs/release-notes.json, the notes the compare page lists.

Each published spec carries the release notes of every version up to its own
(x-release-notes), so the newest one that has them has them all. Copying them
out saves the page from loading a spec for each version it lists.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from tools.doc_templates import load_versions_json, version_sort_key

EXTENSION = "x-release-notes"


def write_release_notes(docs_dir: Path) -> None:
    versions = sorted(load_versions_json(docs_dir), key=version_sort_key, reverse=True)
    for version in versions:
        spec_file = docs_dir / version / "openapi.json"
        if not spec_file.exists():
            continue
        notes = json.loads(spec_file.read_text(encoding="utf-8")).get(EXTENSION)
        if notes is None:
            continue
        target = docs_dir / "release-notes.json"
        target.write_text(json.dumps(notes, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote {target} from {version}")
        return
    print(f"No published spec has {EXTENSION}: release-notes.json left as it is")


def main() -> int:
    parser = argparse.ArgumentParser(description="Update docs/release-notes.json")
    parser.add_argument("--docs-dir", default="docs")
    args = parser.parse_args()
    write_release_notes(Path(args.docs_dir))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
