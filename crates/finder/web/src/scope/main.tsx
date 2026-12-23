import { createRoot } from "react-dom/client";
import "./look/scope.css";
import { Safe } from "./look/Safe";
import { Scope } from "./Scope";

createRoot(document.getElementById("root")!).render(
  <Safe>
    <Scope />
  </Safe>,
);
