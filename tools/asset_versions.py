#!/usr/bin/env python3
"""
Tie the landing and compare pages to the styles and scripts they were built with.

Browsers keep each file for up to 10 minutes, so right after an update a page
could load with an older script. Each stylesheet and script link gets a ?v=
taken from the file's content, so a changed file has a new address.

Publishing runs this. After changing a stylesheet or script by hand, run:

    python3 -m tools.asset_versions --docs-dir docs
"""
from __future__ import annotations

import argparse
import hashlib
import re
from pathlib import Path

PAGES = ("index.html", "compare.html")
# Files of this site only: an address with a scheme has a colon.
ASSET_RE = re.compile(r'(src|href)="([^":?]+\.(?:css|js))(?:\?v=[0-9a-f]+)?"')


def _with_versions(html: str, docs_dir: Path) -> str:
    def link(match: re.Match[str]) -> str:
        attribute, name = match.groups()
        digest = hashlib.sha256((docs_dir / name).read_bytes()).hexdigest()[:10]
        return f'{attribute}="{name}?v={digest}"'

    return ASSET_RE.sub(link, html)


def outdated_pages(docs_dir: Path) -> dict[Path, str]:
    """Return the pages whose links are out of date, with their corrected HTML."""
    outdated = {}
    for name in PAGES:
        page = docs_dir / name
        html = page.read_text(encoding="utf-8")
        updated = _with_versions(html, docs_dir)
        if updated != html:
            outdated[page] = updated
    return outdated


def update_asset_versions(docs_dir: Path) -> None:
    for page, html in outdated_pages(docs_dir).items():
        page.write_text(html, encoding="utf-8")
        print(f"Updated asset versions in {page}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Update ?v= on the pages' styles and scripts")
    parser.add_argument("--docs-dir", default="docs")
    parser.add_argument("--check", action="store_true", help="fail if any is out of date, change nothing")
    args = parser.parse_args()

    docs_dir = Path(args.docs_dir)
    if not args.check:
        update_asset_versions(docs_dir)
        return 0
    outdated = outdated_pages(docs_dir)
    if outdated:
        print(f"Out of date: {', '.join(map(str, outdated))}. Run python3 -m tools.asset_versions")
    return 1 if outdated else 0


if __name__ == "__main__":
    raise SystemExit(main())
