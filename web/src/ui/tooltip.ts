// One floating explanation for the whole page, for any element with a `data-tip` attribute.
// Mouse: on hover. Keyboard: on focus (with aria-describedby). Touch: hold briefly to read without
// accidentally triggering a click on release.

const TIP_ID = "cata-tip";

let box: HTMLDivElement | null = null;
let described: Element | null = null;
let showTimer: number | undefined;
let hideTimer: number | undefined;
let suppressTarget: Element | null = null;

function clearDescribed(): void {
	if (described?.getAttribute("aria-describedby") === TIP_ID) {
		described.removeAttribute("aria-describedby");
	}
	described = null;
}

function show(target: Element, attachAria = false): void {
	const text = target.getAttribute("data-tip");
	if (!text) return;
	if (!box) {
		box = document.createElement("div");
		box.id = TIP_ID;
		box.className = "tip";
		box.setAttribute("role", "tooltip");
		document.body.append(box);
	}
	clearTimeout(hideTimer);
	clearDescribed();
	if (attachAria && !target.hasAttribute("aria-describedby")) {
		target.setAttribute("aria-describedby", TIP_ID);
		described = target;
	}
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
		clearDescribed();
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
		if (!target || target.closest(".knob")) return; // dragging a knob turns it directly
		clearTimeout(showTimer);
		showTimer = window.setTimeout(() => {
			suppressTarget = target;
			show(target);
		}, 380);
	});
	// If a touch hold showed a tooltip, swallow the synthetic click on release so reading a tip never
	// changes the live amp model or effect.
	document.addEventListener(
		"click",
		(event) => {
			if (!suppressTarget) return;
			const target = tipTarget(event);
			if (target === suppressTarget) {
				event.preventDefault();
				event.stopPropagation();
			}
			suppressTarget = null;
		},
		true,
	);
	for (const type of ["pointerup", "pointercancel"] as const) {
		document.addEventListener(type, (event) => {
			if (event.pointerType !== "mouse") {
				clearTimeout(showTimer);
				hide(1800);
			}
		});
	}
	document.addEventListener("focusin", (event) => {
		const target = tipTarget(event);
		if (target?.matches(":focus-visible")) show(target, true);
		else hide();
	});
	document.addEventListener("focusout", () => hide());
	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") hide();
	});
	document.addEventListener("scroll", () => hide(), true);
}
