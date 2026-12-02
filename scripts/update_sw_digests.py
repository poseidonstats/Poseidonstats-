"""Recompute the current service-worker manifest after editing a release asset."""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
worker = ROOT / "sw.js"
source = worker.read_text()
start = source.index("const RELEASE_ASSET_SHA256 = {")
end = source.index("\n};", start)
manifest = source[start:end]


def update(match):
    path = match[1]
    digest = hashlib.sha256((ROOT / path).read_bytes()).hexdigest()
    return f'"{path}": "{digest}"'


updated = re.sub(r'"(assets/[\w.-]+)": "[a-f0-9]{64}"', update, manifest)
if updated != manifest:
    worker.write_text(source[:start] + updated + source[end:])
