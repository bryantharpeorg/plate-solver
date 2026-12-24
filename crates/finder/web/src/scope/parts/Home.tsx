// The telescope's computer: asked for on the first screen of a console that has never been told of one, and put right
// from its own page.
import { refuse, saveHome } from "../actions";
import { getNight } from "../console";
import { address } from "../gear";
import { back, getUi, setUi, type Ui } from "../ui";

export async function saveHere() {
  const { home } = getUi();
  const at = address(home.address);
  if (at == null) return refuse("Give its number or its name, like 192.168.1.20");
  // Without one the console never tries, and would only say that it can't reach it.
  if (home.code.trim() === "" && !getNight().session?.node?.token_set) return refuse("It needs the code too");
  if (!(await saveHome(at, home.code.trim()))) return;
  setUi({ home: { address: "", code: "" } });
  back();
}

/** `known`: it has been given a code before, and keeps that unless another one is typed. */
export function Home({ home, known, onSave }: { home: Ui["home"]; known?: boolean; onSave: () => void }) {
  const field = (key: "address" | "code", label: string, example: string) => (
    <label>
      {label}
      <input
        inputMode={key === "address" ? "url" : "text"}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint={key === "address" ? "next" : "done"}
        value={home[key]}
        placeholder={example}
        onChange={(e) => setUi({ home: { ...getUi().home, [key]: e.target.value } })}
      />
    </label>
  );
  return (
    <form
      className="fields home"
      onSubmit={(e) => {
        e.preventDefault();
        const [, code] = e.currentTarget.querySelectorAll("input");
        // The keyboard covers the button, so its own Enter key goes on to what is still empty.
        if (document.activeElement !== code && home.code === "") code?.focus();
        else onSave();
      }}
    >
      {field("address", "Address", "e.g. 192.168.1.20")}
      {field("code", "Code", known ? "As before" : "")}
      <p className="hint">
        The code stands on that computer, in the file /etc/scope-node/config.toml, after the word token.
      </p>
      <button hidden />
    </form>
  );
}
