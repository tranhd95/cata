import "./ui/style.css";
import { render } from "preact";
import { demo } from "./demo.ts";
import { App } from "./ui/App.tsx";
import { startPresets } from "./ui/manager.ts";
import { connectOrRead } from "./ui/store.ts";
import { startSync } from "./ui/sync.ts";
import { installTooltips } from "./ui/tooltip.ts";

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element.");
installTooltips();
const presets = startPresets();
// The demo starts connected to the simulated amp, once the stored drafts are loaded.
if (demo) void presets.then(() => connectOrRead());
// A remote offers to sync the libraries once its own library is loaded.
void presets.then(startSync);
render(<App />, root);
