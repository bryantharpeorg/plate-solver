//! An imaging plan's request: typed targets and their shares of one night.

pub mod rule;

pub use rule::Share;

use serde_json::Value;

use crate::targets;

/// One validated imaging target, named as an imaging run names it.
#[derive(Clone, Debug, PartialEq)]
pub struct PlanItem {
    /// Catalog id or planet's name, kept as typed for lookup and calls.
    pub target: String,
    /// Messier id when present, otherwise the catalog id.
    pub name: String,
    /// Its requested share of the night.
    pub share: Share,
    /// Whether its runs keep their subs after saving the stack.
    pub keep_subs: bool,
}

/// Validate the body's keys, then each item's keys, target and share, in order.
/// An empty list is accepted as a request to clear the imaging plan.
pub fn validate(body: &Value) -> Result<Vec<PlanItem>, String> {
    const ITEMS: &str = "items must be a list of at most 20 targets";
    const TARGET: &str = "target must be a catalog id or a planet's name";
    const SHARE: &str = "each item takes one of duration_s, until_set or subs";
    const DURATION: &str = "duration_s must be from 300 to 43200";
    const SUBS: &str = "subs must be from 1 to 100000";

    let body = body.as_object().ok_or(ITEMS)?;
    for key in body.keys() {
        if key != "items" {
            return Err(format!("unknown key {key}"));
        }
    }
    let items = body
        .get("items")
        .and_then(Value::as_array)
        .filter(|items| items.len() <= 20)
        .ok_or(ITEMS)?;
    items
        .iter()
        .map(|item| {
            let item = item.as_object().ok_or("each item must be an object")?;
            for key in item.keys() {
                if !matches!(
                    key.as_str(),
                    "target" | "duration_s" | "until_set" | "subs" | "keep_subs"
                ) {
                    return Err(format!("unknown key {key}"));
                }
            }
            let typed = item.get("target").and_then(Value::as_str).ok_or(TARGET)?;
            let target = targets::find(typed).ok_or_else(|| format!("unknown target {typed:?}"))?;
            let shares = ["duration_s", "until_set", "subs"];
            if shares.iter().filter(|key| item.contains_key(**key)).count() != 1 {
                return Err(SHARE.into());
            }
            let share = if let Some(duration) = item.get("duration_s") {
                Share::Time(
                    duration
                        .as_f64()
                        .filter(|seconds| (300.0..=43_200.0).contains(seconds))
                        .ok_or(DURATION)?,
                )
            } else if let Some(until_set) = item.get("until_set") {
                if until_set.as_bool() != Some(true) {
                    return Err("until_set must be true".into());
                }
                Share::UntilSet
            } else {
                Share::Subs(
                    item["subs"]
                        .as_u64()
                        .filter(|subs| (1..=100_000).contains(subs))
                        .ok_or(SUBS)? as u32,
                )
            };
            let keep_subs = match item.get("keep_subs") {
                Some(value) => value.as_bool().ok_or("keep_subs must be a boolean")?,
                None => true,
            };
            Ok(PlanItem {
                target: typed.to_string(),
                name: target.messier.clone().unwrap_or_else(|| target.id.clone()),
                share,
                keep_subs,
            })
        })
        .collect()
}
