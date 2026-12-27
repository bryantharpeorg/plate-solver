//! The scope link's two services for accessories (099): the list and the order,
//! which are the same for every kind, and the dew heaters' readings and settings.
use super::{
    dew::{Change, Dew, DewError, Reading},
    Accessories, Listed, State,
};
use crate::service::NodeService;
use scope_link::proto::{
    self, scope_node_accessories_server::ScopeNodeAccessories, scope_node_dew_server::ScopeNodeDew,
    set_dew_request, AccessoryState, DewReply, GetDewRequest, ListAccessoriesReply,
    ListAccessoriesRequest, SetDewRequest, UseAccessoryRequest,
};
use tonic::{Request, Response, Status};

impl NodeService {
    /// The node's accessories, once it answers at all. A node that was given none
    /// answers as one built before 099 does.
    async fn answering_accessories(&self) -> Result<&Accessories, Status> {
        self.controls().ready(false).await;
        self.accessories()
            .ok_or_else(|| Status::unimplemented("this scope node has no accessories"))
    }
}

fn not_listed() -> Status {
    Status::not_found("no such accessory is plugged in")
}

fn listed_to_wire(listed: Listed) -> proto::Accessory {
    let (state, problem) = match listed.state {
        None => (AccessoryState::Unused, String::new()),
        Some(State::Starting) => (AccessoryState::Starting, String::new()),
        Some(State::Ready) => (AccessoryState::Ready, String::new()),
        Some(State::NotAnswering(words)) => (AccessoryState::NotAnswering, words),
        Some(State::NoDriver) => (AccessoryState::NoDriver, String::new()),
    };
    proto::Accessory {
        id: listed.id,
        kind: listed.kind.into(),
        model: listed.model.into(),
        state: state.into(),
        problem,
    }
}

fn reading_to_wire(reading: Reading) -> DewReply {
    DewReply {
        automatic: reading.automatic,
        air_c: reading.air.map(|air| air.temperature_c),
        humidity: reading.air.map(|air| air.humidity),
        dew_point_c: reading.air.map(|air| air.dew_point_c),
        heaters: reading
            .heaters
            .into_iter()
            .map(|heater| proto::DewHeater {
                socket: heater.socket.into(),
                percent: heater.percent,
                amps: heater.amps,
            })
            .collect(),
    }
}

/// The port's errors as the link's statuses, each with the error's text.
fn error_status(error: DewError) -> Status {
    match error {
        DewError::Invalid(words) => Status::invalid_argument(words),
        DewError::NotAnswering(words) => Status::unavailable(words),
        DewError::Failed(words) => Status::internal(words),
    }
}

/// Ask the accessory with this `id` something as dew heaters, when it is ready. It is
/// not held afterwards, so that letting it go ends a change under way at once.
fn ask<T>(
    accessories: &Accessories,
    id: &str,
    question: impl FnOnce(&dyn Dew) -> Result<T, DewError>,
) -> Result<T, Status> {
    let accessory = accessories
        .find(id)
        .ok_or_else(not_listed)?
        .ok_or_else(|| Status::failed_precondition("the accessory is not in use"))?;
    let state = accessory.state();
    if state == State::NoDriver {
        let words = "its driver is not on this computer";
        return Err(Status::failed_precondition(words));
    }
    let dew = accessory
        .dew()
        .ok_or_else(|| Status::failed_precondition("the accessory is no dew heater"))?;
    match state {
        State::Starting => Err(Status::unavailable("the box is still being started")),
        State::NotAnswering(words) => Err(Status::unavailable(words)),
        State::Ready | State::NoDriver => question(dew).map_err(error_status),
    }
}

/// What is asked for, checked against the sockets the box has.
fn change_from_wire(
    change: Option<set_dew_request::Change>,
    reading: &Reading,
) -> Result<Change, DewError> {
    let invalid = |words: &str| Err(DewError::Invalid(words.into()));
    let levels = match change {
        None => return invalid("no change was asked for"),
        Some(set_dew_request::Change::Automatic(_)) => return Ok(Change::Automatic),
        Some(set_dew_request::Change::Levels(levels)) => levels.levels,
    };
    if levels.is_empty() {
        return invalid("no socket was named");
    }
    let mut asked: Vec<(String, f64)> = Vec::with_capacity(levels.len());
    for proto::DewLevel { socket, percent } in levels {
        if !reading.heaters.iter().any(|h| h.socket == socket) {
            return invalid("the box has no such socket");
        }
        if asked.iter().any(|(named, _)| *named == socket) {
            return invalid("a socket was named twice");
        }
        // No range holds a percentage that is not a number.
        if !(0.0..=100.0).contains(&percent) {
            return invalid("a level must be 0 to 100 percent");
        }
        asked.push((socket, percent));
    }
    Ok(Change::Percent(asked))
}

#[tonic::async_trait]
impl ScopeNodeAccessories for NodeService {
    async fn list_accessories(
        &self,
        _: Request<ListAccessoriesRequest>,
    ) -> Result<Response<ListAccessoriesReply>, Status> {
        let listed = self.answering_accessories().await?.list();
        Ok(Response::new(ListAccessoriesReply {
            accessories: listed.into_iter().map(listed_to_wire).collect(),
        }))
    }

    async fn use_accessory(
        &self,
        request: Request<UseAccessoryRequest>,
    ) -> Result<Response<proto::Accessory>, Status> {
        self.answering_accessories()
            .await?
            .use_accessory(&request.into_inner().id)
            .map(|listed| Response::new(listed_to_wire(listed)))
            .ok_or_else(not_listed)
    }
}

#[tonic::async_trait]
impl ScopeNodeDew for NodeService {
    async fn get_dew(&self, request: Request<GetDewRequest>) -> Result<Response<DewReply>, Status> {
        let accessories = self.answering_accessories().await?;
        let reading = ask(accessories, &request.into_inner().id, |dew| dew.reading())?;
        Ok(Response::new(reading_to_wire(reading)))
    }

    async fn set_dew(&self, request: Request<SetDewRequest>) -> Result<Response<DewReply>, Status> {
        let SetDewRequest { id, change } = request.into_inner();
        let changing = ask(self.answering_accessories().await?, &id, |dew| {
            Ok(dew.change(change_from_wire(change, &dew.reading()?)?))
        })?;
        let reading = changing.await.map_err(error_status)?;
        Ok(Response::new(reading_to_wire(reading)))
    }
}
