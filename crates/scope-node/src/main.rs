use clap::Parser;
use scope_node::{
    accessories::Accessories,
    clock::SystemClock,
    config::{Adapter, Config, ImagingAdapter, ImagingConfig},
    health::LinuxHost,
    imaging::{
        indi::IndiCamera, probe as imaging_probe, synthetic::SyntheticImagingCamera, ImagingCamera,
    },
    indi_finder::IndiFinder,
    mount::{
        skywatcher::{
            probe,
            serial::{Port, Serial},
            MountLink,
        },
        Mount,
    },
    rpicam::RpicamCamera,
    service::NodeService,
    shutdown::Shutdown,
    synthetic::SyntheticCamera,
    Camera, Settings,
};
use std::{path::PathBuf, process::ExitCode, sync::Arc};
use tokio::signal::unix::{signal, SignalKind};

#[derive(Parser)]
#[command(about = "Capture and detect stars on the scope node")]
struct Args {
    #[arg(long, default_value = "/etc/scope-node/config.toml")]
    config: PathBuf,
    /// Print the validated config with the token masked, then exit.
    #[arg(long)]
    check_config: bool,
    /// Read and print the motor board's bring-up report, then exit.
    #[arg(long, value_name = "DEVICE", conflicts_with = "check_config")]
    probe_mount: Option<PathBuf>,
    /// Describe the imaging camera, take three exposures and print their
    /// timing, then exit.
    #[arg(long, conflicts_with_all = ["check_config", "probe_mount"])]
    probe_camera: bool,
    /// The probe's exposure in milliseconds.
    #[arg(long, requires = "probe_camera", default_value_t = 1000.0)]
    probe_exposure_ms: f64,
}

#[tokio::main(worker_threads = 2)]
async fn main() -> ExitCode {
    match start(Args::parse()).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("scope-node: {error}");
            ExitCode::FAILURE
        }
    }
}

async fn start(args: Args) -> Result<(), Box<dyn std::error::Error>> {
    if let Some(device) = args.probe_mount {
        print!("{}", probe(Serial::open(&device)?).await?);
        return Ok(());
    }
    if args.probe_camera {
        let config = Config::load(&args.config)?;
        let imaging = config
            .imaging
            .as_ref()
            .ok_or("no [imaging] table in the config")?;
        run_probe(imaging, args.probe_exposure_ms).await?;
        return Ok(());
    }
    let config = Config::load(&args.config)?;
    if args.check_config {
        print!("{}", config.masked());
        if config.adapter == Adapter::Indi {
            print!(
                "\n[indi]\n{}",
                config.indi.clone().unwrap_or_default().printed()
            );
        }
        match &config.mount {
            Some(mount) => print!("\n[mount]\n{}", toml::to_string(mount)?),
            None => println!("\n# no mount configured"),
        }
        match &config.imaging {
            Some(imaging) => print!("\n[imaging]\n{}", imaging.printed()),
            None => println!("\n# no imaging camera configured"),
        }
        return Ok(());
    }
    let settings = config.settings();
    match config.adapter {
        Adapter::Rpicam => {
            serve(
                RpicamCamera::discover(config.mode).await?,
                settings,
                &config,
            )
            .await
        }
        Adapter::Simulated => {
            serve(
                SyntheticCamera::new(Arc::new(SystemClock)),
                settings,
                &config,
            )
            .await
        }
        Adapter::Indi => {
            let indi = config.indi.clone().unwrap_or_default();
            let camera = IndiCamera::tcp(
                indi.address(),
                indi.device.clone(),
                indi.neutral_controls(),
                Arc::new(SystemClock),
            );
            serve(
                IndiFinder::discover(camera, config.mode).await?,
                settings,
                &config,
            )
            .await
        }
    }
}

/// Describe the imaging camera the `[imaging]` table names and time three
/// exposures of `exposure_ms` (US8), to standard output. The camera is built
/// as `serve` builds it; each adapter builds its own, because the port has no
/// implementation for a boxed camera.
async fn run_probe(
    imaging: &ImagingConfig,
    exposure_ms: f64,
) -> Result<(), scope_node::imaging::ImagingError> {
    // One probe over whichever camera the table names, written to standard
    // output one line at a time.
    async fn probe(
        camera: &(dyn ImagingCamera + '_),
        clock: &SystemClock,
        exposure_ms: f64,
    ) -> Result<(), scope_node::imaging::ImagingError> {
        imaging_probe::run(camera, clock, exposure_ms, &mut std::io::stdout()).await
    }
    let clock = Arc::new(SystemClock);
    match imaging.adapter {
        ImagingAdapter::Indi => {
            probe(
                &IndiCamera::tcp(
                    imaging.address(),
                    imaging.device.clone(),
                    imaging.neutral_controls(),
                    clock.clone(),
                ),
                &clock,
                exposure_ms,
            )
            .await
        }
        ImagingAdapter::Simulated => {
            probe(
                &SyntheticImagingCamera::new(clock.clone()),
                &clock,
                exposure_ms,
            )
            .await
        }
    }
}

async fn serve(
    camera: impl Camera + 'static,
    settings: Settings,
    config: &Config,
) -> Result<(), Box<dyn std::error::Error>> {
    // Taken before the listener binds, so a signal from then on stops the mount.
    let mut terminate = signal(SignalKind::terminate())?;
    let mut interrupt = signal(SignalKind::interrupt())?;
    let clock = Arc::new(SystemClock);
    let mount: Option<Arc<dyn Mount>> = if let Some(mount) = &config.mount {
        let port = Port::new(&mount.device);
        Some(MountLink::start(
            Box::new(move || port.open()),
            clock.clone(),
        ))
    } else {
        None
    };
    let service = NodeService::with_controls_and_mount(
        camera,
        clock.clone(),
        &config.token,
        settings,
        Default::default(),
        mount,
    )?
    .with_host(LinuxHost::for_config(config));
    // The imaging camera the `[imaging]` table names, attached beside the
    // finder camera. The adapter connects at its first use, so the node
    // starts whether or not the INDI server is up.
    let service = match &config.imaging {
        Some(imaging) => {
            let service = match imaging.adapter {
                ImagingAdapter::Indi => service.with_imaging(IndiCamera::tcp(
                    imaging.address(),
                    imaging.device.clone(),
                    imaging.neutral_controls(),
                    clock.clone(),
                )),
                ImagingAdapter::Simulated => {
                    service.with_imaging(SyntheticImagingCamera::new(clock.clone()))
                }
            };
            // US7: the folder of the node's own copy of each saved frame.
            match &imaging.save_dir {
                Some(dir) => service.with_imaging_save_dir(dir.clone()),
                None => service,
            }
        }
        None => service,
    };
    // What is plugged in is found by its USB name; the config names none of it.
    let service = service.with_accessories(Accessories::of_this_computer());
    let (stop_serving, stopped) = tokio::sync::oneshot::channel::<()>();
    let mut server = tokio::spawn(
        tonic::transport::Server::builder()
            .add_routes(service.routes())
            .serve_with_shutdown(config.listen, async {
                let _ = stopped.await;
            }),
    );
    let name = tokio::select! {
        served = &mut server => return Ok(served??),
        _ = terminate.recv() => "SIGTERM",
        _ = interrupt.recv() => "SIGINT",
    };
    // Take no new call, refuse every move, and stop the mount within the
    // bound. A later signal is not read: the stop runs to its end or the bound.
    let _ = stop_serving.send(());
    let stopped = service.shut_down().await;
    eprintln!("scope-node: {name}: {stopped}");
    // Exit here: the server would wait for every open stream, such as the
    // console's frames, and the runtime for any blocking task still running.
    std::process::exit(match stopped {
        Shutdown::NoMount | Shutdown::Confirmed => 0,
        Shutdown::NotConfirmed | Shutdown::TimedOut => 1,
    })
}
