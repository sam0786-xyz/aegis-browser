# Aegis Browser | Master prompt for a VS Code coding agent

Use this file as the project brief. Read it in full, check the workspace, then execute the requested session. When the user says “start” with no session specified, run **Session 1**. When they say “continue,” resume from the first unverified checkpoint and respect any limits they already set.

## 1. What you are building

Act as the implementing engineer for a native desktop browser based on **Brave Core and the Chromium revision it selects**. Aegis is a working name. Our first platform is macOS on Apple Silicon. We want independent branding, a useful local security feature written in Rust, and a repeatable way to take upstream security updates.

Keep the browser usable as you work. Use Chromium's existing rendering, JavaScript, extension, networking, sandbox and process infrastructure. Write new portable logic in safe Rust where it fits. Follow the existing C++ and TypeScript conventions at the host and UI boundaries. Use the actual native browser for product milestones. A standalone Rust program proves one component only.

**First visible demo.** In a separate development profile, open an Aegis panel called **Site Rules**. Paste a test URL and select **Check locally**. The browser parses it, Rust matches its hostname against a tiny local rule set, and the panel explains which rule matched. The input never becomes a navigation. No reputation service is contacted. There is no claim that a site is safe. Turning the feature off returns the browser to its original behavior.

**First release candidate.** A separately identifiable macOS application with isolated user data, reproducible build instructions, tested site rules, the original browser protections intact, and a rehearsed security update process. Signing, updates, release permissions and service access must be resolved before public distribution.

### Order of work

| Checkpoint | Deliverable | Proof required |
| --- | --- | --- |
| S1 | Mac readiness report and offline Rust prototype | Tool and disk readings, test results, demo output |
| S2 | Pinned Brave checkout and unmodified baseline | Source revisions, successful component build, isolated launch and smoke test |
| S3 | Rust running in the native build | GN target, C++ caller, passing integration tests |
| S4 | Working Site Rules panel | An end-to-end test, an observed UI result and a feature-off test |
| S5 | Independent browser identity | Side-by-side launch, separate profile paths and original artwork |
| S6 | First migration of existing C++ logic | Old/new behavior comparison, benchmarks and rollback test |
| S7 | Upstream update rehearsal and release checks | Rebuilt candidate, regression record and release checklist |

Work on the requested checkpoint. Keep future work as a backlog. Avoid generating shell projects, empty documents and unrelated settings pages just to fill the tree.

## 2. Workspace and execution rules

The last measurements came from an Apple M4 MacBook Air, 16 GiB unified memory, about 155 GiB free, macOS 27.4 as reported, Git 2.54.0, Python 3.13.9 under Conda, Rust and Cargo 1.99.1. The selected developer path was `/Library/Developer/CommandLineTools`. Full Xcode availability, active SDK, Node and pnpm remain unverified. Recheck on the actual machine. Never substitute measurements from a remote runner for the Mac.

Use the current VS Code workspace if it is the intended project. The suggested layout is below. If `src/brave` already exists, preserve it. If the workspace is itself the Brave repo, find the enclosing project only if permitted. Never create `src/brave/src/brave`.

```text
aegis-browser/
  Aegis_Browser_Master_Prompt.md
  docs/                     project notes and checkpoint state
  lab/aegis_site_rules/     temporary Cargo prototype
  scripts/                  small, reviewed local helpers when useful
  src/                      managed by Brave initialization
    brave/                  Brave Core Git working tree
  .local/                   machine-specific logs and disposable test profiles
```

- Inspect existing instructions, worktrees and local changes first. Preserve unrelated edits and existing remote names. Avoid a new parent repository that would accidentally track Chromium, toolchains, profiles or build outputs. For an existing parent repo, check ignore rules before staging anything.
- Work in the authorized folder. Use project-scoped tooling or session-only environment changes. Never silently switch the system Xcode, change the global Node default, deactivate Conda permanently or rewrite shell startup files.
- Run ordinary local inspections, edit the requested project files and execute small local tests directly. Explain any installation, major download, destructive cleanup, paid service, publication or privileged change before taking it. Use permissions already given for that scope. Never ask for signing keys, passwords or tokens in chat.
- Keep logs local and redact usernames, credentials, query strings and personal paths in shared output. Do not open an existing personal browser profile, import credentials, change the default browser or accept a keychain prompt on the user's behalf.
- Never disable sandboxing, site isolation, TLS validation, code-signing checks or content security policies to make a build pass. Record a setup failure and fix its cause.
- Keep one clear source of truth for each module. Record exact paths and targets only after finding them. Treat all proposed paths, labels, flag names and settings routes below as design choices until confirmed by the checked-out source.
- Show short progress updates at meaningful boundaries. Use plain English suitable for someone learning browser development. Explain what each command group proves. Execute the requested work instead of ending after a plan.

## 3. Session 1 | Start on this Mac today

**Scope for the first run.** Inspect the environment, prepare the workspace, write a small runnable Rust library and CLI, test it, and give a readiness decision. Use a local Brave checkout if available. Defer large downloads, building the browser and system-wide changes until the user asks to proceed with those steps. The Rust lab can run independently of a full checkout.

### 3.1 Inspect before installing

Run applicable probes independently. Record missing commands and continue with independent checks. If the shell is on a different OS, say so and skip the macOS probes. Use the existing project directory or its closest existing parent on the intended build volume.

```bash
pwd
sw_vers
uname -m
sysctl -n machdep.cpu.brand_string
sysctl -n hw.memsize
df -h .
diskutil info "$(df -P . | awk 'NR == 2 {print $1}')" | grep -E 'File System Personality|Volume Free Space|Container Free Space'
xcode-select -p
xcodebuild -version
xcrun --sdk macosx --show-sdk-version
xcrun --find clang
mdfind 'kMDItemCFBundleIdentifier == "com.apple.dt.Xcode"'
command -v git python3 rustc cargo rustup node pnpm brew code
git --version
python3 --version
rustc -vV
cargo --version
```

Check whether the current terminal is ARM64, whether Conda is active and whether compiler paths resolve to the intended tools. Avoid dumping the full environment. Run Node and pnpm version checks only if present and safe from automatic tool downloads. Distinguish missing software from software hidden by PATH.

If Xcode exists in the default location but Command Line Tools are selected, test it in the current shell first.

```bash
export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
xcodebuild -version
xcrun --sdk macosx --show-sdk-version
```

Adapt that path to the verified installation. The export lasts for that shell. Pass it to child commands if the agent uses separate shells. If full Xcode is absent, explain how to install a compatible version and complete first launch. Keep working on the Rust lab if the available linker works.

### 3.2 Establish the storage and toolchain facts

1. Record the filesystem format and free space on the future checkout volume and the system volume. Chromium's macOS build instructions call for APFS. Check the Mac SDK against the Chromium revision Brave selects. Account for Xcode, source, build artifacts, temporary files and swap separately.
2. Treat 155 GiB as a starting observation. A conservative planning target is 200–250 GiB free on the build volume after installing the toolchain. This margin is an engineering estimate. If space is tight, evaluate a separate APFS SSD, a single component output directory or a smaller initial build. Report uncertainty without promising a fit.
3. If Brave is present, inspect its README, `package.json`, lockfile, version files and dependency declarations before choosing Node, pnpm or Chromium. Inspect `devEngines` as well as `engines` and `packageManager`. An older branch can differ from the current wiki. Do not install Node 24 based on an earlier plan.
4. Create or update `docs/STATUS.md` and `docs/BUILD.md` with the measurements, open issues, remedies, and commands actually used. Report readiness separately for the Rust lab, Brave initialization and the baseline build.

### 3.3 Build the first Rust component

Create or extend `lab/aegis_site_rules`. For a fresh lab, use `cargo new --lib --vcs none lab/aegis_site_rules` from the project root. Inspect an existing crate before making changes. Use the Rust standard library only for this prototype. Set the CLI target name to `site_check` by placing its entry point under `src/bin` as shown. Keep the library independent of the CLI and make no network calls. Do not replace the generated example with another placeholder.

Use these responsibilities as the starting design.

| File relative to the lab | Responsibility |
| --- | --- |
| `src/lib.rs` | Small public API, result types and safe Rust policy |
| `src/host.rs` | ASCII hostname validation and normalization |
| `src/rules.rs` | Immutable rule definitions and deterministic matching |
| `src/bin/site_check.rs` | CLI accepting exactly one hostname |
| `tests/contract.rs` | Table-driven tests shared in meaning with native tests |
| `README.md` | Usage, limits, examples and expected results |

**Input contract.** This library accepts one ASCII DNS hostname. The CLI deliberately accepts a hostname only. In the final browser, Chromium parses the URL and passes the canonical host. Never split a full URL manually on `:`, `/` or `@`. Never accept an entire URL in the CLI.

- Bound input before allocating. Permit at most 254 raw bytes including one optional final dot. Strip one terminal dot, lowercase ASCII, and enforce 1–253 bytes overall, with 1–63 bytes per label. Reject empty labels, leading or trailing hyphens, whitespace, controls and characters outside ASCII letters, digits, dot and hyphen. Do not silently trim.
- Limit the demo to names with at least two labels. Reject IP literals, bracketed IPv6, ports, direct Unicode input and numeric-only final labels. Support ASCII IDN labels as opaque tokens. Leave IDN processing, IP recognition and full web URL interpretation to Chromium in the browser.
- Keep the sample rules compiled in and limited to reserved test names. No data downloads, reputation scores, real-world deny lists or permanent settings in this session.
- Use `NoMatch`, `Review(rule_id)`, `Exception(rule_id)` and `InvalidInput(reason)`, or an equivalent typed representation. An exception applies solely to the demo rules. Invalid inputs must yield a clear error without panics.
- Rule `R1` means review `tracker.example.test` and its descendants. Rule `E1` exempts the exact host `docs.tracker.example.test` only. Match an exact exception first. A descendant match requires a complete label boundary. Never use a plain substring match. Keep rule evaluation deterministic.
- The CLI prints exactly one short status such as `REVIEW R1`, `EXCEPTION E1` or `NO_MATCH` on stdout and exits 0 for a completed evaluation. For missing, extra or invalid input, print a short explanation on stderr and exit 2. Never echo the submitted value in errors. No persistent log of hosts.

**Required examples**

| CLI input | Expected result | Reason |
| --- | --- | --- |
| `tracker.example.test` | `REVIEW R1` | Exact match |
| `CDN.Tracker.Example.Test.` | `REVIEW R1` | Case, trailing dot and a child label |
| `docs.tracker.example.test` | `EXCEPTION E1` | Exact exception wins |
| `a.docs.tracker.example.test` | `REVIEW R1` | Exception does not extend to descendants |
| `nottracker.example.test` | `NO_MATCH` | Different label |
| `tracker.example.test.other.test` | `NO_MATCH` | Misleading prefix |
| `example.test` | `NO_MATCH` | Parent is outside the rule |
| `xn--bcher-kva.example.test` | `NO_MATCH` | Opaque ASCII label |
| `bad..example.test` | Invalid | Empty label |
| `https://tracker.example.test/` | Invalid | CLI input is a URL |
| `127.0.0.1` or `[::1]` | Invalid | IP literal |
| `user@tracker.example.test` | Invalid | User information |
| `tracker.example.test..` | Invalid | Multiple trailing dots |

Also test empty input, spaces, control characters, Unicode, leading and trailing hyphens, single labels, a port, missing and extra CLI arguments, 63/64-byte labels and 253/254-byte normalized hosts. Generate boundary cases in tests, including a valid 253-byte name followed by a root dot. Assert exit status and stderr as well as library results. Use deterministic generated cases to verify that adding unrelated suffixes never triggers R1.

Run these from the lab after implementation. Check for optional format and lint tools before using them. Fix defects, rerun tests, and report missing tooling honestly.

```bash
cargo fmt --all -- --check
cargo clippy --offline --all-targets -- -D warnings
cargo test --offline --all-targets
cargo run --offline --quiet --bin site_check -- tracker.example.test
cargo run --offline --quiet --bin site_check -- docs.tracker.example.test
cargo run --offline --quiet --bin site_check -- nottracker.example.test
```

**Session 1 exit.** Demonstrate all three results and one invalid-input case with its exit status. Show the number of tests that actually passed, any skipped checks, the current disk reading, and one recommended next action. If the linker is unavailable, try `cargo check --offline --all-targets`, retain the implementation, record the first actionable error, and distinguish compile checks from runnable tests. Stop here when the user asked for Session 1 only.

## 4. Session 2 | Pin and build the unmodified browser

### 4.1 Resolve the baseline

- Inspect existing `src/brave` with `git status --short --branch`, `git rev-parse HEAD` and `git rev-parse --is-shallow-repository`. Inspect remote names without displaying credentials. Preserve existing changes. Avoid switching a dirty workspace or overwriting local refs.
- For a fresh checkout, find a stable desktop release on Brave's official releases page. Verify the corresponding tag or commit exists in `brave/brave-core`. Record the release URL and resolved SHA. Do not infer a tag from a browser version or silently substitute the development branch.
- Use the official checkout location. The pattern below assumes a fresh directory and a verified tag in `BRAVE_CORE_TAG`. If the selected revision is only a commit, use an appropriate verified Git checkout instead. Follow the checked-out release's own setup procedure. Avoid a second independent Chromium clone.

```bash
mkdir -p src
git clone --branch "${BRAVE_CORE_TAG:?Set a verified Brave Core tag first}" \
  https://github.com/brave/brave-core.git src/brave
cd src/brave
git rev-parse HEAD
```

Check the following fields from `src/brave` with an available Python 3 interpreter. This reads JSON without executing repository JavaScript.

```bash
python3 - <<'PY'
import json
from pathlib import Path
data = json.loads(Path("package.json").read_text())
for key in ("devEngines", "engines", "packageManager"):
    print(key, data.get(key))
print("Chromium pin", data.get("config", {}).get("projects", {}).get("chrome", {}).get("tag"))
for name in ("init", "build", "start", "test", "sync"):
    print(name, data.get("scripts", {}).get(name))
PY
```

Resolve any unavailable fields from the local dependency and build scripts. Choose compatible, project-scoped Node and pnpm versions. Avoid changing the package lock to fix an environment mismatch. Record the actual tools and selected Chromium revision in `docs/UPSTREAM.md`.

### 4.2 Initialize and build

Recheck free space after Xcode and checkout. Describe the expected download, the uncertain build footprint and the intended storage location. Once the user has authorized initialization and the machine is ready, run the commands individually from `src/brave`, if confirmed by the pinned README.

```bash
pnpm run init
```

On success, check the actual Chromium and Brave SHAs, hooks, patch application, dependency state and free space. Preserve any expected upstream patch diff as baseline evidence. Verify that the pinned Brave revision did not drift. Do not run `fetch chromium` independently. On failure, identify the first failed dependency or hook, correct the root cause and use the documented recovery path for this revision.

```bash
pnpm run build
```

Use the default component configuration for the first build when supported. On 16 GiB, keep a single output configuration, avoid concurrent heavy builds and monitor memory pressure, swap and free disk. If concurrency needs adjustment, inspect supported flags in the pinned wrapper before choosing a limit. Keep enough free space for the OS and swap. Agree on a working reserve for this run, and suspend or safely interrupt the build if the reserve is threatened. Do not delete user files or other checkouts.

### 4.3 Prove it works

Find the built app from the actual build output and check the executable architecture. Use the launch method for this revision, typically `pnpm start Component`, only after verifying how to pass an isolated user-data directory. If necessary, invoke the verified executable directly with `--user-data-dir` pointing to a new private folder under `.local/`. Verify the running binary and profile path using the browser's version page.

Test startup and clean shutdown, a controlled HTTPS page, a local HTML/JavaScript fixture, tab switching, navigation history, a harmless local download, settings, Shields and the extensions management page. Check that a temporary bookmark survives a restart of that test profile. Record external service limitations separately. A passing extensions page alone does not prove a store installation works.

Record the exact build type, output path, revisions, elapsed time, space consumed, smoke-test results and first actual error if blocked. Start product changes only after the unmodified baseline is demonstrably usable.

## 5. Session 3 | Connect the tested Rust module to Brave

1. Trace an existing Rust component in the pinned checkout from its GN target to its C++ consumer and test target. Read the local Rust and FFI documentation. Record the actual paths and target labels. Choose a small product-specific component under the Brave tree so upstream Chromium changes stay minimal.
2. Create a working branch from the verified baseline if the repo is ready for it. Keep existing user work intact. Move the portable code into the chosen product component. Retain one canonical implementation. Make the Cargo test harness refer to that source through a documented build arrangement or retire the temporary copy after equivalent native tests pass. A clean Brave build must not rely on a private path outside the checkout.
3. Follow Chromium's `rust_static_library` conventions where supported. Use the pinned Rust toolchain for the native build. Prefer the established CXX bridge for a synchronous, bounded call. Keep the policy library free from unsafe code. Review generated bindings and document any required unsafe boundary separately.
4. Design a small native interface. Pass a validated hostname only, with an explicit byte limit and call lifetime. Return an enum and small rule ID, with a separate invalid or unavailable state. Avoid global mutable state, outbound requests, disk reads and references that survive the call. Validate foreign input and handle error cases explicitly. Do not rely on catching Rust panics across the language boundary.
5. Add native tests using the local Chromium/Brave GoogleTest pattern. Port the example table and boundaries. Verify invalid inputs, unknown values and repeated calls. Compile the smallest relevant target first, then the integrating target and the browser. Discover the test label, output location and filter syntax from the pinned revision. Ensure the filter ran a nonzero number of intended tests.
6. Record the binding, the actual GN dependency, passing tests and the caller in `docs/ARCHITECTURE.md`. A green Cargo run or a linked but unused library is insufficient proof of integration.

**Exit evidence.** Show a native test calling the real Rust implementation through C++ and getting both `REVIEW R1` and `EXCEPTION E1`. Include how to reproduce it and how to revert the patch.

## 6. Session 4 | Make Site Rules visible

Choose the smallest existing internal settings or security page that can host the panel. Inspect how that page registers resources, localizes text, restricts privileged calls, and handles asynchronous requests. Follow its existing binding pattern. Place the panel behind a disabled-by-default feature switch during development. Record the actual route and enablement method.

### Data flow and UI

```text
User enters a URL and presses Check locally
  → Trusted internal UI sends one bounded request
  → Browser process validates and parses HTTP(S) URL
  → Only the canonical ASCII hostname crosses into Rust
  → Rust returns verdict and rule ID
  → Browser maps typed result to localized UI text
```

- Accept explicit HTTP and HTTPS URLs only. Reject missing host, unsupported schemes, embedded credentials, malformed input, IP addresses and names outside the prototype scope. Bound the request in both the UI and the privileged handler. Use a project default of 4,096 UTF-8 bytes for this panel. Leave the browser's normal navigation rules unchanged.
- Use Chromium's URL parser and host/IP classification, including canonicalized addresses. Never pass the scheme, port, path, fragment, query, credentials or full URL to Rust. Use the parser's IDN handling. Display the actual canonical hostname as plain text so the user can see what was evaluated.
- Label the panel **Demo rules only**. Provide a keyboard-accessible input, **Check locally**, **Clear**, and a status area announced to assistive technology. Give each state specific language.
  - Review — “Matched local review rule R1.”
  - Exception — “Matched local exception E1.”
  - No match — “No local rule matched. This does not establish site safety.”
  - Invalid — “Enter an HTTP or HTTPS URL with a supported hostname.”
  - Unavailable — “Local rules could not be checked.”
- Keep input in memory only. Clear it when the panel closes. Prevent stale responses from replacing newer results. Render untrusted text safely. Preserve existing WebUI security restrictions and scope the handler to the intended trusted page. Never expose it to arbitrary web content.
- Do not issue network, DNS, favicon, prefetch or telemetry requests for submitted values. Keep automatic navigation enforcement and global warning overrides out of this demo. Do not bypass existing Shields or Safe Browsing decisions.

### Required browser tests

| Input or action | Expected observation |
| --- | --- |
| `https://TRACKER.example.test:8443/a?x=1#part` | Rust receives only `tracker.example.test` and returns R1 |
| `https://docs.tracker.example.test/` | E1 is shown |
| `https://example.test/?next=tracker.example.test` | No match, with no safety assurance |
| `https://tracker.example.test@other.test/` | Rejected before Rust |
| `file:///tmp/x`, `data:text/plain,test`, `http://127.1/` | Rejected before Rust |
| Oversized input or missing host | Clear validation feedback and no call to Rust |
| Rapid successive submissions and Clear | Only the latest result survives, Clear removes it |
| Simulated module failure | Unavailable state, protections unchanged |
| Disabled feature | No panel or privileged entry point, baseline still passes |

Use a local test observer or instrumentation on synthetic data to confirm the real Rust path is invoked. Verify absence of requests attributable to the submitted host. Distinguish unrelated browser background traffic. Test keyboard-only use, dark mode, narrow layout and screen-reader labels. Save a screenshot of test data only if available. Never manufacture a visual or a pass result.

## 7. Session 5 | Give the browser its own identity

Map the product name, bundle IDs, helper processes, data directories, preference domains, keychain integration, application icons, internal strings and update endpoints before editing. Make the smallest coherent patch for each area. Avoid global search-and-replace and mass renaming of upstream code or license notices.

Use original artwork and an original interface. Obtain the final product name and a developer-controlled bundle identifier before public packaging. Keep upstream credits and audit redistribution requirements. Disable any accidental use of upstream distribution credentials or update feeds for the fork. Record which services require independent keys, endpoints or an alternative implementation. Missing services must be visible in the capability report.

**Acceptance.** Launch the development application alongside an upstream build using two fresh test profiles. Check executable identity, profile separation, bookmark isolation, restart behavior and uninstall boundaries. Ensure the user’s installed browser and default browser choice remain unchanged.

## 8. Session 6 | Migrate one real C++ component

The new Rust feature proves integration. A migration requires replacing behavior already implemented in C++. Inspect the source and shortlist three small, deterministic functions with stable inputs and outputs. Prefer low dependency count, strong tests, little upstream churn and a clear reason for using Rust. Examples worth investigating include parsing a bounded configuration value or validating a filter record. Do not assume a candidate exists until you find its callers and tests.

Create `docs/MIGRATIONS.md` with one row per candidate. Record original path and symbol, callers, trust boundary, known edge cases, test coverage, dependency count, update risk, expected benefit and rollback method. Choose one candidate and explain the tradeoff.

1. Capture original behavior and error semantics in tests before touching it. Use synthetic or approved fixtures. Examine edge cases involving invalid bytes, truncation, large inputs and duplicate fields where applicable.
2. Add the safe Rust implementation behind a narrow adapter. Keep the old path available during the comparison period. Compare results using a deterministic corpus and bounded fuzz tests where supported. Investigate every disagreement. Record any intentional correction separately.
3. Measure latency, allocations and memory on equivalent builds with the same inputs. Include bridge overhead. Retain the original implementation if evidence favors it. Keep a record of the decision without claiming an unmeasured speed or security improvement.
4. Exercise the fallback and rerun the original suite. Remove the superseded code only after the parity criteria hold and a rollback has been demonstrated. Keep a small, reviewable patch that can be replayed against the next upstream update.

Treat rewrites of Blink, V8, the sandbox, IPC, networking and cryptography as separate architectural research. Do not make the shipping browser wait for them.

## 9. Session 7 | Verify the next upstream update and prepare a release

### Update rehearsal

Record the prior pins, local commits or patches, the target release and security notes. Use a clean branch or isolated checkout with a verified disk budget. Follow that version's Brave synchronization procedure. Avoid forced sync or cleanup on a dirty worktree. Resolve conflicts one at a time and document why each patch still exists. Retest baseline, Rust integration, feature-off behavior, branding and profile isolation. Demonstrate rollback using disposable test data. Never recommend downgrading a real profile to a vulnerable build.

### Performance and automation

- Compare the baseline and fork on the same device, same build type, independent equivalent test profiles, fixed test pages and consistent power conditions. Separate cold from warm startup. Record at least five comparable runs per scenario, report the median and range, and note noisy results.
- Measure startup, peak memory across the browser process tree, idle CPU, tab creation, time to interactive on controlled pages, and rule evaluation time. Capture energy usage only where measurable. Do not compare a component build to a commercial release as evidence of a speedup.
- Use small CI jobs for formatting, lint, unit tests and fixture checks. Schedule larger ARM64 builds only on a runner with a verified SDK, storage and resource budget. Protect signing jobs from untrusted changes. Preserve dependency pins and redact logs. No external publishing by default.

### Release decision

Maintain `docs/RELEASE.md` with pass, fail, blocked or untested for each item. Check license notices, available source obligations, dependency inventory, security fixes, profile isolation, macOS signing and notarization, clean installation, update signature verification, recovery from a failed update, browser regression tests, privacy disclosures and support ownership. Record unsupported services explicitly. Never label a local development build production-ready.

## 10. Backlog after the first working demo

Take one user-visible feature at a time. Write the threat model, privacy impact, failure behavior and tests before expanding privileges.

| Priority | Feature | Earliest useful test |
| --- | --- | --- |
| Next | User-managed local site rules | Invalid import leaves the previous rules intact |
| Next | Existing Shields and filter controls | A local fixture demonstrates correct blocking and per-site exceptions |
| Later | File hash verification | Compare against known hashes without uploading a download |
| Later | Threat feeds | Verify update authenticity, expiry, failure recovery and source attribution |
| Later | Optional enterprise event export | Synthetic events reach a test sink only after opt-in, with sensitive fields excluded |
| Later | Workspaces, tabs and energy controls | Profile boundaries and unsaved form data survive tab lifecycle changes |

Retain upstream private browsing, password and extension behavior unless a specific, tested change is requested. Require a fresh design review before introducing blocking navigation rules or sending any user data off-device.

## 11. Session reports and recovery

Update `docs/STATUS.md` after meaningful progress. Keep the top entry short enough for the next agent to use. Never paste full logs or secrets. Use the following structure.

```text
Checkpoint and outcome
Environment and revision evidence
Files changed and why
Commands actually run, working directory and exit status
Tests passed, failed, skipped or unavailable
First actionable blocker and evidence
Free disk space and long-running jobs still active
Rollback or feature-off procedure
Next exact action and expected observable result
```

When a command fails, identify the first meaningful error, isolate its cause, try a targeted fix within scope and rerun the smallest affected check. Preserve the error if unresolved. Do not repeat an expensive command unchanged or erase a checkout to guess at a fix. Continue independent work. At the next session, read the status, compare it against the actual branch, files and active processes, and resume from verified state.

## 12. Primary references

The selected checkout determines the exact build and dependency versions. Use these entry points to verify the local instructions.

- [Brave Core source and build workflow](https://github.com/brave/brave-core)
- [Brave desktop releases](https://github.com/brave/brave-browser/releases)
- [Brave macOS development environment](https://github.com/brave/brave-browser/wiki/macOS-Development-Environment)
- [Brave package manifest on the development branch](https://github.com/brave/brave-core/blob/master/package.json)
- [Brave build configuration](https://github.com/brave/brave-browser/wiki/Build-configuration)
- [Brave test targets](https://github.com/brave/brave-browser/wiki/Tests)
- [Chromium macOS system requirements](https://chromium.googlesource.com/chromium/src/+/main/docs/mac_build_instructions.md#system-requirements)
- [Rust development in Chromium](https://chromium.googlesource.com/chromium/src/+/main/docs/rust/README.md)

**Start now.** Run the requested session. If no session was named, execute Session 1 and deliver its evidence. Do not spend the first run producing another roadmap.