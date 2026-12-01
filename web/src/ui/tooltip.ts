// One floating explanation for the whole page, for any element with a `data-tip` attribute.
// Mouse: on hover. Touch: while a finger rests on a control (a quick tap shows nothing).

let box: HTMLDivElement | null = null;
let showTimer: number | undefined;
let hideTimer: number | undefined;

function show(target: Element): void {
	const text = target.getAttribute("data-tip");
	if (!text) return;
	if (!box) {
		box = document.createElement("div");
		box.className = "tip";
		box.setAttribute("role", "tooltip");
		document.body.append(box);
	}
	clearTimeout(hideTimer);
	box.textContent = text;
	box.hidden = false;
	const at = target.getBoundingClientRect();
	const [width, height, pad] = [box.offsetWidth, box.offsetHeight, 8];
	const left = Math.max(pad, Math.min(window.innerWidth - width - pad, at.left + at.width / 2 - width / 2));
	const above = at.top - height - 8;
	box.style.left = `${left}px`;
	box.style.top = `${above > pad ? above : Math.min(window.innerHeight - height - pad, at.bottom + 8)}px`;
}

function hide(delay = 0): void {
	clearTimeout(showTimer);
	clearTimeout(hideTimer);
	hideTimer = window.setTimeout(() => {
		if (box) box.hidden = true;
	}, delay);
}

const tipTarget = (event: Event) =>
	event.target instanceof Element ? event.target.closest("[data-tip]") : null;

export function installTooltips(): void {
	document.addEventListener("pointerover", (event) => {
		if (event.pointerType !== "mouse") return;
		const target = tipTarget(event);
		clearTimeout(showTimer);
		if (target) showTimer = window.setTimeout(() => show(target), 350);
		else hide();
	});
	document.addEventListener("pointerdown", (event) => {
		if (event.pointerType === "mouse") return hide();
		const target = tipTarget(event);
		if (target?.closest(".knob")) return; // holding a knob turns it
		clearTimeout(showTimer);
		if (target) showTimer = window.setTimeout(() => show(target), 300);
	});
	for (const type of ["pointerup", "pointercancel"] as const) {
		document.addEventListener(type, (event) => {
			if (event.pointerType !== "mouse") hide(1600);
		});
	}
	document.addEventListener("scroll", () => hide(), true);
}
