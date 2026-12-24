// Where the telescope stands: asked for once, on the first screen, and changed there on a later night or from the menu.
import { ask, refuse, saveSite } from "../actions";
import type { SessionSite } from "../api";
import { back, getUi, open, setUi, type Ui } from "../ui";
import { coordinate, sided, written } from "../words";

/** A phone gives its own place only to pages served securely, so numbers are always asked for as well. */
export const canAsk = () => typeof isSecureContext === "boolean" && isSecureContext && "geolocation" in navigator;

/** Look at the place that is saved, and change it: it stands in the fields as somebody would type it. */
export function toPlace({ lat_deg, lon_deg }: SessionSite) {
  setUi({ site: { lat: written(lat_deg, "NS", 4), lon: written(lon_deg, "EW", 4), low: null } });
  open("place");
}

/** The fields are done with, and so is what was over the page to show them. */
const save = async (lat: number, lon: number) => {
  if (!(await saveSite(lat, lon, getUi().site.low))) return;
  setUi({ site: { lat: "", lon: "", low: null } });
  back();
};

export function herePlease() {
  navigator.geolocation.getCurrentPosition(
    (p) => void save(p.coords.latitude, p.coords.longitude),
    () => refuse("Your location isn't available here. Type it in instead"),
  );
}

/** Save what is typed, or where this device is when nothing is. */
export function savePlace() {
  const { site } = getUi();
  const [lat, lon] = [coordinate(site.lat, 90), coordinate(site.lon, 180)];
  if (lat == null || lon == null)
    return site.lat + site.lon === "" && canAsk()
      ? herePlease()
      : refuse("Give both as degrees, like 40.7 and −74 (or 74 W)");
  if (lon === 0 || sided(site.lon)) return void save(lat, lon);
  // Nobody can tell from the number alone, and on the wrong side of the world day is night. This phone's own clock
  // says which is likelier.
  const west = { label: "West", go: () => void save(lat, -lon) };
  const east = { label: "East", go: () => void save(lat, lon) };
  const [first, second] = new Date().getTimezoneOffset() > 0 ? [west, east] : [east, west];
  ask({
    title: `${lon}° east or west?`,
    line: "The Americas are west. Most of Europe, Africa, Asia and Australia are east.",
    yes: first.label,
    also: second,
    no: "Cancel",
    go: first.go,
  });
}

export function Site({ site, onSave }: { site: Ui["site"]; onSave: () => void }) {
  const field = (key: "lat" | "lon", label: string, example: string) => (
    <label>
      {label}
      <input
        inputMode="text"
        autoComplete="off"
        enterKeyHint={key === "lat" ? "next" : "done"}
        value={site[key]}
        placeholder={`e.g. ${example}`}
        onChange={(e) => setUi({ site: { ...getUi().site, [key]: e.target.value } })}
      />
    </label>
  );
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault();
        // The keyboard covers the button, so its own Enter key goes on to what is still empty.
        const empty = [...e.currentTarget.querySelectorAll("input")].find((field) => field.value.trim() === "");
        if (empty != null && site.lat + site.lon !== "") empty.focus();
        else onSave();
      }}
    >
      {field("lat", "Latitude", "40.7 N")}
      {field("lon", "Longitude", "74.0 W")}
      <button hidden />
    </form>
  );
}
