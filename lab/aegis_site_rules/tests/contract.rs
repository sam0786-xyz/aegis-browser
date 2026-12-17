use aegis_site_rules::{InvalidInput::*, Verdict::*, check};
use std::process::Command;

fn assert_cli(args: &[&str], code: i32, stdout: &str, stderr: &str) {
    let output = Command::new(env!("CARGO_BIN_EXE_site_check"))
        .args(args)
        .output()
        .expect("run site_check");
    assert_eq!(output.status.code(), Some(code));
    assert_eq!(output.stdout, stdout.as_bytes());
    assert_eq!(output.stderr, stderr.as_bytes());
}

#[test]
fn matching_and_exception_scope() {
    for (host, verdict, status) in [
        ("tracker.example.test", Review("R1"), "REVIEW R1"),
        ("CDN.Tracker.Example.Test.", Review("R1"), "REVIEW R1"),
        ("docs.tracker.example.test", Exception("E1"), "EXCEPTION E1"),
        (
            "DOCS.Tracker.Example.Test.",
            Exception("E1"),
            "EXCEPTION E1",
        ),
        ("a.docs.tracker.example.test", Review("R1"), "REVIEW R1"),
        ("nottracker.example.test", NoMatch, "NO_MATCH"),
        ("tracker.example.test.other.test", NoMatch, "NO_MATCH"),
        ("example.test", NoMatch, "NO_MATCH"),
        ("xn--bcher-kva.example.test", NoMatch, "NO_MATCH"),
        ("123.a-b.2a", NoMatch, "NO_MATCH"),
    ] {
        assert_eq!(check(host), Ok(verdict), "{host}");
        assert_cli(&[host], 0, &format!("{status}\n"), "");
    }
}

#[test]
fn malformed_hosts_are_rejected_without_echoing_input() {
    for (host, reason) in [
        ("", HostLength),
        (".", HostLength),
        (".example.test", LabelLength),
        ("bad..example.test", LabelLength),
        ("tracker.example.test..", LabelLength),
        ("https://tracker.example.test/", InvalidCharacter),
        ("127.0.0.1", NumericSuffix),
        ("example.123.", NumericSuffix),
        ("[::1]", InvalidCharacter),
        ("2001:db8::1", InvalidCharacter),
        ("user@tracker.example.test", InvalidCharacter),
        ("tracker.example.test:443", InvalidCharacter),
        (" example.test", InvalidCharacter),
        ("example.test ", InvalidCharacter),
        ("ex ample.test", InvalidCharacter),
        ("example.\ttest", InvalidCharacter),
        ("example.test\n", InvalidCharacter),
        ("ex\x7fample.test", InvalidCharacter),
        ("bücher.example.test", InvalidCharacter),
        ("a_b.test", InvalidCharacter),
        ("-a.example.test", EdgeHyphen),
        ("a-.example.test", EdgeHyphen),
        ("localhost", SingleLabel),
        ("localhost.", SingleLabel),
    ] {
        assert_eq!(check(host), Err(reason), "{host:?}");
        assert_cli(&[host], 2, "", &format!("invalid hostname: {reason}\n"));
    }
    // The OS cannot carry an embedded NUL in argv.
    assert_eq!(check("example.\0test"), Err(InvalidCharacter));
}

#[test]
fn cli_requires_exactly_one_argument() {
    for args in [
        &[][..],
        &["example.test", "extra"],
        &["one", "two", "three"],
    ] {
        assert_cli(args, 2, "", "usage: site_check <hostname>\n");
    }
}

#[cfg(unix)]
#[test]
fn cli_rejects_non_utf8_bytes() {
    use std::{ffi::OsStr, os::unix::ffi::OsStrExt};
    let output = Command::new(env!("CARGO_BIN_EXE_site_check"))
        .arg(OsStr::from_bytes(b"example.\xfftest"))
        .output()
        .expect("run site_check");
    assert_eq!(output.status.code(), Some(2));
    assert!(output.stdout.is_empty());
    assert_eq!(output.stderr, b"invalid hostname: expected ASCII text\n");
}

#[test]
fn label_and_hostname_limits() {
    let label = "a".repeat(63);
    let longest = format!("{label}.{label}.{label}.{}", "b".repeat(61));
    assert_eq!(longest.len(), 253);
    for host in [
        format!("{label}.test"),
        longest.clone(),
        format!("{longest}."),
    ] {
        assert_eq!(check(&host), Ok(NoMatch));
        assert_cli(&[&host], 0, "NO_MATCH\n", "");
    }
    for (host, reason) in [
        (format!("{label}a.test"), LabelLength),
        (format!("{longest}b"), HostLength),
        (format!("{longest}b."), HostLength),
    ] {
        assert_eq!(check(&host), Err(reason));
        assert_cli(&[&host], 2, "", &format!("invalid hostname: {reason}\n"));
    }
    assert_eq!(check(&"a".repeat(1_000_000)), Err(HostLength));
}

#[test]
fn unrelated_suffixes_never_trigger_review() {
    for length in 1..=63 {
        let label = "z".repeat(length);
        for base in [
            "tracker.example.test",
            "docs.tracker.example.test",
            "cdn.tracker.example.test",
        ] {
            for suffix in [format!(".{label}"), format!(".{label}.other.test.")] {
                let host = format!("{base}{suffix}");
                assert_eq!(check(&host), Ok(NoMatch), "{host}");
            }
        }
    }
}
