"""Publish a small local progress report from the active Siso log."""
from collections import deque
from datetime import datetime
from pathlib import Path
import re
import shutil
import sys
import time

root = Path(__file__).resolve().parents[1]
session = sys.argv[1]
log = root / ".local" / (session + ".log")
exit_file = log.with_suffix(".exit")
report = root / "docs" / "LIVE.md"
samples = deque()
previous = None
pattern = re.compile(r"^\[(\d+)/(\d+)\]\s+(\S+)\s+[SF]\s+(\S+)\s+([^\s]+)", re.M)


def read_latest():
    with log.open("rb") as stream:
        stream.seek(max(0, log.stat().st_size - 65536))
        lines = stream.read().decode("utf-8", errors="replace")
    return pattern.findall(lines)


while True:
    rows = read_latest()
    finished = exit_file.exists()
    now = time.monotonic()
    if rows:
        previous = rows[-1]
    if previous:
        done, total, elapsed, task, path = previous
        done, total = int(done), int(total)
        samples.append((now, done))
        while len(samples) > 2 and now - samples[1][0] > 900:
            samples.popleft()
        seconds = now - samples[0][0]
        change = done - samples[0][1]
        rate = change * 60 / max(seconds, 1)
        detail = f"{done:,} of {total:,} steps ({done / total:.1%}) in this run"
        if seconds >= 120 and rate > 0 and not finished:
            detail += f"\n\nRecent pace of {rate:.0f} steps per minute over {seconds / 60:.0f} minutes"
        area = "/".join(path.removeprefix("obj/").split("/")[:3])
        if re.fullmatch(r"[A-Za-z0-9_./-]+", area) and not area.startswith("/"):
            detail += f"\n\nLast logged task was {task} in `{area}`"
    else:
        detail = "Waiting for the first compiler progress line."
    age = int(time.time() - log.stat().st_mtime)
    status = "Compiling the ARM64 browser" if age < 120 else f"No new log output for {age // 60} minutes"
    if finished:
        code = exit_file.read_text().strip()
        status = "Build command passed" if code == "0" else f"Build stopped with exit code {code}"
        if code == "0":
            detail = "The build command finished. See STATUS.md for launch and test results."
    free = shutil.disk_usage(root).free / 1024**3
    report.write_text(f"""# Aegis · {status}

Updated {datetime.now().astimezone():%d %b %Y at %H:%M:%S %Z}

{detail}

{free:.1f} GiB free on the build volume · 40 GiB reserved

Step counts change as the build system reuses work. The percentage measures steps, not elapsed time. This report updates every 30 seconds while the build runs.
""")
    if finished:
        break
    time.sleep(30)
