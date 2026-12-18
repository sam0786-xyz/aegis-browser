"""Create a local patch series and test it using a separate index only."""
from pathlib import Path
import os
import subprocess
import tempfile

from native import BRAVE, BRAVE_SHA, ROOT, check_revision

check_revision(BRAVE, BRAVE_SHA)
destination = ROOT / "patches"
destination.mkdir(exist_ok=True)
parts = {
    "01-site-rules": ["components/aegis_site_rules"],
    "02-shields": ["app/brave_settings_strings.grdp",
                   "browser/resources/settings/default_brave_shields_page",
                   "browser/ui/BUILD.gn", "browser/ui/webui/brave_settings_ui.cc",
                   "browser/ui/webui/settings/DEPS",
                   "browser/ui/webui/settings/brave_settings_localized_strings_provider.cc",
                   "browser/ui/webui/settings/default_brave_shields_handler.cc",
                   "browser/ui/webui/settings/default_brave_shields_handler.h"],
    "03-mac-identity": ["BUILD.gn", "app/brave_strings.grd",
                        "app/theme/brave/BRANDING.development",
                        "app/theme/brave/mac/development/Assets.car",
                        "app/theme/brave/mac/development/app.icns", "build/config.gni",
                        "chromium_src/chrome/browser/web_applications/os_integration/mac/apps_folder_support.mm",
                        "chromium_src/components/os_crypt/common/keychain_password_mac.mm"],
    "04-container-names": ["components/containers/core/browser/BUILD.gn",
                           "components/containers/core/browser/aegis_test_environment.cc",
                           "components/containers/core/browser/name_comparison.cc",
                           "components/containers/core/browser/name_validator.rs",
                           "components/containers/core/browser/containers_settings_handler.cc",
                           "components/containers/core/browser/containers_settings_handler_unittest.cc",
                           "components/containers/core/common/features.cc",
                           "components/containers/core/common/features.h"],
    "05-license-path": ["script/brave_license_helper.py"],
    "06-reproducible-paths": ["components/common/rust_to_wasm.gni",
                              "third_party/boringtun/build.py"],
}
with tempfile.TemporaryDirectory(dir=ROOT / ".local") as directory:
    env = dict(os.environ, GIT_INDEX_FILE=str(Path(directory) / "index"))

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=BRAVE, env=env)

    git("read-tree", BRAVE_SHA)
    original = git("write-tree")
    files = []
    for stage, paths in parts.items():
        git("add", "--", *paths)
        git("diff", "--cached", "--check", BRAVE_SHA, "--", *paths)
        patch = git("diff", "--cached", "--binary", BRAVE_SHA, "--", *paths)
        if not patch:
            raise RuntimeError(stage)
        filename = destination / (stage + ".patch")
        filename.write_bytes(patch)
        files.append(str(filename))
    expected = git("write-tree")
    git("read-tree", BRAVE_SHA)
    for filename in files:
        git("apply", "--cached", "--check", filename)
        git("apply", "--cached", filename)
    if git("write-tree") != expected:
        raise RuntimeError("Replay tree differs from the selected source")
    for filename in reversed(files):
        git("apply", "--cached", "--reverse", "--check", filename)
        git("apply", "--cached", "--reverse", filename)
    if git("write-tree") != original:
        raise RuntimeError("Rollback failed")
    print("Verified clean replay and reversal", original.decode().strip(),
          expected.decode().strip())
