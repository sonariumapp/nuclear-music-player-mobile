use url::Url;

/// Well-known ad and tracker hosts. A host is blocked when it is listed here
/// or is a subdomain of a listed host.
const BLOCKED_HOSTS: &[&str] = &[
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "adservice.google.com",
    "ads-twitter.com",
    "analytics.twitter.com",
    "scorecardresearch.com",
    // AI feature widgets from Stevo's AI Blocklist (network rules only, not
    // whole-site blocks; a music app has no business loading them).
    "widget.kapa.ai",
    "widget.molin.ai",
];

fn matches_blocked_host(host: &str, blocked: &str) -> bool {
    host == blocked
        || host
            .strip_suffix(blocked)
            .is_some_and(|prefix| prefix.ends_with('.'))
}

/// Returns true when `url` points at a known ad or tracker host.
///
/// Matching is done against the parsed host, so a lookalike such as
/// `evil-doubleclick.net` is not blocked while `ads.doubleclick.net` is.
pub fn is_blocked_host(url: &Url) -> bool {
    let Some(host) = url.host_str() else {
        return false;
    };
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    BLOCKED_HOSTS
        .iter()
        .any(|blocked| matches_blocked_host(&host, blocked))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(input: &str) -> Url {
        Url::parse(input).unwrap()
    }

    #[test]
    fn blocks_listed_hosts() {
        for host in BLOCKED_HOSTS {
            assert!(is_blocked_host(&url(&format!("https://{host}/track"))));
        }
    }

    #[test]
    fn blocks_subdomains() {
        assert!(is_blocked_host(&url("https://ads.doubleclick.net/pixel")));
        assert!(is_blocked_host(&url(
            "https://pagead2.googlesyndication.com/x"
        )));
        assert!(is_blocked_host(&url("https://www.googleadservices.com/x")));
        assert!(is_blocked_host(&url("https://static.ads-twitter.com/x")));
        assert!(is_blocked_host(&url(
            "https://sb.scorecardresearch.com/beacon"
        )));
    }

    #[test]
    fn does_not_match_lookalike_suffixes() {
        assert!(!is_blocked_host(&url("https://evil-doubleclick.net/x")));
        assert!(!is_blocked_host(&url("https://notdoubleclick.net/x")));
        assert!(!is_blocked_host(&url(
            "https://doubleclick.net.evil.example/x"
        )));
    }

    #[test]
    fn allows_unrelated_hosts() {
        assert!(!is_blocked_host(&url("https://example.com/audio.mp3")));
        assert!(!is_blocked_host(&url("https://www.google.com/search")));
        assert!(!is_blocked_host(&url(
            "https://googlevideo.com/videoplayback"
        )));
    }

    #[test]
    fn is_case_insensitive_and_ignores_trailing_dot() {
        assert!(is_blocked_host(&url("https://ADS.DoubleClick.NET/x")));
        assert!(is_blocked_host(&url("https://doubleclick.net./x")));
    }
}
