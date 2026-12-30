//! Thin tools over the same functions the page's routes call.
use std::{collections::BTreeMap, sync::Arc};

use axum::Json;
use base64::prelude::{Engine as _, BASE64_STANDARD};
use rmcp::handler::server::router::tool::ToolRouter;
use rmcp::handler::server::wrapper::Parameters;
use rmcp::model::{
    CallToolResult, ContentBlock, Implementation, JsonObject, ServerCapabilities, ServerConfig,
};
use rmcp::{schemars, tool, tool_handler, tool_router, ServerHandler};
use serde_json::{json, Value};

use crate::accessories::{heat::HeatEdit, routes as accessories, Kind};
use crate::api;
use crate::focus_follow::follow_while_focusing;
use crate::imaging::calibration::service::{CalibrationView, DarksRequest, FlatsRequest};
use crate::imaging::plan;
use crate::imaging::routes::SteeringEdit;
use crate::imaging::run::{By, RunRequest};
use crate::imaging::stack::{display, service::StartRequest};
use crate::session::SessionEdit;
use crate::AppState;

#[derive(Clone)]
pub(crate) struct Console {
    state: AppState,
    tool_router: ToolRouter<Self>,
}

// Only used to describe the tool. Parsing deliberately uses SessionEdit so the
// route and tool keep identical rejection reasons for invalid/unknown fields.
#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; SessionEdit parses the actual arguments"
)]
struct TargetArguments {
    target: Option<String>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; RunRequest parses the actual arguments"
)]
struct ImagingRunArguments {
    subs: Option<u32>,
    duration_s: Option<f64>,
    keep_subs: Option<bool>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    anyway: bool,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; object arguments are parsed below")]
struct GotoArguments {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    anyway: Option<bool>,
}

#[derive(serde::Deserialize, rmcp::schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct ImagingRunContinueArguments {
    anyway: bool,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; Plan::validate parses the arguments")]
struct SetImagingPlanArguments {
    /// The plan's targets, each with its share.
    items: Vec<PlanItemArguments>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; Plan::validate parses the arguments")]
struct PlanItemArguments {
    /// A catalog id, a planet's name or a sky position.
    target: String,
    duration_s: Option<f64>,
    until_set: Option<bool>,
    subs: Option<u32>,
    keep_subs: Option<bool>,
    /// Makes the item a grid of panels around its target, a catalog object; its
    /// duration_s or subs are each panel's.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "PlanMosaicArguments")]
    mosaic: Option<PlanMosaicArguments>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; Plan::validate parses the arguments")]
struct PlanMosaicArguments {
    /// Panels in a row, along the grid's upper side from its left: 1 to 20, with
    /// at least 2 panels in all.
    columns: u32,
    /// Rows of panels, the upper one first: 1 to 20.
    rows: u32,
    /// Whole arcminutes from 1 to 60 between neighbouring panels, both ways with
    /// north up, the panels then photographed at any hour. Not with grid; with
    /// neither, the console lays the mosaic along the camera's frame.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "u32")]
    step_arcmin: Option<u32>,
    /// Where the panels lie, fixed as given, as a mosaics entry's request has it
    /// once it is fixed. Not with step_arcmin.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "PlanGridArguments")]
    grid: Option<PlanGridArguments>,
    /// On how many nights, 1 to 20, and 1 when left out: every night takes every
    /// panel, each for its duration_s or subs.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "u32")]
    nights: Option<u32>,
    /// Numbers of the panels given half the share, counted from 1 along each row,
    /// the upper row first, from its left. Half a duration_s must be at least 300.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "Vec<u32>")]
    half: Option<Vec<u32>>,
    /// Numbers of the panels imaged mainly for their stars, which take a quarter
    /// of the share, at least 5 minutes; of subs, a quarter rounded up.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "Vec<u32>")]
    stars_only: Option<Vec<u32>>,
    /// Numbers of the panels not imaged; each leaves a hole in the joined
    /// picture. A number is in one of half, stars_only and leave_out, once.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "Vec<u32>")]
    leave_out: Option<Vec<u32>>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; Plan::validate parses the arguments")]
struct PlanGridArguments {
    /// Degrees east of north toward which the upper row lies, 0 to below 360.
    angle_deg: f64,
    /// Arcminutes between neighbouring panels, across and down, each 1 to 600.
    step_arcmin: [f64; 2],
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; the route's words parse the arguments"
)]
struct StartImagingPlanArguments {
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    anyway: bool,
    /// Start an ended plan again with what each target has already stacked.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    carry_on: bool,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; the route's words parse the arguments"
)]
struct StopImagingPlanArguments {
    /// Whether to rest the telescope; ask the observer first.
    rest: bool,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; StartRequest parses the actual arguments"
)]
struct StackingArguments {
    on: bool,
    reject: Option<bool>,
    focus_gate: Option<bool>,
    gains: Option<Vec<f64>>,
    stretch: Option<f64>,
    subs: Option<u32>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; SteeringEdit parses the actual arguments"
)]
struct SteeringArguments {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    on: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "f64")]
    smear_px: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "f64")]
    step_share: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "f64")]
    rate_share: Option<f64>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; DarksRequest parses the actual arguments"
)]
struct DarksArguments {
    count: u32,
    anyway: Option<bool>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; FlatsRequest parses the actual arguments"
)]
struct FlatsArguments {
    count: Option<u32>,
    label: Option<String>,
    darks: Option<bool>,
    anyway: Option<bool>,
}

// Only used to describe the tool. Parsing deliberately uses SettingsEdit so the
// route and tool keep identical rejection reasons for invalid/unknown fields.
// The seven keys that refuse null carry `with` so the schema lists them as
// optional and not nullable; `roi` and `forward_kib_per_s`, which null clears,
// stay plain `Option`s and nullable.
#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; SettingsEdit parses the actual arguments"
)]
struct ImagingSettingsArguments {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "f64")]
    exposure_ms: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "f64")]
    gain: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "f64")]
    offset: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "u32")]
    binning: Option<u32>,
    roi: Option<ImagingRoiArguments>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    cooler_on: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "f64")]
    set_temp_c: Option<f64>,
    forward_kib_per_s: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    save_at_node: Option<bool>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; SettingsEdit parses the actual arguments"
)]
struct ImagingRoiArguments {
    x: u32,
    y: u32,
    width: u32,
    height: u32,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; SessionEdit parses the actual arguments"
)]
struct SessionArguments {
    site: Option<SiteArguments>,
    min_alt_deg: Option<f64>,
    dead_zone: Option<f64>,
    centre_idle: Option<u32>,
    target: Option<String>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; SessionEdit parses the actual arguments"
)]
struct SiteArguments {
    lat_deg: f64,
    lon_deg: f64,
}

#[derive(serde::Deserialize, rmcp::schemars::JsonSchema)]
struct SearchArguments {
    q: String,
    limit: Option<usize>,
}

#[derive(serde::Deserialize, rmcp::schemars::JsonSchema)]
struct FrameArguments {
    /// Image file encoded with standard base64, at most 32 MiB once decoded.
    image: String,
    /// Optional file name to include in the solve report.
    name: Option<String>,
}

#[derive(Clone, Copy, serde::Deserialize, serde::Serialize, rmcp::schemars::JsonSchema)]
#[serde(rename_all = "lowercase")]
enum AxisArgument {
    Azimuth,
    Altitude,
}
impl From<AxisArgument> for scope_link::proto::Axis {
    fn from(axis: AxisArgument) -> Self {
        match axis {
            AxisArgument::Azimuth => Self::Azimuth,
            AxisArgument::Altitude => Self::Altitude,
        }
    }
}
#[derive(serde::Deserialize, serde::Serialize, rmcp::schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct PositionArguments {
    axis: AxisArgument,
    position: i32,
}
#[derive(serde::Deserialize, serde::Serialize, rmcp::schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct RateArguments {
    axis: AxisArgument,
    deg_per_s: f64,
    duration_s: f64,
}

#[derive(serde::Deserialize, serde::Serialize, rmcp::schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct TrackingArguments {
    on: bool,
    /// Hold the latest live pointing's J2000 place instead of the selected target.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    here: bool,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    anyway: bool,
}

// Only used to describe the tool. Parsing deliberately uses FocusAsk so the
// route and tool keep identical rejection reasons for invalid/unknown fields.
#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; FocusAsk parses the actual arguments"
)]
struct FocusAidArguments {
    on: bool,
    star: Option<bool>,
    check: Option<bool>,
    find: Option<bool>,
    tile: Option<FocusTileArguments>,
    exposure_ms: Option<f64>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; FocusAsk parses the actual arguments"
)]
struct FocusTileArguments {
    col: u32,
    row: u32,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; AlignAsk parses the start arguments after on"
)]
struct AlignArguments {
    on: bool,
    exposure_ms: Option<f64>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; set_finder_focus reads on itself")]
struct FinderFocusArguments {
    on: bool,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; nudge parses its arguments as the route does"
)]
struct NudgeArguments {
    /// up, right, down or left
    direction: String,
    /// fine (30 arcseconds) or coarse (4 arcminutes)
    step: String,
    /// mount, finder_camera or imaging_camera
    view: String,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; centre parses its arguments as the route does"
)]
struct CentreArguments {
    /// the imaging frame the point is on; omit it for the session's target
    frame_id: Option<u64>,
    /// the point's x in that frame's pixels, with y and frame_id
    x: Option<f64>,
    /// the point's y in that frame's pixels, with x and frame_id
    y: Option<f64>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; setup::KindEdit parses the arguments"
)]
struct SessionKindArguments {
    kind: String,
    stop: Option<bool>,
}

#[derive(serde::Deserialize, rmcp::schemars::JsonSchema)]
struct SetupStepArguments {
    step: String,
    action: String,
    stop: Option<bool>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; setup::ResetAsk parses the arguments"
)]
struct ResetSetupArguments {
    what: String,
    stop: Option<bool>,
}

#[derive(serde::Deserialize, rmcp::schemars::JsonSchema)]
struct OverrideArguments {
    setting: String,
    /// A number, or "auto" for exposure or gain; validated by the session route.
    value: Value,
}

#[derive(serde::Deserialize, rmcp::schemars::JsonSchema)]
struct ClearOverrideArguments {
    setting: String,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; api::AimTap parses the arguments")]
struct AimPointArguments {
    frame_id: u64,
    x: f64,
    y: f64,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(
    dead_code,
    reason = "schema only; HeatEdit parses the arguments but id"
)]
struct DewHeatersArguments {
    /// Only needed with more than one box, as get_accessories has it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "String")]
    id: Option<String>,
    /// Only true: the box runs the heaters by itself. Not with percent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    auto: Option<bool>,
    /// The levels set by hand, by socket, such as {"A": 50}. Not with auto.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "BTreeMap<String, PercentArgument>")]
    percent: Option<BTreeMap<String, PercentArgument>>,
}

#[derive(rmcp::schemars::JsonSchema)]
#[expect(dead_code, reason = "schema only; HeatEdit parses the arguments")]
struct PercentArgument(#[schemars(range(min = 0, max = 100))] u8);

#[derive(serde::Deserialize, rmcp::schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct AccessoryArguments {
    /// Only needed with more than one accessory, as get_accessories has it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "String")]
    id: Option<String>,
    /// What each socket warms, by its letter, in up to 24 letters.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "BTreeMap<String, String>")]
    names: Option<BTreeMap<String, String>>,
    /// Only true: have it started once more.
    #[serde(default, rename = "use", skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    use_again: Option<bool>,
    /// Only true: forget one that is not plugged in.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    forget: Option<bool>,
    /// False leaves it out for the night, and true takes that back.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schemars(with = "bool")]
    tonight: Option<bool>,
}

fn object_schema() -> Arc<JsonObject> {
    Arc::new(json!({"type":"object"}).as_object().unwrap().clone())
}

// MCP needs an object for structured content; text keeps the underlying route
// array or session field unchanged, including a field whose value is null.
fn field_result(field: &str, value: Value) -> CallToolResult {
    let mut result = CallToolResult::structured(json!({field: value}));
    result.content = vec![ContentBlock::text(value.to_string())];
    result
}

fn tool_result(result: Result<Value, String>) -> CallToolResult {
    match result {
        Ok(value) => CallToolResult::structured(value),
        Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
    }
}

/// Object tools retain their tool-error contract, including an explicit null.
fn flag(arguments: &JsonObject, key: &str) -> Result<bool, String> {
    arguments.get(key).map_or(Ok(false), |value| {
        value
            .as_bool()
            .ok_or_else(|| format!("{key} must be true or false"))
    })
}

fn anyway(arguments: &JsonObject) -> Result<bool, String> {
    flag(arguments, "anyway")
}

/// The accessory a tool is about: `id`, or the only one of those `known` that it can be
/// about. `none` says that there is none.
fn accessory_id(
    id: Option<String>,
    known: impl Iterator<Item = String>,
    none: &str,
) -> Result<String, String> {
    if let Some(id) = id {
        return Ok(id);
    }
    let mut known: Vec<_> = known.collect();
    match known.len() {
        0 => Err(none.to_owned()),
        1 => Ok(known.remove(0)),
        _ => {
            let ids: Vec<_> = known.iter().map(|id| format!("{id:?}")).collect();
            Err(format!("give the id of one: {}", ids.join(" or ")))
        }
    }
}

/// The console's imaging plan, or the routes' words when it runs none: the plan
/// tools look it up before they read their arguments (092 FR-017).
fn imaging_plan(state: &AppState) -> Result<Arc<plan::Plan>, String> {
    state
        .imaging_plan()
        .ok_or_else(|| "this console runs no imaging plan".to_owned())
}

/// The request's own Host, already checked by the MCP door.
fn host(context: &rmcp::service::RequestContext<rmcp::RoleServer>) -> String {
    context
        .extensions
        .get::<axum::http::request::Parts>()
        .and_then(|parts| parts.headers.get(axum::http::header::HOST))
        .and_then(|value| value.to_str().ok())
        .unwrap_or("localhost")
        .to_owned()
}

/// FR-029: only starts offer a Watch link; a stop and a nudge do not.
fn watch(tool: &str, arguments: &JsonObject) -> Option<(&'static str, &'static str)> {
    let on = arguments.get("on") == Some(&Value::Bool(true));
    match tool {
        "goto_target" => Some(("/", "the GoTo on the page")),
        "set_tracking" if on => Some(("/", "Track on the page")),
        "start_second_sync" => Some(("/", "the second sync")),
        "start_imaging_run" => Some(("/imaging", "the imaging run and its stack")),
        "set_focus_aid" if on => Some(("/imaging", "the focus aid")),
        "centre" => Some(("/imaging", "the centring on the imaging camera")),
        "set_finder_focus" if on => Some(("/tools", "the finder camera's focus aid")),
        "set_finder_alignment" if on => Some(("/tools", "the finder alignment")),
        _ => None,
    }
}

impl Console {
    /// Called only after a successful, non-warning tool result. Read-only tools
    /// and preview frames leave no activity; page actions never pass here.
    fn record_activity(&self, tool: &str, arguments: &JsonObject, watch: Option<&'static str>) {
        let read_only = self
            .tool_router
            .get(tool)
            .and_then(|tool| tool.annotations.as_ref())
            .and_then(|annotations| annotations.read_only_hint)
            .unwrap_or(false);
        if read_only || tool == "take_preview_frame" {
            return;
        }
        let at = self.state.clock.now();
        let session = self.state.session().snapshot(at);
        let target = session
            .target
            .map(|target| target.messier.unwrap_or(target.id));
        let mut named_target = None;
        let on = arguments.get("on").and_then(Value::as_bool);
        let action = match (tool, on, target.as_deref()) {
            ("start_imaging_run", _, Some(name)) => {
                named_target = target.clone();
                format!("started an imaging run on {name}")
            }
            ("goto_target", _, Some(name)) => {
                named_target = target.clone();
                format!("started a GoTo to {name}")
            }
            ("set_tracking", Some(on), _) => {
                format!("turned Track {}", if on { "on" } else { "off" })
            }
            ("set_target", _, Some(name)) => {
                named_target = target.clone();
                format!("set the target to {name}")
            }
            ("set_session_kind", _, _) => match session.session_kind {
                Some(crate::setup::Kind::Visual) => "made this a visual session".to_owned(),
                Some(crate::setup::Kind::Imaging) => "made this an imaging session".to_owned(),
                None => format!("used {tool}"),
            },
            ("nudge", _, _) => "nudged the telescope".to_owned(),
            ("centre", _, Some(name)) => {
                named_target = target.clone();
                format!("centred {name}")
            }
            _ => format!("used {tool}"),
        };
        self.state.activity.lock().unwrap().record(
            tool,
            format!("An MCP client {action}"),
            named_target,
            at,
            watch,
        );
    }
}

/// The words of the error a focus start would be refused with, by the imaging
/// view's state: 031's words for a camera that is not `ready`, which the
/// imaging module keeps private to its own modules (FR-035). Both focus tools
/// use them where the view has no `focus`.
fn focus_state_error(state: &str, error: Option<&str>) -> String {
    match state {
        "ready" => "this console has no imaging solver".to_owned(),
        "no_service" => "this scope node has no imaging service".to_owned(),
        "no_camera" => "this scope node has no imaging camera".to_owned(),
        "error" => format!(
            "the imaging camera is not answering: {}",
            error.unwrap_or_default()
        ),
        _ => "the scope node is not connected".to_owned(),
    }
}

/// The focus view as a tool answer, or the error a start would be refused with
/// when the view has no `focus` (FR-035, FR-036).
fn focus_answer(view: crate::imaging::ImagingView) -> Result<Value, String> {
    match view.focus {
        Some(focus) => Ok(serde_json::to_value(focus).expect("focus view JSON")),
        None => Err(focus_state_error(view.state, view.error.as_deref())),
    }
}

impl Console {
    /// A known hard refusal lets the original start answer with its own words.
    /// Read the same eligibility as the page; never try a start to discover it.
    async fn setup_warning(&self, tool: &'static str, anyway: bool) -> Option<Value> {
        if anyway || self.state.session().setup_record().kind.is_none() {
            return None;
        }
        if api::session_response(&self.state)
            .await
            .goto_refusal
            .is_some()
            || api::motion_refusal(&self.state, "mcp", tool).is_some()
        {
            return None;
        }
        use crate::setup::StepId::{DarksFlats, ImagingFocus, LineUp};
        let needed: &[_] = if tool == "start_imaging_run" {
            &[ImagingFocus, LineUp, DarksFlats]
        } else {
            &[LineUp]
        };
        let warnings: Vec<_> = crate::setup::checklist(&self.state)
            .await
            .steps
            .into_iter()
            .filter(|step| step.state == "not_done" && needed.contains(&step.id))
            .map(|step| {
                json!({"step": step.id, "words": step.reason, "unavailable": step.unavailable})
            })
            .collect();
        (!warnings.is_empty()).then(|| json!({"started": false, "warnings": warnings}))
    }

    /// The plan start's own checklist check (FR-033): after the plan's own
    /// refusals (`Plan::start_refusal`, 092 FR-016, or `Plan::carry_on_refusal`
    /// when carrying on, 095 FR-005), the steps it needs are asked once. Read
    /// eligibility; never start to discover it.
    async fn plan_setup_warning(&self, anyway: bool, carry_on: bool) -> Option<Value> {
        if anyway || self.state.session().setup_record().kind.is_none() {
            return None;
        }
        let plan = self.state.imaging_plan()?;
        let refusal = if carry_on {
            plan.carry_on_refusal()
        } else {
            plan.start_refusal()
        };
        if refusal.is_some() {
            return None;
        }
        use crate::setup::StepId::{DarksFlats, ImagingFocus, LineUp};
        let warnings: Vec<_> = crate::setup::checklist(&self.state)
            .await
            .steps
            .into_iter()
            .filter(|step| {
                step.state == "not_done" && matches!(step.id, ImagingFocus | LineUp | DarksFlats)
            })
            .map(|step| {
                json!({"step": step.id, "words": step.reason, "unavailable": step.unavailable})
            })
            .collect();
        (!warnings.is_empty()).then(|| json!({"started": false, "warnings": warnings}))
    }

    fn log_start(&self, tool: &str, arguments: &Value, result: &Result<Value, String>) {
        if result.as_ref().is_ok_and(|value| value["started"] == false) {
            return;
        }
        self.state
            .log_call(tool, arguments, result.as_ref().map_err(String::as_str));
    }

    fn mount(&self) -> Result<crate::link::MountClient, String> {
        self.state
            .link()
            .and_then(|link| link.mount())
            .ok_or_else(|| "no mount is connected".to_owned())
    }

    async fn stop_result(
        &self,
        name: &str,
        arguments: JsonObject,
        context: rmcp::service::RequestContext<rmcp::RoleServer>,
    ) -> CallToolResult {
        let carried_out = context
            .extensions
            .get::<axum::http::request::Parts>()
            .and_then(|parts| {
                parts
                    .extensions
                    .get::<super::door::StopsCarriedOut>()
                    .map(|stops| stops.0.clone())
            });
        let result = if let Some(result) = carried_out {
            result
        } else {
            let result = api::stop(&self.state).await;
            self.state
                .log_call(name, &Value::Object(arguments), Ok(&result));
            result
        };
        CallToolResult::structured(result)
    }

    pub(crate) fn new(state: AppState) -> Self {
        let tool_router = if state.simulator().is_some() {
            Self::tool_router() + Self::sim_tool_router()
        } else {
            Self::tool_router()
        };
        Self { state, tool_router }
    }
}

#[tool_router(router = sim_tool_router)]
impl Console {
    #[tool(description = "Simulator only: read the telescope's true directions, the finder camera's centre and the eyepiece's, as GET /api/sim/telescope does.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn sim_get_telescope(&self) -> CallToolResult {
        let telescope: crate::simulate::Telescope = self
            .state
            .simulator()
            .expect("simulate tool")
            .telescope()
            .into();
        CallToolResult::structured(json!(telescope))
    }

    #[tool(description = "Simulator only: push the telescope by hand, as POST /api/sim/telescope does: {alt_deg, az_deg}, {turn_deg, tilt_deg} or {eyepiece_on_star: true}, which centres the brightest star of the finder camera's field in the eyepiece. Answers the true directions.",
        output_schema = object_schema())]
    async fn sim_push_telescope(&self, arguments: JsonObject) -> CallToolResult {
        tool_result(
            api::sim_json(Json::<crate::simulate::Push>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .and_then(|push| api::push_telescope(&self.state, push))
            .map(|telescope| json!(telescope))
            .map_err(|error| error.message),
        )
    }

    #[tool(description = "Simulator only: turn the finder camera's focuser, as POST /api/sim/finder-focus does: focus_error from -100 to 100, 0 in focus.",
        output_schema = object_schema())]
    async fn sim_set_finder_focus(&self, arguments: JsonObject) -> CallToolResult {
        tool_result(
            api::sim_json(Json::<api::FinderFocusControl>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .and_then(|control| api::set_finder_focus(&self.state, control))
            .map_err(|error| error.message),
        )
    }

    #[tool(description = "Simulator only: turn the imaging camera's focuser, as POST /api/sim/focus does: focus_error from -100 to 100, 0 in focus.",
        output_schema = object_schema())]
    async fn sim_set_imaging_focus(&self, arguments: JsonObject) -> CallToolResult {
        tool_result(
            api::sim_json(Json::<api::FocusControl>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .and_then(|control| api::set_imaging_focus(&self.state, control))
            .map_err(|error| error.message),
        )
    }

    #[tool(description = "Simulator only: turn the finder camera's ring screws, as POST /api/sim/ring-screws does: eyepiece_px {x, y}, any finite pixel, where the eyepiece and the imaging camera's centre lie in the finder camera's frame. The eyepiece's direction and the axis counts stay.",
        output_schema = object_schema())]
    async fn sim_turn_ring_screws(&self, arguments: JsonObject) -> CallToolResult {
        tool_result(
            api::sim_json(Json::<api::RingScrews>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .and_then(|control| api::turn_screws(&self.state, control))
            .map_err(|error| error.message),
        )
    }

    #[tool(description = "Simulator only: put the telescope's cover on or off and a flat panel up or down, as POST /api/sim/light-path does: cover, and flat_panel null or {electrons_per_s, colour: [r, g, b]}.",
        output_schema = object_schema())]
    async fn sim_set_light_path(&self, arguments: JsonObject) -> CallToolResult {
        tool_result(
            api::sim_json(Json::<api::LightControl>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .and_then(|control| api::set_light(&self.state, control))
            .map_err(|error| error.message),
        )
    }

    #[tool(description = "Simulator only: cut the mount's power and give it back, as POST /api/sim/mount/power-cycle does: both counts zero, the tube unmoved, and a sync needed before GoTo or Track.",
        output_schema = object_schema())]
    async fn sim_power_cycle_mount(&self) -> CallToolResult {
        tool_result(
            api::power_cycle(&self.state)
                .await
                .map_err(|error| error.message),
        )
    }
}

#[tool_router]
impl Console {
    #[tool(description = "Describe the connected mount's two axes.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn describe_axes(&self) -> CallToolResult {
        let result = async {
            let mut mount = self.mount()?;
            let description = mount
                .describe_mount()
                .await
                .map_err(|error| error.message().to_owned())?;
            let axes: Vec<_> = description
                .axes
                .into_iter()
                .zip(["azimuth", "altitude"])
                .map(|(axis, name)| {
                    json!({
                        "axis":name, "counts_per_revolution":axis.counts_per_revolution,
                        "top_rate_deg_per_s":axis.top_rate_deg_per_s, "can_goto":axis.can_goto
                    })
                })
                .collect();
            Ok(json!({"axes":axes}))
        }
        .await;
        tool_result(result)
    }

    #[tool(description = "Read each mount axis's position, rate and moving flag.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_axis_state(&self) -> CallToolResult {
        let result = async {
            let mut mount = self.mount()?;
            let mut axes = Vec::new();
            for (axis, name) in [
                (scope_link::proto::Axis::Azimuth, "azimuth"),
                (scope_link::proto::Axis::Altitude, "altitude"),
            ] {
                let reading = mount
                    .axis_state(axis)
                    .await
                    .map_err(|error| error.message().to_owned())?;
                axes.push(json!({"axis":name, "position":reading.position,
                    "rate_deg_per_s":reading.rate_deg_per_s, "moving":reading.moving}));
            }
            Ok(json!({"axes":axes}))
        }
        .await;
        tool_result(result)
    }

    #[tool(description = "Move a real telescope to the session's target immediately, through the console's guarded GoTo.",
        input_schema = rmcp::handler::server::common::schema_for_input::<GotoArguments>().expect("goto schema"),
        output_schema = object_schema())]
    async fn goto_target(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            self.state.limit_move()?;
            if let Some(warning) = self.setup_warning("goto_target", anyway(&arguments)?).await {
                return Ok(warning);
            }
            api::start_motion(&self.state, "mcp", "goto_target", || {
                api::goto_target(&self.state)
            })
            .await
            .map_err(|error| error.message)?;
            Ok(json!({"started":true}))
        }
        .await;
        self.log_start("goto_target", &Value::Object(arguments), &result);
        tool_result(result)
    }

    #[tool(description = "Move a real telescope immediately to an absolute axis position in counts, through all console guards.",
        output_schema = object_schema())]
    async fn goto_axis_position(
        &self,
        Parameters(args): Parameters<PositionArguments>,
    ) -> CallToolResult {
        let result = async {
            self.state.limit_move()?;
            super::guard::start(
                &self.state,
                "goto_axis_position",
                crate::goto::AxisMove::Position {
                    axis: args.axis.into(),
                    position: args.position,
                },
            )
            .await
            .map_err(|error| error.message)?;
            Ok(json!({"started":true}))
        }
        .await;
        self.state.log_call(
            "goto_axis_position",
            &json!(args),
            result.as_ref().map_err(String::as_str),
        );
        tool_result(result)
    }

    #[tool(description = "Move a real telescope immediately at a signed axis rate for at most 30 seconds, capped at its top rate and held to all console guards.",
        output_schema = object_schema())]
    async fn move_axis(&self, Parameters(args): Parameters<RateArguments>) -> CallToolResult {
        let result = async {
            self.state.limit_move()?;
            if !args.duration_s.is_finite() || args.duration_s <= 0.0 || args.duration_s > 30.0 {
                return Err("duration_s must be more than 0 and at most 30".into());
            }
            super::guard::start(
                &self.state,
                "move_axis",
                crate::goto::AxisMove::Rate {
                    axis: args.axis.into(),
                    deg_per_s: args.deg_per_s,
                    duration_s: args.duration_s,
                },
            )
            .await
            .map_err(|error| error.message)?;
            Ok(json!({"started":true}))
        }
        .await;
        self.state.log_call(
            "move_axis",
            &json!(args),
            result.as_ref().map_err(String::as_str),
        );
        tool_result(result)
    }

    #[tool(description = "Move a real telescope one step on the sky, as the page's nudge arrows do: direction up, right, down or left; step fine (30 arcseconds) or coarse (4 arcminutes); view mount (up is higher altitude, right a clockwise turn), finder_camera (the finder camera's frame, turned by the session's chart_rotation_deg) or imaging_camera (the imaging camera's frame, from its latest imaging solve). With Track off the axes move through all console guards; with Track on the place Track holds moves by the step and Track makes it. Answers the step as up_arcsec and right_arcsec, and moved: axes or track.",
        input_schema = rmcp::handler::server::common::schema_for_input::<NudgeArguments>().expect("nudge schema"),
        output_schema = object_schema())]
    async fn nudge(&self, arguments: JsonObject) -> CallToolResult {
        let raw = Value::Object(arguments);
        let result = async {
            // The route's parse: a malformed call is refused before it takes a place in the
            // rate limit.
            let ask = serde_json::from_value::<crate::nudge::NudgeAsk>(raw.clone()).map_err(
                |_| "nudge takes direction (up, right, down or left), step (fine or coarse) and view (mount, finder_camera or imaging_camera)".to_owned(),
            )?;
            self.state.limit_move()?;
            let view = crate::nudge::nudge(&self.state, "mcp", &ask)
                .await
                .map_err(|error| error.message)?;
            Ok(serde_json::to_value(view).expect("nudge JSON"))
        }
        .await;
        self.state
            .log_call("nudge", &raw, result.as_ref().map_err(String::as_str));
        tool_result(result)
    }

    #[tool(description = "Move a real telescope so the session's target, or the point at pixel x, y of imaging frame frame_id, comes to the imaging camera's centre, from that frame's imaging solve alone, as POST /api/imaging/centre does. Needs Track tracking and the latest imaging frame solved, ended within the last minute, with nothing Track knows of moving the telescope since it began; the place Track holds becomes that place and Track makes the step. It is never a sync; the finder camera's first solve within a minute after it takes the aim point from that place. Answers frame_id, offset_arcsec and moved: track.",
        input_schema = rmcp::handler::server::common::schema_for_input::<CentreArguments>().expect("centre schema"),
        output_schema = object_schema())]
    async fn centre(&self, arguments: JsonObject) -> CallToolResult {
        let raw = Value::Object(arguments);
        let result = async {
            // The route's parse: an ask that does not parse is refused before it takes a place
            // in the rate limit. The route checks the shape of the rest after the limit.
            let ask = serde_json::from_value::<crate::centre::CentreAsk>(raw.clone())
                .map_err(|_| crate::centre::PARTS.to_owned())?;
            self.state.limit_move()?;
            let view = crate::centre::centre(&self.state, "mcp", &ask)
                .await
                .map_err(|error| error.message)?;
            Ok(serde_json::to_value(view).expect("centre JSON"))
        }
        .await;
        self.state
            .log_call("centre", &raw, result.as_ref().map_err(String::as_str));
        tool_result(result)
    }

    #[tool(description = "Move a real telescope by turning Track on for the session's target, or stop all motion by turning it off, as POST /api/track does. Turning Track on while it follows a push by hand sends the telescope back to the target. With here true, Track holds where the finder camera points (the J2000 place of its latest live solve) at once, with no GoTo, whatever the target, and is refused during an imaging run or a GoTo, with no live solve, or with one more than 5 s old; with on false, here changes nothing.",
        output_schema = object_schema())]
    async fn set_tracking(
        &self,
        Parameters(args): Parameters<TrackingArguments>,
    ) -> CallToolResult {
        let result = async {
            if args.on {
                self.state.limit_move()?;
                if let Some(warning) = self.setup_warning("set_tracking", args.anyway).await {
                    return Ok(warning);
                }
                api::start_motion(&self.state, "mcp", "set_tracking", || async {
                    if args.here {
                        api::start_tracking_here(&self.state).await
                    } else {
                        api::start_tracking(&self.state).await
                    }
                })
                .await
                .map_err(|error| error.message)?;
            } else {
                api::stop(&self.state).await;
            }
            Ok(
                serde_json::to_value(api::session_response(&self.state).await)
                    .expect("session JSON"),
            )
        }
        .await;
        self.log_start("set_tracking", &json!(args), &result);
        tool_result(result)
    }

    #[tool(description = "Stop all telescope motion, including GoTo and tracking, in every state. A reply with acknowledged: true means the scope node answered, or that there is no scope link; acknowledged: false means the scope node did not answer and the mount may still be moving; call it again.",
        output_schema = object_schema())]
    async fn stop(
        &self,
        arguments: JsonObject,
        context: rmcp::service::RequestContext<rmcp::RoleServer>,
    ) -> CallToolResult {
        self.stop_result("stop", arguments, context).await
    }

    #[tool(description = "Stop both axes and end any console GoTo or tracking in every state. A reply with acknowledged: true means the scope node answered, or that there is no scope link; acknowledged: false means the scope node did not answer and the mount may still be moving; call it again.",
        output_schema = object_schema())]
    async fn stop_all(
        &self,
        arguments: JsonObject,
        context: rmcp::service::RequestContext<rmcp::RoleServer>,
    ) -> CallToolResult {
        self.stop_result("stop_all", arguments, context).await
    }

    #[tool(description = "Read the shared observing session.", output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_session(&self) -> CallToolResult {
        CallToolResult::structured(
            serde_json::to_value(api::session_response(&self.state).await).expect("session JSON"),
        )
    }

    #[tool(description = "Set or clear only the observing session's target: a catalog id, a planet's name such as Saturn, or a sky position: coordinates such as 05h33m -05d03m, or an offset from a catalog object such as M42 34' W 20' N.",
        input_schema = rmcp::handler::server::common::schema_for_input::<TargetArguments>().expect("target schema"),
        output_schema = object_schema())]
    async fn set_target(&self, arguments: JsonObject) -> CallToolResult {
        let result = (|| {
            let bytes = Value::Object(arguments).to_string();
            let Json(edit) = Json::<SessionEdit>::from_bytes(bytes.as_bytes())
                .map_err(api::session_edit_error)
                .map_err(|error| error.message)?;
            // Exhaustive: a new session field must be considered here explicitly.
            let SessionEdit {
                imaging_camera,
                site,
                min_alt_deg,
                dead_zone,
                centre_idle,
                target: _,
                node,
                camera_settings,
                chart_rotation_deg,
            } = &edit;
            if imaging_camera.is_some()
                || site.is_some()
                || min_alt_deg.is_some()
                || dead_zone.is_some()
                || centre_idle.is_some()
                || node.is_some()
                || camera_settings.is_some()
                || chart_rotation_deg.is_some()
            {
                return Err("set_target changes only target".to_owned());
            }
            api::edit_session(&self.state, edit).map_err(|error| error.message)
        })();
        match result {
            Ok(session) => {
                CallToolResult::structured(serde_json::to_value(session).expect("session JSON"))
            }
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Change only the observing session's site, minimum altitude, target, the finder camera's dead zone (dead_zone, 1 to 10 times its noise, 3 unless set) and how many solves in a row an imaging run's centring waits without getting nearer (centre_idle, 2 to 12, 4 unless set). The site cannot change while a mount is connected.",
        input_schema = rmcp::handler::server::common::schema_for_input::<SessionArguments>().expect("session schema"),
        output_schema = object_schema())]
    async fn set_session(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            let bytes = Value::Object(arguments).to_string();
            let Json(edit) = Json::<SessionEdit>::from_bytes(bytes.as_bytes())
                .map_err(api::session_edit_error)
                .map_err(|error| error.message)?;
            // Exhaustive: a new session field must be considered here explicitly.
            let SessionEdit {
                imaging_camera,
                site,
                min_alt_deg: _,
                dead_zone: _,
                centre_idle: _,
                target: _,
                node,
                camera_settings,
                chart_rotation_deg,
            } = &edit;
            if imaging_camera.is_some()
                || node.is_some()
                || camera_settings.is_some()
                || chart_rotation_deg.is_some()
            {
                return Err(
                    "set_session changes only site, min_alt_deg, dead_zone, centre_idle and target"
                        .to_owned(),
                );
            }
            if site.is_some()
                && api::session_response(&self.state)
                    .await
                    .session
                    .mount
                    .is_some_and(|mount| mount.connected)
            {
                return Err("the site cannot change while a mount is connected".to_owned());
            }
            api::edit_session(&self.state, edit).map_err(|error| error.message)
        }
        .await;
        match result {
            Ok(session) => {
                CallToolResult::structured(serde_json::to_value(session).expect("session JSON"))
            }
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Search the target catalog by name or catalog id. The planets whose name the query begins come first, each at its place now. A query that is a sky position is answered first with that position.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn search_targets(
        &self,
        Parameters(args): Parameters<SearchArguments>,
    ) -> CallToolResult {
        match api::search(&self.state, &args.q, args.limit) {
            Ok(targets) => field_result(
                "targets",
                serde_json::to_value(targets).expect("targets JSON"),
            ),
            Err(error) => CallToolResult::error(vec![ContentBlock::text(error.message)]),
        }
    }

    #[tool(description = "Read the target's pointability and push-to turn and tilt.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_guidance(&self) -> CallToolResult {
        let guidance = api::session_response(&self.state).await.session.guidance;
        field_result(
            "guidance",
            serde_json::to_value(guidance).expect("guidance JSON"),
        )
    }

    #[tool(description = "Solve a saved image encoded as standard base64 and set the latest pointing, as POST /api/solve does. The decoded image limit is 32 MiB.",
        output_schema = object_schema())]
    async fn solve_frame(&self, Parameters(args): Parameters<FrameArguments>) -> CallToolResult {
        let result = async {
            let bytes = BASE64_STANDARD
                .decode(args.image)
                .map_err(|error| format!("the image is not valid base64: {error}"))?;
            if bytes.len() > api::SOLVE_BODY_LIMIT {
                return Err("the image is larger than POST /api/solve's 32 MiB limit".to_owned());
            }
            let permit = self
                .state
                .solve_permit()
                .await
                .map_err(|error| error.message)?;
            api::solve_upload(
                &self.state,
                permit,
                bytes,
                args.name,
                crate::solve::SolveOptions::default(),
            )
            .await
            .map_err(|error| error.message)
        }
        .await;
        match result {
            Ok(report) => {
                CallToolResult::structured(serde_json::to_value(report).expect("solve report JSON"))
            }
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Read the latest pointing, updated by live solves while the live loop runs.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_pointing(&self) -> CallToolResult {
        let pointing = api::session_response(&self.state).await.session.pointing;
        field_result(
            "pointing",
            serde_json::to_value(pointing).expect("pointing JSON"),
        )
    }

    #[tool(description = "Read the scope link's health and live loop state as reported by the session's node.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_link(&self) -> CallToolResult {
        let node = api::session_response(&self.state).await.session.node;
        field_result("node", serde_json::to_value(node).expect("node JSON"))
    }

    #[tool(description = "Read the status, as GET /api/status does: every part of the rig at once, each row's state (up, look or down) and its words, in groups, with the counts. A down row's words say what to try.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_status(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text(
                "get_status takes no arguments",
            )]);
        }
        CallToolResult::structured(json!({
            "status": crate::status::read(&self.state, Default::default()).await
        }))
    }

    #[tool(description = "Read the accessories, what is plugged into the scope node's computer besides its cameras and the mount, as GET /api/accessories does: the dew heaters, each box with its state, its problem and, while it is ready, the air, whether dew is likely and each heater's level. For dew heaters the box runs the heaters by itself, also while its state is waiting, so nothing is to be stopped for it. get_status has the words for each problem.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_accessories(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text(
                "get_accessories takes no arguments",
            )]);
        }
        tool_result(Ok(json!(accessories::list(&self.state))))
    }

    #[tool(description = "Set the dew heaters' heat, as PUT /api/accessories/{id}/dew does. Only when the observer asks, for the box runs the heaters by itself. Give auto true, or percent with whole numbers from 0 to 100 by socket, such as {\"A\": 50}; a socket left out keeps its level. A level set by hand stays until auto is set again. It moves nothing and may be set while the telescope works. id may be left out with one box. It waits until the box holds what was asked, for up to about half a minute, and answers the accessories as get_accessories does, or says what stands instead.",
        input_schema = rmcp::handler::server::common::schema_for_input::<DewHeatersArguments>().expect("dew heaters schema"),
        output_schema = object_schema())]
    async fn set_dew_heaters(&self, mut arguments: JsonObject) -> CallToolResult {
        let result = async {
            let id = match arguments.remove("id") {
                None | Some(Value::Null) => None,
                Some(Value::String(id)) => Some(id),
                Some(_) => return Err("id must be a string".to_owned()),
            };
            let bytes = Value::Object(arguments).to_string();
            let edit = api::sim_json(Json::<HeatEdit>::from_bytes(bytes.as_bytes()))
                .map_err(|error| error.message)?;
            let heat = edit.heat()?;
            let known = accessories::list(&self.state).accessories.into_iter();
            let heaters = known.filter(|one| one.kind == Kind::DewHeaters);
            let none = "no dew heaters are known here";
            let id = accessory_id(id, heaters.map(|one| one.id), none)?;
            let them = accessories::those(&self.state, &id).map_err(|error| error.message)?;
            them.set_heat(&id, heat)
                .await
                .map_err(|error| error.message)?;
            Ok(json!(accessories::list(&self.state)))
        }
        .await;
        tool_result(result)
    }

    #[tool(description = "Say something of an accessory, as the routes under /api/accessories/{id} do: give exactly one of names, use, forget and tonight. names says what each socket warms, by its letter, in up to 24 letters: `Secondary mirror` and `Finder camera` are the page's own names, and an empty name is for a socket with nothing on it. use true is what `try it again` on Status means: the box is started once the telescope rests, and an imaging plan that waits or is paused counts as no rest, so the answer may still say waiting. forget true is for one that is not plugged in. tonight false leaves it out until the next day, so that nothing is said about it and it is not connected, while the box itself goes on; tonight true takes that back. id may be left out with one accessory. Answers the accessories as get_accessories does.",
        input_schema = rmcp::handler::server::common::schema_for_input::<AccessoryArguments>().expect("accessory schema"),
        output_schema = object_schema())]
    async fn set_accessory(&self, arguments: JsonObject) -> CallToolResult {
        let result = (|| {
            let bytes = Value::Object(arguments).to_string();
            let ask = api::sim_json(Json::<AccessoryArguments>::from_bytes(bytes.as_bytes()))
                .map_err(|error| error.message)?;
            if ask.use_again == Some(false) || ask.forget == Some(false) {
                return Err("use and forget can only be true".to_owned());
            }
            let (use_again, forget) = (ask.use_again.is_some(), ask.forget.is_some());
            let given = [
                ask.names.is_some(),
                use_again,
                forget,
                ask.tonight.is_some(),
            ];
            if given.into_iter().filter(|given| *given).count() != 1 {
                return Err("give exactly one of names, use, forget and tonight".to_owned());
            }
            let known = accessories::list(&self.state).accessories.into_iter();
            let none = "no accessory is known here";
            let id = accessory_id(ask.id, known.map(|one| one.id), none)?;
            let them = accessories::those(&self.state, &id).map_err(|error| error.message)?;
            let done = if use_again {
                them.use_again(&id)
            } else if forget {
                them.forget(&id)
            } else {
                let edit = accessories::Edit {
                    names: ask.names,
                    tonight: ask.tonight,
                    ..Default::default()
                };
                them.say(&id, edit.said()?)
            };
            done.map_err(|error| error.message)?;
            Ok(json!(accessories::list(&self.state)))
        })();
        tool_result(result)
    }

    #[tool(description = "Read the imaging camera's state, description, status, settings and latest imaging frame.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_imaging_camera(&self) -> CallToolResult {
        let view = match self.state.imaging() {
            Some(imaging) => imaging.view(),
            None => crate::imaging::ImagingView::off(),
        };
        CallToolResult::structured(serde_json::to_value(view).expect("imaging view JSON"))
    }

    #[tool(description = "Change the imaging camera's exposure, gain, offset, binning, region, cooler and forwarding settings, as PUT /api/imaging/settings does.",
        input_schema = rmcp::handler::server::common::schema_for_input::<ImagingSettingsArguments>().expect("imaging settings schema"),
        output_schema = object_schema())]
    async fn set_imaging_camera(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            let bytes = Value::Object(arguments).to_string();
            let edit = api::sim_json(Json::<crate::imaging::SettingsEdit>::from_bytes(
                bytes.as_bytes(),
            ))
            .map_err(|error| error.message)?;
            let imaging = self
                .state
                .imaging()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            imaging.set(edit).await.map_err(|refusal| refusal.message)
        }
        .await;
        match result {
            Ok(view) => {
                CallToolResult::structured(serde_json::to_value(view).expect("imaging view JSON"))
            }
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Take one imaging frame, as POST /api/imaging/frame does. It waits until the imaging frame is saved and returns it with a colour JPEG preview.",
        output_schema = object_schema())]
    async fn take_imaging_frame(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text(
                "take_imaging_frame takes no arguments",
            )]);
        }
        let Some(imaging) = self.state.imaging() else {
            return CallToolResult::error(vec![ContentBlock::text(
                "this console takes no imaging frames",
            )]);
        };
        let result = async {
            let view = imaging
                .take("frame")
                .await
                .map_err(|refusal| refusal.message)?;
            let id = view.frame.as_ref().expect("a frame in the view").id;
            Ok::<_, String>(imaging.ended(id).await)
        }
        .await;
        match result {
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
            Ok(frame) if frame.state == "saved" => {
                let id = frame.id;
                let mut view = imaging.view();
                view.frame = Some(frame);
                let mut result = CallToolResult::structured(
                    serde_json::to_value(view).expect("imaging view JSON"),
                );
                if let Some(preview) = imaging.preview(id) {
                    result.content.push(ContentBlock::image(
                        BASE64_STANDARD.encode(preview),
                        "image/jpeg",
                    ));
                }
                result
            }
            Ok(frame) if frame.state == "aborted" => {
                CallToolResult::error(vec![ContentBlock::text("the exposure was aborted")])
            }
            Ok(frame) => CallToolResult::error(vec![ContentBlock::text(
                frame.error.expect("a failed frame carries its error"),
            )]),
        }
    }

    #[tool(description = "Take one preview frame, as POST /api/imaging/preview does: an imaging frame at the settings in force that is shown and never saved, at the console or at the scope node. It waits until the frame is shown and returns it with its colour JPEG preview and its crop, 200 x 200 cells around its brightest part, one pixel a cell.",
        output_schema = object_schema())]
    async fn take_preview_frame(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text(
                "take_preview_frame takes no arguments",
            )]);
        }
        let Some(imaging) = self.state.imaging() else {
            return CallToolResult::error(vec![ContentBlock::text(
                "this console takes no imaging frames",
            )]);
        };
        let result = async {
            let view = imaging
                .take_preview()
                .await
                .map_err(|refusal| refusal.message)?;
            let id = view.frame.as_ref().expect("a frame in the view").id;
            let frame = imaging.ended(id).await;
            Ok::<_, String>((id, frame))
        }
        .await;
        match result {
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
            // A later frame answered in the preview frame's place (FR-009).
            Ok((id, frame)) if frame.id != id => CallToolResult::error(vec![ContentBlock::text(
                "the preview frame was overtaken by another imaging frame",
            )]),
            Ok((id, frame)) if frame.state == "shown" => {
                let mut view = imaging.view();
                view.frame = Some(frame);
                let mut result = CallToolResult::structured(
                    serde_json::to_value(view).expect("imaging view JSON"),
                );
                for picture in [imaging.preview(id), imaging.crop(id)]
                    .into_iter()
                    .flatten()
                {
                    result.content.push(ContentBlock::image(
                        BASE64_STANDARD.encode(picture),
                        "image/jpeg",
                    ));
                }
                result
            }
            Ok((_, frame)) if frame.state == "aborted" => {
                CallToolResult::error(vec![ContentBlock::text("the exposure was aborted")])
            }
            Ok((_, frame)) => CallToolResult::error(vec![ContentBlock::text(
                frame.error.expect("a failed frame carries its error"),
            )]),
        }
    }

    #[tool(description = "Solve the latest imaging frame, as POST /api/imaging/solve does. It waits until the solve ends and returns the imaging camera's state with the solve.",
        output_schema = object_schema())]
    async fn solve_imaging_frame(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text(
                "solve_imaging_frame takes no arguments",
            )]);
        }
        let Some(imaging) = self.state.imaging() else {
            return CallToolResult::error(vec![ContentBlock::text(
                "this console takes no imaging frames",
            )]);
        };
        match imaging.solve().await {
            Err(refusal) => CallToolResult::error(vec![ContentBlock::text(refusal.message)]),
            Ok(view) => {
                let id = view.solve.as_ref().expect("a solve in the view").frame_id;
                let solve = imaging.solved(id).await;
                if solve.state == "solved" {
                    CallToolResult::structured(
                        serde_json::to_value(imaging.view()).expect("imaging view JSON"),
                    )
                } else {
                    let mut words = solve.error.expect("a failed solve carries its error");
                    if let Some(log) = solve.log {
                        if let Ok(mut text) =
                            tokio::fs::read_to_string(imaging.root().join(&log)).await
                        {
                            const LIMIT: usize = 8192;
                            let cut = text.len() > LIMIT;
                            if cut {
                                let end = text.as_bytes()[..LIMIT]
                                    .iter()
                                    .rposition(|&byte| byte == b'\n')
                                    .map_or(0, |end| end + 1);
                                text.truncate(end);
                            }
                            words.push_str(&format!("\nthe imaging solver's log: {log}\n"));
                            words.push_str(&text);
                            if cut {
                                words.push_str("the imaging solver's log is cut at 8192 bytes");
                            }
                        }
                    }
                    CallToolResult::error(vec![ContentBlock::text(words)])
                }
            }
        }
    }

    #[tool(description = "Read the focus reading: the focus region, the focus record, and the reading, best, trend and verdict of the focus aid or the last focus check.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_focus_reading(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            if !arguments.is_empty() {
                return Err("get_focus_reading takes no arguments".to_owned());
            }
            let imaging = self
                .state
                .imaging()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            focus_answer(imaging.view())
        };
        tool_result(result.await)
    }

    #[tool(description = "Start or stop the focus aid, as POST and DELETE /api/imaging/focus do. With star true it follows one focus star in a window and reads the field once when stopped. With check true it takes a focus check, waits until it ends and returns its verdict against the focus record. With star true it also moves the mount at the sky's rate, turning Track on where the telescope points unless Track is on already.",
        input_schema = rmcp::handler::server::common::schema_for_input::<FocusAidArguments>().expect("focus aid schema"),
        output_schema = object_schema())]
    async fn set_focus_aid(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            let Some(on) = arguments.get("on").and_then(Value::as_bool) else {
                return Err("on must be true or false".to_owned());
            };
            if !on {
                if arguments.len() > 1 {
                    return Err("set_focus_aid with on false takes no other argument".to_owned());
                }
                let imaging = self
                    .state
                    .imaging()
                    .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
                return focus_answer(imaging.focus_stop().await);
            }
            // With `on` true the other keys are the route's own body, so the
            // tool refuses with the route's words wherever the words are the
            // console's own (FR-036).
            let mut rest = arguments.clone();
            rest.remove("on");
            let ask: crate::imaging::focus::run::FocusAsk =
                serde_json::from_value(Value::Object(rest)).map_err(|error| error.to_string())?;
            let imaging = self
                .state
                .imaging()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            let (check, star) = (ask.check, ask.star);
            let view = imaging
                .focus_start(ask)
                .await
                .map_err(|refusal| refusal.message)?;
            if !check {
                // With `star` the sky is followed while the aid runs (103).
                let aid = view.focus.as_ref().and_then(|focus| focus.aid.as_ref());
                let Some(since) = aid.map(|aid| aid.since).filter(|_| star) else {
                    return focus_answer(view);
                };
                follow_while_focusing(&self.state, since, "mcp");
                // Read again, so that the answer has `follow`.
                return focus_answer(imaging.view());
            }
            // A focus check: the answer is its verdict, once it has ended.
            match imaging.focus_ended().await {
                Some(focus) => Ok(serde_json::to_value(focus).expect("focus view JSON")),
                None => focus_answer(imaging.view()),
            }
        };
        tool_result(result.await)
    }

    #[tool(description = "Read the finder alignment: for its last imaging frame, where the imaging camera's centre lies from the finder camera's centre as the finder camera sees it (right_deg and up_deg along its frame, separation_deg on the sky, off its frame too), on_frame, middle, done once the centre has held in the middle for two frames in a row, and aim, the aim point's word for that frame. null before the first start.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_finder_alignment(&self, arguments: JsonObject) -> CallToolResult {
        let result = (|| {
            let imaging = self
                .state
                .imaging()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            if !arguments.is_empty() {
                return Err("get_finder_alignment takes no arguments".to_owned());
            }
            Ok(json!({"align": imaging.view().align}))
        })();
        tool_result(result)
    }

    #[tool(description = "Start or stop the finder alignment, as POST and DELETE /api/imaging/align do: imaging frames under the imaging camera's lease, each solved and paired with the finder camera's live solve. It moves nothing: the observer turns the finder camera's ring screws, with Track off. Read get_finder_alignment every few seconds until done.",
        input_schema = rmcp::handler::server::common::schema_for_input::<AlignArguments>().expect("finder alignment schema"),
        output_schema = object_schema())]
    async fn set_finder_alignment(&self, mut arguments: JsonObject) -> CallToolResult {
        let result = async {
            let imaging = self
                .state
                .imaging()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            let Some(on) = arguments.get("on").and_then(Value::as_bool) else {
                return Err("on must be true or false".to_owned());
            };
            let view = if on {
                arguments.remove("on");
                let ask: crate::imaging::align::AlignAsk =
                    serde_json::from_value(Value::Object(arguments))
                        .map_err(|error| error.to_string())?;
                imaging
                    .align_start(ask)
                    .await
                    .map_err(|refusal| refusal.message)?
            } else {
                if arguments.len() > 1 {
                    return Err(
                        "set_finder_alignment with on false takes no other argument".to_owned()
                    );
                }
                imaging.align_stop().await
            };
            Ok(json!({"align": view.align}))
        }
        .await;
        tool_result(result)
    }

    #[tool(description = "Read the finder camera's focus aid: the size of the finder camera's stars in its pixels, the median half-flux diameter of the last three readings, the best so far, the trend since the last change, found once the reading has been through focus and back, and the stars the scope node detected in the last frame. null before the first start.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_finder_focus(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text(
                "get_finder_focus takes no arguments",
            )]);
        }
        CallToolResult::structured(json!({"focus": self.state.finder_focus().view()}))
    }

    #[tool(description = "Start or stop the finder camera's focus aid, as POST and DELETE /api/finder-camera/focus do: raw frames of the finder camera measured beside the live solve, which goes on. It moves nothing and changes no setting of the observing session: the observer turns the finder camera's focuser. While it runs, the console holds an automatic exposure or gain at the value it was using; a change made by the observer ends the run. Read get_finder_focus every few seconds.",
        input_schema = rmcp::handler::server::common::schema_for_input::<FinderFocusArguments>().expect("finder camera focus schema"),
        output_schema = object_schema())]
    async fn set_finder_focus(&self, arguments: JsonObject) -> CallToolResult {
        let result = (|| {
            let Some(on) = arguments.get("on").and_then(Value::as_bool) else {
                return Err("on must be true or false".to_owned());
            };
            if arguments.len() > 1 {
                return Err("set_finder_focus takes on and nothing else".to_owned());
            }
            let focus = self.state.finder_focus();
            let view = if on {
                Some(
                    focus
                        .start(
                            self.state.link(),
                            self.state.session(),
                            self.state.clock.clone(),
                        )
                        .map_err(|refusal| refusal.message)?,
                )
            } else {
                focus.stop()
            };
            Ok(json!({"focus": view}))
        })();
        tool_result(result)
    }

    #[tool(description = "List the calibration library's master darks and master flats, the set being taken, and what matches the latest imaging frame.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn list_calibration(&self) -> CallToolResult {
        let view = match self.state.calibration() {
            None => CalibrationView::empty(),
            Some(calibration) => self
                .state
                .imaging()
                .and_then(|imaging| imaging.view().calibration)
                .unwrap_or_else(|| calibration.view(None)),
        };
        CallToolResult::structured(serde_json::to_value(view).expect("calibration view JSON"))
    }

    #[tool(description = "Take a set of darks with the telescope covered and add their master dark to the calibration library, as POST /api/imaging/calibration/darks does; anyway: true passes the dark test. It answers once the set has started; read its progress with list_calibration.",
        input_schema = rmcp::handler::server::common::schema_for_input::<DarksArguments>().expect("darks schema"),
        output_schema = object_schema())]
    async fn take_darks(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            let calibration = self
                .state
                .calibration()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            let bytes = Value::Object(arguments).to_string();
            let request = api::sim_json(Json::<DarksRequest>::from_bytes(bytes.as_bytes()))
                .map_err(|error| error.message)?;
            let view = calibration
                .take_darks(request)
                .await
                .map_err(|refusal| refusal.message)?;
            Ok(serde_json::to_value(view).expect("calibration view JSON"))
        };
        tool_result(result.await)
    }

    #[tool(description = "Take a set of flats of a lit flat panel, or with darks: true the darks that finish them, as POST /api/imaging/calibration/flats does; anyway: true passes the dark test of those darks. It answers once the step has started; read its progress with list_calibration.",
        input_schema = rmcp::handler::server::common::schema_for_input::<FlatsArguments>().expect("flats schema"),
        output_schema = object_schema())]
    async fn take_flats(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            let calibration = self
                .state
                .calibration()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            let bytes = Value::Object(arguments).to_string();
            let request = api::sim_json(Json::<FlatsRequest>::from_bytes(bytes.as_bytes()))
                .map_err(|error| error.message)?;
            let view = calibration
                .take_flats(request)
                .await
                .map_err(|refusal| refusal.message)?;
            Ok(serde_json::to_value(view).expect("calibration view JSON"))
        };
        tool_result(result.await)
    }

    #[tool(description = "Start or stop the live stack of subs, as POST and DELETE /api/imaging/stack do. With on true it also takes reject, focus_gate, gains, stretch and subs, the count of stacked subs it ends and saves at; on a running stack it changes gains, stretch and subs.",
        input_schema = rmcp::handler::server::common::schema_for_input::<StackingArguments>().expect("stacking schema"),
        output_schema = object_schema())]
    async fn set_stacking(&self, mut arguments: JsonObject) -> CallToolResult {
        let result = async {
            let on = arguments
                .get("on")
                .and_then(Value::as_bool)
                .ok_or_else(|| "on must be true or false".to_owned())?;
            if !on && arguments.len() > 1 {
                return Err("on false takes no other argument".to_owned());
            }
            // Judge the route body's shape before checking for imaging, and
            // remove the tool-only key before StartRequest's unknown-key check.
            arguments.remove("on");
            let request = if on {
                serde_json::from_value::<StartRequest>(Value::Object(arguments))
                    .map_err(|error| error.to_string())?
            } else {
                StartRequest::default()
            };
            let stacker = self
                .state
                .stack()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            // While an imaging plan runs the stack is the plan's run's: stopping
            // it would end the run behind the plan's back (092 FR-022).
            if !on {
                self.state
                    .imaging()
                    .ok_or_else(|| "this console takes no imaging frames".to_owned())?
                    .refuse_for_plan()
                    .map_err(|refusal| refusal.message)?;
            }
            let view = if on {
                Some(
                    stacker
                        .start(request, self.state.target_label().as_deref())
                        .await
                        .map_err(|refusal| refusal.message)?,
                )
            } else {
                stacker.stop().await
            };
            Ok(view.map_or_else(
                || json!({"state":"none"}),
                |view| serde_json::to_value(view).expect("stack view JSON"),
            ))
        };
        tool_result(result.await)
    }

    #[tool(description = "Read the live stack: its state, counts, dropped subs by reason and, when it has one, its picture as a colour JPEG.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_stack(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text("get_stack takes no arguments")]);
        }
        let stacker = self.state.stack();
        let view = stacker.as_ref().and_then(|stacker| stacker.view());
        let mut result = CallToolResult::structured(view.map_or_else(
            || json!({"state":"none"}),
            |view| serde_json::to_value(view).expect("stack view JSON"),
        ));
        if let Some(stacker) = stacker {
            if let Some(preview) =
                tokio::task::spawn_blocking(move || stacker.preview_within(display::MCP_WIDTH))
                    .await
                    .expect("stack preview task")
            {
                result.content.push(ContentBlock::image(
                    BASE64_STANDARD.encode(preview),
                    "image/jpeg",
                ));
            }
        }
        result
    }

    #[tool(description = "Set what steers the tracker during a live stack, as PUT /api/imaging/steering does: on, smear_px, step_share and rate_share, each optional. Read the result in the steering part of get_imaging_camera.",
        input_schema = rmcp::handler::server::common::schema_for_input::<SteeringArguments>().expect("steering schema"),
        output_schema = object_schema())]
    async fn set_steering(&self, arguments: JsonObject) -> CallToolResult {
        let result = (|| {
            let edit = serde_json::from_value::<SteeringEdit>(Value::Object(arguments))
                .map_err(|error| error.to_string())?;
            let imaging = self
                .state
                .imaging()
                .ok_or_else(|| "this console takes no imaging frames".to_owned())?;
            let view = crate::imaging::routes::apply_steering(&imaging, edit)?;
            Ok(serde_json::to_value(view).expect("imaging view JSON"))
        })();
        tool_result(result)
    }

    #[tool(description = "Move a real telescope to the session's target and start an imaging run there, as POST /api/imaging/run does: GoTo, tracking, a first imaging frame, a focus check, centring on the imaging camera's sensor, and stacking until it is stopped or reaches a limit. Set the target first with set_target. Answers at once with the run in state slewing; read get_imaging_run every few seconds until state is ended. In state focus_pause the run waits up to 15 minutes for continue_imaging_run. With a session kind set and a setup step it needs not done, it first answers started false with warnings and starts nothing; call it again with anyway true to go on.",
        input_schema = rmcp::handler::server::common::schema_for_input::<ImagingRunArguments>().expect("imaging run schema"),
        output_schema = object_schema())]
    async fn start_imaging_run(&self, arguments: JsonObject) -> CallToolResult {
        let result: Result<Value, String> = async {
            self.state.limit_move()?;
            let anyway = anyway(&arguments)?;
            let mut run_arguments = arguments.clone();
            run_arguments.remove("anyway");
            let request = serde_json::from_value::<RunRequest>(Value::Object(run_arguments))
                .map_err(|error| error.to_string())?;
            let runner = self
                .state
                .imaging_runner()
                .ok_or_else(|| "this console runs no imaging runs".to_owned())?;
            if let Some(warning) = self.setup_warning("start_imaging_run", anyway).await {
                return Ok(warning);
            }
            api::start_motion(&self.state, "mcp", "start_imaging_run", || async {
                runner
                    .start(request, By::Mcp)
                    .await
                    .map(|_| ())
                    .map_err(|refusal| api::ApiError::new(refusal.status, refusal.message))
            })
            .await
            .map_err(|error| error.message)?;
            Ok(json!({"run": runner.view()}))
        }
        .await;
        self.log_start("start_imaging_run", &Value::Object(arguments), &result);
        match result {
            Ok(value) => match value.get("run") {
                Some(run) => field_result("run", run.clone()),
                None => CallToolResult::structured(value),
            },
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "End the imaging run and save its stack, as DELETE /api/imaging/run does. It stops the mount only while the run still slews: call stop for that. Answers once the run has ended, which takes the stack's save and, during a re-centre, up to about 7 s more; with no run on it answers the last run unchanged.",
        output_schema = object_schema())]
    async fn stop_imaging_run(&self, arguments: JsonObject) -> CallToolResult {
        if !arguments.is_empty() {
            return CallToolResult::error(vec![ContentBlock::text(
                "stop_imaging_run takes no arguments",
            )]);
        }
        let Some(runner) = self.state.imaging_runner() else {
            return CallToolResult::error(vec![ContentBlock::text(
                "this console runs no imaging runs",
            )]);
        };
        field_result(
            "run",
            serde_json::to_value(runner.stop().await).expect("imaging run JSON"),
        )
    }

    #[tool(description = "Go on from a focus pause of the imaging run, as POST /api/imaging/run/continue does: with anyway false, focus is checked again; with anyway true, the run goes on unchecked. Only valid in state focus_pause. An agent with nobody at the focuser should ask the observer, or pass anyway true.",
        input_schema = rmcp::handler::server::common::schema_for_input::<ImagingRunContinueArguments>().expect("imaging run continue schema"),
        output_schema = object_schema())]
    async fn continue_imaging_run(&self, arguments: JsonObject) -> CallToolResult {
        let result: Result<Value, String> = (|| {
            let edit =
                serde_json::from_value::<ImagingRunContinueArguments>(Value::Object(arguments))
                    .map_err(|error| error.to_string())?;
            let runner = self
                .state
                .imaging_runner()
                .ok_or_else(|| "this console runs no imaging runs".to_owned())?;
            let run = runner
                .resume(edit.anyway)
                .map_err(|refusal| refusal.message)?;
            Ok(serde_json::to_value(run).expect("imaging run JSON"))
        })();
        match result {
            Ok(run) => field_result("run", run),
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Read the imaging run: state (focus_pause needs continue_imaging_run; ended is final), ended.reason and ended.message once over, warnings, the focus verdict, the centring offset, counts of subs stacked and dropped by reason, limit_at for when the time limit ends it, and its message for the observer. null before the first run.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_imaging_run(&self) -> CallToolResult {
        let run = self.state.imaging_runner().and_then(|runner| runner.view());
        field_result("run", serde_json::to_value(run).expect("imaging run JSON"))
    }

    #[tool(description = "Set the imaging plan, as PUT /api/imaging/plan does: items is a list of targets, each a catalog id, a planet's name or a sky position with one of duration_s, until_set or subs and optional keep_subs; an empty list clears the plan and answers plan null. Optional mosaic makes an item a grid of panels around a catalog object, for a picture larger than one imaging frame: each panel kept is a target of the plan with its own duration_s or subs, and the limit of 20 counts them. Without step_arcmin or grid the panels are laid along the camera's frame as it will lie while the panels are photographed, numbered along each row from the upper left of the camera's picture. The first stacked photo fixes that grid; on a fixed one a panel is photographed only while its cell lies inside the frame, so what is left may wait for the same hours on another night, and the night is planned around its hours. nights asks for more light, each night taking every panel. step_arcmin instead sets the panels that far apart with north up, at any hour. The view's mosaics lists each one with its grid; to set a list again send a mosaic once, as its mosaics entry's request, never as its panels. The console does not join the panels: each saves its own stacks, so join them outside it. Answers the plan's view, or the route's refusal as a tool error. It is rate-limited and logged.",
        input_schema = rmcp::handler::server::common::schema_for_input::<SetImagingPlanArguments>().expect("imaging plan set schema"),
        output_schema = object_schema())]
    async fn set_imaging_plan(&self, arguments: JsonObject) -> CallToolResult {
        let result: Result<Value, String> = async {
            let plan = imaging_plan(&self.state)?;
            self.state.limit_move()?;
            let items = plan.validate(&Value::Object(arguments.clone()))?;
            let view = plan.set(items).map_err(|refusal| refusal.message)?;
            Ok(json!({"plan": view}))
        }
        .await;
        self.log_start("set_imaging_plan", &Value::Object(arguments), &result);
        match result {
            Ok(value) => field_result("plan", value["plan"].clone()),
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Start the imaging plan, as POST /api/imaging/plan/start does, answering the plan's view. A start begins every target from zero, but a mosaic that is set again on its own grid keeps what it has when that new list is started, and carry_on true starts an ended plan again with what each target has already stacked, so that only what is left is imaged, as for a mosaic that needs another night, with the camera set as it was for the list but for what was set since the plan ended; it is refused for a plan that has not ended, has every target done, or has given every target its time for this night. With a session kind set and a setup step it needs not done, it first answers started false with warnings and starts nothing; call it again with anyway true to go on. It is rate-limited and logged. While a plan runs, stop_imaging_run ends it and rests the telescope if the plan is set to rest at its end (rest_at_end), set_stacking off is refused, and stop ends it with nothing moved.",
        input_schema = rmcp::handler::server::common::schema_for_input::<StartImagingPlanArguments>().expect("imaging plan start schema"),
        output_schema = object_schema())]
    async fn start_imaging_plan(&self, arguments: JsonObject) -> CallToolResult {
        let result: Result<Value, String> = async {
            let plan = imaging_plan(&self.state)?;
            self.state.limit_move()?;
            let anyway = anyway(&arguments)?;
            let carry_on = flag(&arguments, "carry_on")?;
            let known = |key: &&String| matches!(key.as_str(), "anyway" | "carry_on");
            if let Some(key) = arguments.keys().find(|key| !known(key)) {
                return Err(format!("unknown key {key}"));
            }
            if let Some(warning) = self.plan_setup_warning(anyway, carry_on).await {
                return Ok(warning);
            }
            let started = if carry_on {
                plan.carry_on(By::Mcp).await
            } else {
                plan.start(By::Mcp).await
            };
            let view = started.map_err(|refusal| refusal.message)?;
            Ok(json!({"plan": view}))
        }
        .await;
        self.log_start("start_imaging_plan", &Value::Object(arguments), &result);
        match result {
            Ok(value) => match value.get("plan") {
                Some(plan) => field_result("plan", plan.clone()),
                None => CallToolResult::structured(value),
            },
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Stop the imaging plan, as POST /api/imaging/plan/stop does: rest must be true or false, and must be given; ask the observer whether to rest the telescope before calling. When the plan's rest_at_end is false the observer chose no rest, so send rest false unless the observer asks for the rest. Answers the plan's view at once. It is logged and never rate-limited. While a plan runs, stop_imaging_run ends it and rests the telescope if the plan is set to rest at its end (rest_at_end), set_stacking off is refused, and stop ends it with nothing moved.",
        input_schema = rmcp::handler::server::common::schema_for_input::<StopImagingPlanArguments>().expect("imaging plan stop schema"),
        output_schema = object_schema())]
    async fn stop_imaging_plan(&self, arguments: JsonObject) -> CallToolResult {
        let result: Result<Value, String> = (|| {
            let plan = imaging_plan(&self.state)?;
            let rest = arguments
                .get("rest")
                .and_then(Value::as_bool)
                .ok_or_else(|| "rest must be true or false".to_owned())?;
            if let Some(key) = arguments.keys().find(|key| *key != "rest") {
                return Err(format!("unknown key {key}"));
            }
            Ok(json!({"plan": plan.stop(rest)}))
        })();
        self.state.log_call(
            "stop_imaging_plan",
            &Value::Object(arguments),
            result.as_ref().map_err(String::as_str),
        );
        match result {
            Ok(value) => field_result("plan", value["plan"].clone()),
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Read the imaging plan, as GET /api/imaging/plan does: its state, by, items, current run, rest, next run (a target to rise, or a refused start that is tried again every minute for up to five), night, expected runs, disk need and free space, alerts, message and ended; null before any plan. With a mosaic, each of its items says which panel it is and mosaics lists the mosaics; an item's saved_runs are its runs that saved a stack, to be joined outside the console, and cut_runs those cut off, which may have none. While a plan runs, stop_imaging_run ends it and rests the telescope if the plan is set to rest at its end (rest_at_end), set_stacking off is refused, and stop ends it with nothing moved.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_imaging_plan(&self) -> CallToolResult {
        let result = imaging_plan(&self.state).map(|plan| plan.view());
        match result {
            Ok(view) => field_result(
                "plan",
                serde_json::to_value(view).expect("imaging plan JSON"),
            ),
            Err(reason) => CallToolResult::error(vec![ContentBlock::text(reason)]),
        }
    }

    #[tool(description = "Read the setup checklist, as GET /api/setup does: the session kind, its steps in order, each with its state (done, not_done or skipped), reason, what is unavailable without it and any result kept from an earlier night, the next step, the counts and the named resets. With no kind set it lists no steps and needs_kind is true.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn setup_status(&self) -> CallToolResult {
        CallToolResult::structured(json!({
            "setup": crate::setup::checklist(&self.state).await
        }))
    }

    #[tool(description = "Read the setup checklist's next step: step, as setup_status gives it; do, the tools that start its procedure; hands, true when the observer's hands are needed, then point the observer to page, the link to the console's page for it. next is null when every step is done or skipped, or no kind is set.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn setup_next_step(
        &self,
        context: rmcp::service::RequestContext<rmcp::RoleServer>,
    ) -> CallToolResult {
        let setup = crate::setup::checklist(&self.state).await;
        let next = setup.next.and_then(|id| {
            let kind = setup.kind?;
            let step = setup.steps.iter().find(|step| step.id == id)?;
            let (tools, hands, path) = crate::setup::procedure(id, kind);
            Some(json!({
                "step": step,
                "do": tools,
                "hands": hands,
                "page": format!("http://{}{path}", host(&context))
            }))
        });
        CallToolResult::structured(json!({"next": next}))
    }

    #[tool(description = "Read the finder camera's exposure, gain and sigma, each with its recommended value, whether it is an override and, for the exposure and gain, auto_now, the value the automatic control last used; and held, what the finder camera's focus aid holds while it runs; as GET /api/overrides does.",
        output_schema = object_schema(), annotations(read_only_hint = true))]
    async fn get_overrides(&self) -> CallToolResult {
        CallToolResult::structured(
            serde_json::to_value(crate::overrides::view(
                &self.state.session(),
                self.state.clock.now(),
            ))
            .expect("overrides view JSON"),
        )
    }

    #[tool(description = "Set the session kind, visual or imaging, as PUT /api/setup/kind does, and answer the setup checklist. It clears nothing. A switch while an imaging run, a stack, the focus aid or the finder alignment runs is refused, naming it, until called again with stop true, which stops it first, the run saving its stack.",
        input_schema = rmcp::handler::server::common::schema_for_input::<SessionKindArguments>().expect("session kind schema"),
        output_schema = object_schema())]
    async fn set_session_kind(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            let edit = api::sim_json(Json::<crate::setup::KindEdit>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .map_err(|error| error.message)?;
            let setup = crate::setup::set_kind(&self.state, edit)
                .await
                .map_err(|(error, _)| error.message)?;
            Ok(json!({"setup": setup}))
        }
        .await;
        tool_result(result)
    }

    #[tool(description = "Act on one step of the setup checklist, as POST /api/setup/steps/{id} does: skip or unskip it; keep or redo a result kept from an earlier night; on equipment, push_to_only or with_mount; redo on a kept imaging_focus or line_up sets aside what it kept until keep, Start setup again or tonight's result, and answers 409 while an imaging run, the stack, the focus aid or the finder alignment runs unless stop true. Answers the setup checklist.",
        output_schema = object_schema())]
    async fn set_setup_step(
        &self,
        Parameters(args): Parameters<SetupStepArguments>,
    ) -> CallToolResult {
        tool_result(
            crate::setup::act(
                &self.state,
                &args.step,
                &args.action,
                args.stop.unwrap_or(false),
            )
            .await
            .map(|setup| json!({"setup": setup}))
            .map_err(|(error, _)| error.message),
        )
    }

    #[tool(description = "Reset by name, as POST /api/setup/reset does: what setup, Start setup again, re-opens every step and clears nothing; what aim_point, Forget aim point, clears the aim point and its aim readings; what optics, I changed the optics, re-opens the focus and line-up steps, sets aside their kept results and the master flats taken until now, ends flats not yet finished, without asking for stop, and forgets tonight's focus record and the imaging scale; with an imaging run, the stack, the focus aid or the finder alignment running it answers 409 unless stop true. Answers the setup checklist.",
        input_schema = rmcp::handler::server::common::schema_for_input::<ResetSetupArguments>().expect("setup reset schema"),
        output_schema = object_schema())]
    async fn reset_setup(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            let ask = api::sim_json(Json::<crate::setup::ResetAsk>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .map_err(|error| error.message)?;
            let setup = crate::setup::reset(&self.state, &ask.what, ask.stop)
                .await
                .map_err(|(error, _)| error.message)?;
            Ok(json!({"setup": setup}))
        }
        .await;
        tool_result(result)
    }

    #[tool(description = "Set one of the finder camera's settings as an override, as PUT /api/session's camera_settings does: setting finder_camera.exposure_ms, finder_camera.gain or finder_camera.sigma, value a number, or auto for the exposure or gain. Answers the observing session.",
        output_schema = object_schema())]
    async fn set_override(
        &self,
        Parameters(args): Parameters<OverrideArguments>,
    ) -> CallToolResult {
        let result = (|| {
            if !crate::overrides::SETTINGS.contains(&args.setting.as_str()) {
                return Err(format!("unknown setting {:?}", args.setting));
            }
            let key = args
                .setting
                .strip_prefix("finder_camera.")
                .expect("known setting");
            let body = json!({"camera_settings": {key: args.value}});
            let Json(edit) = Json::<SessionEdit>::from_bytes(body.to_string().as_bytes())
                .map_err(|error| api::session_edit_error(error).message)?;
            api::edit_session(&self.state, edit)
                .map(|session| json!(session))
                .map_err(|error| error.message)
        })();
        tool_result(result)
    }

    #[tool(description = "Return one of the finder camera's settings to its recommended value, as DELETE /api/overrides/{setting} does: setting finder_camera.exposure_ms, finder_camera.gain or finder_camera.sigma. Answers the overrides as get_overrides does.",
        output_schema = object_schema())]
    async fn clear_override(
        &self,
        Parameters(args): Parameters<ClearOverrideArguments>,
    ) -> CallToolResult {
        tool_result(
            crate::overrides::clear(&self.state, &args.setting)
                .map(|view| json!(view))
                .map_err(|error| error.message),
        )
    }

    #[tool(description = "Set the aim point as the page's tap does, as POST /api/aim does: frame_id, a star frame whose preview the console still holds, such as get_pointing's frame_id (while the call answers that the console no longer holds that frame, read get_pointing again and call again), and x and y, a pixel of the finder camera's frame; the aim point becomes the star in that preview nearest it, within 10 pixels. Centre a bright star in the eyepiece first. Answers the observing session.",
        input_schema = rmcp::handler::server::common::schema_for_input::<AimPointArguments>().expect("aim point schema"),
        output_schema = object_schema())]
    async fn set_aim_point(&self, arguments: JsonObject) -> CallToolResult {
        let result = (|| {
            let tap = api::sim_json(Json::<api::AimTap>::from_bytes(
                Value::Object(arguments).to_string().as_bytes(),
            ))
            .map_err(|error| error.message)?;
            api::aim_tap(&self.state, tap.frame_id, tap.x, tap.y)
                .map(|session| json!(session))
                .map_err(|error| error.message)
        })();
        tool_result(result)
    }

    #[tool(description = "Move a real telescope to a spot a quarter turn or more round on the azimuth axis from tonight's syncs and solve once there, as POST /api/model/second-sync does, through the console's guarded GoTo, so the pointing model can fit the base tilt. Needs tonight's first sync. It is rate-limited and logged, and answers at once with started true.",
        output_schema = object_schema())]
    async fn start_second_sync(&self, arguments: JsonObject) -> CallToolResult {
        let result = async {
            self.state.limit_move()?;
            api::start_second_sync(&self.state, "mcp")
                .await
                .map_err(|error| error.message)?;
            Ok(json!({"started": true}))
        }
        .await;
        self.state.log_call(
            "start_second_sync",
            &Value::Object(arguments),
            result.as_ref().map_err(String::as_str),
        );
        tool_result(result)
    }
}

#[tool_handler(router = self.tool_router)]
impl ServerHandler for Console {
    async fn call_tool(
        &self,
        request: rmcp::model::CallToolRequestParams,
        context: rmcp::service::RequestContext<rmcp::RoleServer>,
    ) -> Result<rmcp::model::CallToolResponse, rmcp::ErrorData> {
        let name = request.name.clone();
        let arguments = request.arguments.clone().unwrap_or_default();
        let host = host(&context);
        let call = rmcp::handler::server::tool::ToolCallContext::new(self, request, context);
        let mut response = self.tool_router.call(call).await?;
        let rmcp::model::CallToolResponse::Complete(result) = &mut response else {
            return Ok(response);
        };
        if result.is_error != Some(true)
            && result
                .structured_content
                .as_ref()
                .and_then(|value| value.get("started"))
                != Some(&Value::Bool(false))
        {
            let watch = watch(&name, &arguments);
            if let Some((path, hint)) = watch {
                result.content.push(ContentBlock::text(format!(
                    "Watch: http://{host}{path} · {hint}"
                )));
            }
            self.record_activity(&name, &arguments, watch.map(|(path, _)| path));
        }
        Ok(response)
    }

    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build())
            .with_server_info(Implementation::new("finder", env!("CARGO_PKG_VERSION")))
            .with_instructions(concat!(
                "A night can be done on the console's page alone; you are optional. ",
                "When a result carries a Watch link, offer it to the observer. ",
                "A Watch link opens on the console's own machine and on any device paired with the console; ",
                "a device that is not paired asks for the console token first, then opens it. ",
                "To walk setup, call setup_next_step; when hands is true, point the observer to its page link; ",
                "relay warnings and ask before passing anyway."
            ))
    }
}
