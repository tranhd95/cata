import "./ui/style.css";
import { render } from "preact";
import { App } from "./ui/App.tsx";
import { startPresets } from "./ui/manager.ts";
import { installTooltips } from "./ui/tooltip.ts";

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element.");
installTooltips();
void startPresets();
render(<App />, root);
