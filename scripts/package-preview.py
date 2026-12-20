"""Package one local macOS ARM64 test preview, without publishing anything."""
import csv
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from native import BRAVE, BRAVE_SHA, CHROMIUM_SHA, ROOT, STOP_AT, check_revision, free_space

version = "0.1.0-alpha.2"
name = f"Aegis-Browser-{version}-macOS-arm64"
source = ROOT / "src"
out = source / "out/Component_arm64"
dest = ROOT / "dist"
dest.mkdir(exist_ok=True)
zipfile = dest / f"{name}.zip"
check_revision(BRAVE, BRAVE_SHA)
check_revision(source, CHROMIUM_SHA)
if free_space() < STOP_AT + 6 * 1024**3:
    raise SystemExit("Need space for staging, extraction and the disk reserve.")
if zipfile.exists():
    raise SystemExit("Output already exists. Choose a new version for a new build.")
subprocess.run(["shasum", "-a", "256", "-c", "patches/SHA256SUMS"], cwd=ROOT, check=True)
subprocess.run(["zsh", "-n", ROOT / "packaging/Open Aegis.command"], check=True)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def notices(folder):
    folder.mkdir()
    shutil.copyfile(source / "LICENSE", folder / "Chromium-LICENSE.txt")
    shutil.copyfile(BRAVE / "LICENSE", folder / "Brave-Core-MPL-2.0.txt")
    shutil.copyfile(ROOT / "docs/DEPENDENCIES.csv", folder / "Dependencies.csv")
    shutil.copyfile(ROOT / "packaging/notices/bs58-LICENSE.txt", folder / "bs58-LICENSE.txt")
    shutil.copytree(ROOT / "patches", folder / "patches")
    (folder / "Sources.txt").write_text(
        f"Aegis Browser v{version}\n"
        f"https://github.com/sam0786-xyz/aegis-browser/tree/v{version}\n"
        "Use the tagged README for toolchain and build instructions. The included patches\n"
        "are the modifications to the pinned Brave Core source. Apply in numeric order.\n"
        f"https://github.com/brave/brave-core/tree/{BRAVE_SHA}\n"
        f"https://chromium.googlesource.com/chromium/src/+/{CHROMIUM_SHA}\n"
        "bs58 4.0.1 declares MIT. Its npm archive lacks a license file. The included\n"
        "project notice comes from the upstream repository at the following revision.\n"
        "https://github.com/cryptocoinjs/bs58/blob/ec21ace130d0c08cc317448952b679ec1b93f17d/LICENSE\n"
        "The inventory records source scanner results. Review remains open.\n"
        f"https://github.com/sam0786-xyz/aegis-browser/blob/v{version}/docs/RELEASE.md\n")
    names = {}
    with (folder / "Dependencies.csv").open(newline="") as stream:
        for row in csv.DictReader(stream):
            paths = row["License paths under src"].split(" | ")
            hashes = row["SHA-256 in path order"].split(" | ")
            for path, expected in zip(paths, hashes, strict=True):
                if not path and row["Component"] == "bs58":
                    continue
                file = source / path
                if not file.resolve().is_relative_to(source) or digest(file) != expected:
                    raise ValueError(f"License mismatch for {row['Component']}")
                names[file] = row["Component"]
    for path in ["brave/third_party/boringtun/LICENSE", "third_party/catapult/LICENSE",
                 "third_party/rust-toolchain/lib/third_party/crubit/LICENSE",
                 "third_party/swiftshader/third_party/marl/LICENSE"]:
        names[source / path] = str(Path(path).parent)
    for crate in ("boringtun", "wasm"):
        for file in sorted((BRAVE / "third_party" / crate / "vendor").glob("*/*")):
            if file.name.upper().startswith(("LICENSE", "COPYING", "NOTICE")) and file.is_file():
                names[file] = file.parent.name
    with (folder / "Third-party notices.txt").open("wb") as output:
        for file, label in names.items():
            output.write(f"\n\n==== {label} ====\n{file.relative_to(source)}\n\n".encode())
            output.write(file.read_bytes())
    print("License and notice files combined", len(names), flush=True)


with tempfile.TemporaryDirectory(dir=dest) as temp:
    stage = Path(temp) / name
    runtime = stage / "Runtime"
    runtime.mkdir(parents=True)
    for item in ["Read Me.txt", "Open Aegis.command"]:
        shutil.copy(ROOT / "packaging" / item, stage / item)
    readme = stage / "Read Me.txt"
    readme.write_text(readme.read_text().replace("@VERSION@", version))
    notices(stage / "Notices")
    app = "Aegis Browser.app"
    shutil.copytree(out / app, runtime / app, symlinks=True, copy_function=shutil.copy)
    for library in out.glob("*.dylib"):
        shutil.copy(library, runtime / library.name)
    # The linker only signs each binary. Seal the whole bundle with an ad hoc
    # signature so macOS can verify it. This is not a Developer ID signature.
    libraries = sorted(str(path) for path in runtime.glob("*.dylib"))
    subprocess.run(["codesign", "--force", "--sign", "-", "--timestamp=none", *libraries],
                   check=True, stderr=subprocess.DEVNULL)
    subprocess.run(["codesign", "--force", "--deep", "--sign", "-", "--timestamp=none",
                    runtime / app], check=True, stderr=subprocess.DEVNULL)
    subprocess.run(["codesign", "--verify", "--deep", "--strict", runtime / app], check=True)
    subprocess.run(["codesign", "--verify", "--strict", *libraries], check=True)
    print("Ad hoc bundle signature verified", flush=True)
    for file in stage.rglob("*"):
        if file.is_symlink():
            if os.path.isabs(os.readlink(file)) or not file.resolve(strict=True).is_relative_to(stage):
                raise ValueError(f"Nonportable symlink {file.name}")
        if file.name in (".DS_Store", "test.log", "Local State", "Cookies", "Login Data"):
            raise ValueError(f"Unexpected data in package {file.name}")
    # Check for checkout paths without copying macOS extended attributes.
    result = subprocess.run(["grep", "-arlF", "-e", str(Path.home()) + "/",
                             "-e", str(ROOT), str(stage)],
                            env={**os.environ, "LC_ALL": "C"}, stdout=subprocess.PIPE)
    if result.returncode != 1:
        raise SystemExit("Path scan failed or local paths remain in the package")
    archive = Path(temp) / zipfile.name
    subprocess.run(["ditto", "-c", "-k", "--norsrc", "--noextattr", "--noacl",
                    "--keepParent", stage, archive], check=True)
    subprocess.run(["unzip", "-tq", archive], check=True)
    archive.rename(zipfile)
checksum = digest(zipfile)
dest.joinpath(zipfile.name + ".sha256").write_text(f"{checksum}  {zipfile.name}\n")
print(zipfile.name, zipfile.stat().st_size, checksum)
