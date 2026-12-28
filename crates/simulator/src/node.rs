//! The production scope-node service over the catalog-rendered camera.
use crate::{SimCamera, SimImagingCamera, Simulator, VirtualClock};
use scope_link::memory;
use scope_node::{
    accessories::{
        synthetic::{self, SyntheticDew},
        Accessories,
    },
    clock::NodeClock,
    service::NodeService,
    RangeError, Settings,
};
use std::{
    net::SocketAddr,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{net::TcpListener, task::JoinHandle};
use tonic::transport::{Channel, Server};

struct Clock(VirtualClock);
impl NodeClock for Clock {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

/// Owns capture and transport lifetimes. Dropping it aborts each listening server.
pub struct SimNode {
    service: NodeService,
    servers: Mutex<Vec<JoinHandle<()>>>,
    /// The simulated boxes that its accessories read.
    boxes: Arc<Mutex<Vec<SyntheticDew>>>,
}
impl SimNode {
    pub fn new(
        simulator: Simulator,
        token: impl AsRef<[u8]>,
        initial: Settings,
    ) -> Result<Self, RangeError> {
        let camera = SimCamera::new(simulator.clone());
        Self::from_camera(simulator, camera, token, initial)
    }
    /// A scope node with the finder camera and mount, but no imaging camera.
    pub fn without_imaging(
        simulator: Simulator,
        token: impl AsRef<[u8]>,
        initial: Settings,
    ) -> Result<Self, RangeError> {
        let camera = SimCamera::new(simulator.clone());
        Self::build(simulator, camera, None, token, initial)
    }
    pub fn from_camera(
        simulator: Simulator,
        camera: SimCamera,
        token: impl AsRef<[u8]>,
        initial: Settings,
    ) -> Result<Self, RangeError> {
        Self::from_cameras(
            simulator.clone(),
            camera,
            SimImagingCamera::new(simulator),
            token,
            initial,
        )
    }
    /// Like `from_camera`, with the imaging camera of the caller's choice.
    pub fn from_cameras(
        simulator: Simulator,
        camera: SimCamera,
        imaging: SimImagingCamera,
        token: impl AsRef<[u8]>,
        initial: Settings,
    ) -> Result<Self, RangeError> {
        Self::build(simulator, camera, Some(imaging), token, initial)
    }

    fn build(
        simulator: Simulator,
        camera: SimCamera,
        imaging: Option<SimImagingCamera>,
        token: impl AsRef<[u8]>,
        initial: Settings,
    ) -> Result<Self, RangeError> {
        let service = NodeService::with_controls_and_mount(
            camera,
            Arc::new(Clock(simulator.clock().clone())),
            token,
            initial,
            simulator.controls.clone(),
            simulator
                .mount()
                .map(|mount| Arc::new(mount) as Arc<dyn scope_node::mount::Mount>),
        )?;
        let service = match imaging {
            Some(imaging) => service.with_imaging(imaging),
            None => service,
        };
        let boxes = Arc::new(Mutex::new(vec![SyntheticDew::new("simulated-dew-heaters")]));
        let names = {
            let boxes = boxes.clone();
            move || synthetic::names(&boxes.lock().unwrap())
        };
        let accessories = Accessories::new(names, vec![synthetic::model(boxes.clone())]);
        Ok(Self {
            service: service.with_accessories(accessories),
            servers: Mutex::new(Vec::new()),
            boxes,
        })
    }
    /// The simulated dew heaters (099), which start unplugged: the first of its boxes.
    pub fn dew_heaters(&self) -> SyntheticDew {
        let boxes = self.boxes.lock().unwrap();
        boxes.first().expect("the node has a box").clone()
    }
    /// These boxes in place of its own: those of a node that starts anew, or two.
    pub fn with_dew_heaters(self, boxes: Vec<SyntheticDew>) -> Self {
        *self.boxes.lock().unwrap() = boxes;
        self
    }
    pub fn with_frame_interval(self, interval: Duration) -> Self {
        self.service.controls().set_frame_interval(interval);
        self
    }
    pub fn service(&self) -> NodeService {
        self.service.clone()
    }
    pub async fn memory_channel(&self) -> Result<Channel, tonic::transport::Error> {
        let (connect, io) = memory::channel_pair();
        let routes = self.service.routes();
        self.servers.lock().unwrap().push(tokio::spawn(async move {
            if let Err(error) = memory::serve_routes_on(io, routes).await {
                eprintln!("simulator memory transport: {error}");
            }
        }));
        connect.await
    }
    pub async fn listen_loopback(&self) -> Result<SocketAddr, std::io::Error> {
        let listener = TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, 0)).await?;
        let address = listener.local_addr()?;
        let routes = self.service.routes();
        self.servers.lock().unwrap().push(tokio::spawn(async move {
            if let Err(error) = Server::builder()
                .add_routes(routes)
                .serve_with_incoming(tokio_stream::wrappers::TcpListenerStream::new(listener))
                .await
            {
                eprintln!("simulator loopback transport: {error}");
            }
        }));
        Ok(address)
    }
}
impl Drop for SimNode {
    fn drop(&mut self) {
        for server in self.servers.get_mut().unwrap().drain(..) {
            server.abort();
        }
    }
}
