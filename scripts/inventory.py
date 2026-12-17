"""Record local license evidence from the pinned Chromium and Brave scanners."""
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace

from native import BRAVE, BRAVE_SHA, CHROMIUM_SHA, NODE_BIN, ROOT, check_revision

src = ROOT / "src"
check_revision(BRAVE, BRAVE_SHA)
check_revision(src, CHROMIUM_SHA)
os.chdir(src)
os.environ["PATH"] = os.pathsep.join([str(NODE_BIN), str(BRAVE / "vendor/depot_tools"), os.environ["PATH"]])
sys.path[:0] = [str(src / "tools/licenses"), str(BRAVE / "script")]
import licenses

options = SimpleNamespace(
    gn_target="//brave:brave", gn_out_dir="out/Component_arm64",
    target_os="mac", scan_root=str(src), exclude_dirs=[], extra_allowed_dirs=[],
    extra_third_party_dirs=[], shipped_only=True, enable_warnings=True,
)
metadata, warnings = licenses._DiscoverMetadatas(options)
# Npm metadata is tracked separately from GN build dependencies.
gn_count = len(metadata)
seen = {item["dir"] for item in metadata}
unresolved = []
npm = json.loads((BRAVE / "package.json").read_text())["dependencies"]
for name in sorted(npm):
    directory = "brave/third_party/npm_" + name.replace("/", "_")
    if name == "@types/jszip":
        continue  # Covered by npm-types in Brave's check_npm_licenses.py.
    if directory in seen:
        continue
    entries, problems = licenses.ParseDir(directory, str(src))
    if problems:
        print(directory, problems)
        warnings = True
        if not entries:
            unresolved.append((name, directory))
    for entry in entries:
        entry["dir"] = directory
        metadata.append(entry)
if not any(m["Name"] == "futures-retry" and m["License File"] for m in metadata):
    raise RuntimeError("Missing futures-retry notice")
# Keep only the tool's diagnostic column. Default submission fields about
# mirrored source, included notices and approvals would require separate proof.
rows = list(csv.reader(io.StringIO(licenses.GenerateLicenseFileCsv(metadata, str(src)))))[1:]
result = io.StringIO()
writer = csv.writer(result, lineterminator="\n")
writer.writerow(["Component", "Source directory", "Declared license",
                 "License paths under src", "SHA-256 in path order", "Scanner result"])
missing = 0
for item, row in zip(metadata, rows, strict=True):
    paths = [Path(f) for f in item["License File"]]
    local = [(src / path).relative_to(src) for path in paths]
    hashes = [hashlib.sha256((src / path).read_bytes()).hexdigest() for path in local]
    if not paths:
        missing += 1
    writer.writerow([item["Name"], item["dir"] or ".", item["License"],
                     " | ".join(map(str, local)), " | ".join(hashes), row[-1]])
for name, directory in unresolved:
    writer.writerow([name, directory, "", "", "", "REVIEW_MISSING_METADATA_OR_FILE"])
(ROOT / "docs/DEPENDENCIES.csv").write_text(result.getvalue(), encoding="utf-8")
print("GN entries", gn_count, "rows with license files", len(metadata) - missing, "unresolved npm", len(unresolved),
      "missing licenses", missing, "metadata diagnostics", warnings)
if missing or any(row[-1] == "ERROR" for row in rows):
    sys.exit(1)
