//! Tests that drive the simulated mount in paused time: GoTo, the pointing model,
//! tracking, Stop and the watchdog, the simulate-mode routes, and the whole-night scenario.

#[allow(dead_code, unused_imports)]
#[path = "../support/mod.rs"]
mod support;

mod aim_held;
mod centre;
mod centre_aim;
mod centre_doubt;
mod centre_idle;
mod centre_run;
mod centre_tap;
mod dead_zone;
mod goto;
mod imaging_align_track;
mod imaging_focus_altitude;
mod imaging_plan;
mod imaging_plan_guard;
mod imaging_plan_hours;
mod imaging_plan_kept;
mod imaging_plan_laid_anew;
mod imaging_plan_stop_first;
mod imaging_run;
mod imaging_run_centring;
mod imaging_run_go_back;
mod imaging_run_stack;
mod imaging_track;
mod model;
mod mount_calls;
mod mount_identity;
mod mount_sky;
mod mount_sky_night;
mod night;
mod nudge;
mod nudge_track;
mod nudge_views;
mod planet_centring;
mod planet_readers;
mod planets;
mod recording_raw;
mod setup_goto;
mod sim_answers;
mod sim_hands;
mod sim_power_cycle;
mod simulate;
mod sky_positions;
mod steering;
mod steering_cap;
mod steering_claim;
mod steering_gap;
mod steering_stack;
mod steering_steady;
mod steering_unsteady;
mod stop;
mod track_pause;
mod tracking;
