// If the page itself breaks there is still a telescope out there, so what is left of it can do
// the one thing that must always work, and open the page again.
import { Component, useState, type ReactNode } from "react";
import { postStop } from "../../api";

export class Safe extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  render() {
    return this.state.broken ? <Broken /> : this.props.children;
  }
}

function Broken() {
  const [said, setSaid] = useState("The telescope carries on by itself. Opening the page again usually puts it right.");
  const stop = () => {
    setSaid("Stopping");
    postStop().then(
      ({ acknowledged }) =>
        setSaid(acknowledged === false ? "The mount didn't confirm. Use the switch on the mount." : "Stopped."),
      () => setSaid("Stop did not get through. Press it again, or use the switch on the mount."),
    );
  };
  return (
    <main className="broken">
      <h1>This page has broken</h1>
      <p role="status">{said}</p>
      <button className="go" onClick={() => location.replace(location.pathname)}>
        Open it again
      </button>
      <button className="stop" onClick={stop}>
        Stop the telescope
      </button>
    </main>
  );
}
