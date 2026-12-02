//! 062 US13 and FR-044: exact HTML, redirects and statuses from the spec's worked
//! paths. The pairing rig supplies the peer and clock; no network or real time.

use axum::body::Body;
use axum::http::Request;
use axum::response::Response;

use crate::support::pairing::*;

const PAGE: &str = "/imaging?view=run";
const HIDDEN: &str = r#"<input type="hidden" name="next" value="/imaging?view=run">"#;

fn form(token: &str, next: &str) -> Request<Body> {
    let encoded: String = next.bytes().map(|byte| format!("%{byte:02X}")).collect();
    Request::post("/pair")
        .header("host", HOST)
        .header("origin", ORIGIN)
        .header("content-type", "application/x-www-form-urlencoded")
        .body(Body::from(format!("token={token}&next={encoded}")))
        .unwrap()
}

async fn prompt(response: Response, status: u16) -> String {
    assert_eq!(response.status(), status);
    let (_, content_type, bytes) = answer(response).await;
    assert_eq!(content_type, "text/html; charset=utf-8");
    let text = String::from_utf8(bytes).unwrap();
    assert!(!text.contains("<script"));
    text
}

fn refresh(text: &str, url: Option<&str>) {
    if let Some(url) = url {
        assert_eq!(text.matches("http-equiv").count(), 1);
        let head = text.split_once("</head>").unwrap().0;
        assert!(head.contains(&format!(
            r#"<meta http-equiv="refresh" content="0;url={url}">"#
        )));
    } else {
        assert!(!text.contains("http-equiv"));
    }
}

#[tokio::test]
async fn us13_s1_pairing_retries_once_and_returns_to_the_requested_page() {
    let phone = from(gated(clock()), PHONE);
    let text = prompt(send(&phone, get(PAGE, Some(HOST), None)).await, 401).await;
    assert!(text.contains(HIDDEN));
    refresh(&text, Some("/imaging?view=run&amp;pair_retry=1"));

    let text = prompt(
        send(
            &phone,
            get("/imaging?view=run&pair_retry=1", Some(HOST), None),
        )
        .await,
        401,
    )
    .await;
    assert!(text.contains(HIDDEN));
    refresh(&text, None);

    for (next, location) in [
        (PAGE, PAGE),
        ("//evil.example/", "/"),
        ("http://evil.example/", "/"),
        ("/\\evil.example", "/"),
    ] {
        let response = send(&phone, form(TOKEN, next)).await;
        assert_eq!(response.status(), 303);
        assert_eq!(response.headers()["location"], location);
        assert!(response.headers().contains_key("set-cookie"));
    }

    let text = prompt(send(&phone, form("NOPE", PAGE)).await, 401).await;
    assert!(text.contains(HIDDEN));
    refresh(&text, None);

    let text = prompt(send(&phone, get("/pair", Some(HOST), None)).await, 200).await;
    assert!(!text.contains("name=\"next\""));
    refresh(&text, None);
}

#[tokio::test]
async fn us13_s2_wrong_cookie_keeps_the_page_without_a_refresh() {
    let phone = from(gated(clock()), PHONE);
    let response = send(
        &phone,
        get(PAGE, Some(HOST), Some(("cookie", "console_token=NOPE"))),
    )
    .await;
    assert_eq!(
        response.headers()["set-cookie"],
        "console_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict"
    );
    let text = prompt(response, 401).await;
    assert!(text.contains(HIDDEN));
    refresh(&text, None);
}

#[tokio::test]
async fn gate_preserves_page_and_asset_queries_removing_only_retry_one() {
    let phone = from(gated(clock()), PHONE);
    for (path, hidden, retry) in [
        ("/", "/", Some("/?pair_retry=1")),
        ("/?pair_retry=1", "/", None),
        (
            "/assets/chart.js?pair_retry=1&x=2",
            "/assets/chart.js?x=2",
            None,
        ),
        (
            "/imaging?x=2&pair_retry=1&y=3",
            "/imaging?x=2&amp;y=3",
            None,
        ),
        ("/imaging?x=2&pair_retry=1", "/imaging?x=2", None),
        ("/imaging?pair_retry=1&pair_retry=1", "/imaging", None),
        (
            "/imaging?pair_retry=0&x=1",
            "/imaging?pair_retry=0&amp;x=1",
            Some("/imaging?pair_retry=0&amp;x=1&amp;pair_retry=1"),
        ),
        (
            "/imaging?label=%22%3C%3E&view=run",
            "/imaging?label=%22%3C%3E&amp;view=run",
            Some("/imaging?label=%22%3C%3E&amp;view=run&amp;pair_retry=1"),
        ),
        ("//evil.example/", "//evil.example/", None),
    ] {
        let text = prompt(send(&phone, get(path, Some(HOST), None)).await, 401).await;
        assert!(
            text.contains(&format!(
                r#"<input type="hidden" name="next" value="{hidden}">"#
            )),
            "{path}"
        );
        refresh(&text, retry);
    }
}

#[tokio::test]
async fn wrong_and_limited_prompts_keep_next_without_refreshing() {
    let phone = from(gated(clock()), PHONE);
    for _ in 0..finder::pairing::WRONG_TOKENS {
        let text = prompt(send(&phone, form("NOPE", PAGE)).await, 401).await;
        assert!(text.contains(HIDDEN));
        refresh(&text, None);
    }
    let text = prompt(send(&phone, form(TOKEN, PAGE)).await, 429).await;
    assert!(text.contains(HIDDEN));
    refresh(&text, None);
    let text = prompt(
        send(
            &phone,
            get(
                "/imaging?pair_retry=1&view=run",
                Some(HOST),
                Some(("cookie", COOKIE)),
            ),
        )
        .await,
        429,
    )
    .await;
    assert!(text.contains(HIDDEN));
    refresh(&text, None);
}

#[tokio::test]
async fn form_next_requires_a_console_path_and_is_escaped_in_reprompts() {
    let phone = from(gated(clock()), PHONE);
    for next in [
        "",
        "relative",
        "/has\\slash",
        "/has space",
        "/\n",
        "/\r",
        "/\t",
        "/\u{7f}",
        "/é",
    ] {
        let response = send(&phone, form(TOKEN, next)).await;
        assert_eq!(response.status(), 303);
        assert_eq!(response.headers()["location"], "/");
        let text = prompt(send(&phone, form("NOPE", next)).await, 401).await;
        assert!(!text.contains("name=\"next\""));
        refresh(&text, None);
    }
    let text = prompt(
        send(&phone, form("NOPE", "/imaging?label=\"<>&view=run")).await,
        401,
    )
    .await;
    assert!(text.contains(
        r#"<input type="hidden" name="next" value="/imaging?label=&quot;&lt;&gt;&amp;view=run">"#
    ));
    refresh(&text, None);
}
