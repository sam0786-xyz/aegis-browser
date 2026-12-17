#![forbid(unsafe_code)]

use aegis_site_rules::{Verdict, check};
use std::{env, process::ExitCode};

fn main() -> ExitCode {
    let mut args = env::args_os().skip(1);
    let (Some(input), None) = (args.next(), args.next()) else {
        eprintln!("usage: site_check <hostname>");
        return ExitCode::from(2);
    };
    let Some(hostname) = input.to_str() else {
        eprintln!("invalid hostname: expected ASCII text");
        return ExitCode::from(2);
    };

    match check(hostname) {
        Ok(Verdict::Review(id)) => println!("REVIEW {id}"),
        Ok(Verdict::Exception(id)) => println!("EXCEPTION {id}"),
        Ok(Verdict::NoMatch) => println!("NO_MATCH"),
        Err(reason) => {
            eprintln!("invalid hostname: {reason}");
            return ExitCode::from(2);
        }
    }
    ExitCode::SUCCESS
}
