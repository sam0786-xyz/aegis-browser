#!/usr/bin/env python3
"""Run a single Brave build step with project-local Node and a disk reserve."""

import argparse
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
BRAVE = ROOT / "src" / "brave"
NODE_BIN = ROOT / ".local/node-v26.15.0-darwin-arm64/bin"
GIB = 1024**3
RESERVE = 40 * GIB
# Allow for writes while the command responds to interruption.
STOP_AT = RESERVE + GIB
BRAVE_SHA = "c4afd8b28f3b3894d124b312bcddfa762919b570"
CHROMIUM_SHA = "2a7b1f031fc4b877e64bbd3fd319b8ebe3d95db2"


def free_space():
    return min(shutil.disk_usage(path).free for path in (BRAVE, "/"))


def interrupt_build(pid):
    # pnpm starts the build script in another process group. Include all
    # descendant groups of this isolated session, including Siso helpers.
    rows = subprocess.check_output(
        ["ps", "-axo", "pid=,ppid=,pgid="], text=True
    ).splitlines()
    children = {}
    for row in rows:
        child, parent, group = map(int, row.split())
        children.setdefault(parent, []).append((child, group))
    pending = [pid]
    groups = {pid}
    while pending:
        for child, group in children.get(pending.pop(), []):
            pending.append(child)
            groups.add(group)
    for group in groups:
        if group > 1 and group != os.getpgrp():
            try:
                os.killpg(group, signal.SIGINT)
            except ProcessLookupError:
                pass


def run_monitored(command, env):
    if free_space() <= STOP_AT:
        print("Insufficient space above the 40 GiB reserve.", file=sys.stderr)
        return 2
    job = subprocess.Popen(command, cwd=BRAVE, env=env, start_new_session=True)
    try:
        while job.poll() is None:
            if free_space() <= STOP_AT:
                print("Stopping to preserve 40 GiB free.", file=sys.stderr)
                break
            try:
                return job.wait(timeout=1)
            except subprocess.TimeoutExpired:
                continue
        else:
            return job.returncode
    except KeyboardInterrupt:
        print("Interrupting build step.", file=sys.stderr)
    finally:
        if job.poll() is None:
            try:
                interrupt_build(job.pid)
                try:
                    job.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    os.killpg(job.pid, signal.SIGTERM)
                    job.wait()
            except ProcessLookupError:
                job.wait()
    return 130


def check_revision(directory, expected):
    actual = subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=directory, text=True
    ).strip()
    if actual != expected:
        sys.exit(f"Review unexpected revision in {directory.name}: {actual}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("step", choices=["check", "deps", "init", "build", "rules", "tests", "containers"])
    step = parser.parse_args().step
    check_revision(BRAVE, BRAVE_SHA)
    if not (NODE_BIN / "node").is_file():
        sys.exit("Restore the local Node runtime described in docs/UPSTREAM.md.")
    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}{os.pathsep}{env['PATH']}"
    xcode = Path("/Applications/Xcode.app/Contents/Developer")
    if xcode.is_dir():
        env.setdefault("DEVELOPER_DIR", str(xcode))
    print(f"Free space {free_space() / GIB:.1f} GiB, reserve 40 GiB", flush=True)
    checks = [["node", "--version"], ["pnpm", "--version"]]
    if step != "deps":
        checks += [
            ["xcodebuild", "-version"],
            ["xcrun", "--sdk", "macosx", "--show-sdk-version"],
            ["xcrun", "--sdk", "macosx", "--show-sdk-platform-path"],
        ]
    if step in ("check", "build", "rules", "tests", "containers"):
        checks.append(["xcrun", "metal", "--version"])
    results = [subprocess.run(cmd, cwd=BRAVE, env=env).returncode for cmd in checks]
    if any(results) or free_space() <= STOP_AT:
        sys.exit("Preflight failed. See docs/BUILD.md.")
    if step == "check":
        return 0
    if step == "init":
        if (ROOT / "src/.git").exists() or subprocess.check_output(
            ["git", "status", "--porcelain"], cwd=BRAVE
        ):
            sys.exit("Existing Chromium checkout or Brave changes. Inspect before syncing.")
        command = ["pnpm", "run", "init", "--no-history"]
    elif step in ("build", "rules", "tests", "containers"):
        check_revision(ROOT / "src", CHROMIUM_SHA)
        # Skip debugger symbols to reduce compilation, linking and disk costs.
        command = [
            "pnpm", "run", "build", "--gn", "symbol_level:0",
            "--ninja", "local_jobs:6",
        ]
        if step == "containers":
            command.extend(["--target", "brave/components/containers/core/browser:aegis_container_tests"])
        elif step != "build":
            target = "aegis_site_rules" if step == "rules" else "aegis_site_rules_tests"
            command.extend(["--target", "brave/components/aegis_site_rules:" + target])
    else:
        command = ["pnpm", "install", "--frozen-lockfile", "--yes",
                   "--prefer-offline", "--network-concurrency=6"]
    return run_monitored(command, env)


if __name__ == "__main__":
    sys.exit(main())
