// Focus trap and restoration for modal dialogs: Tab stays inside the dialog while open, and closing
// returns focus to whichever control opened it.

import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

const FOCUSABLE =
	'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialogFocus(ref: RefObject<HTMLElement | null>, active: boolean): void {
	useEffect(() => {
		if (!active) return;
		const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		const container = ref.current;
		if (container && !container.contains(document.activeElement)) {
			// The first control, but not a close button marked data-no-autofocus: the main action comes first.
			const first = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
				(el) => !el.hasAttribute("data-no-autofocus"),
			);
			(first ?? container).focus();
		}
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Tab" || !container) return;
			const nodes = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
				(el) => el.offsetParent !== null,
			);
			if (nodes.length === 0) return;
			const first = nodes[0];
			const last = nodes[nodes.length - 1];
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last?.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first?.focus();
			}
		};
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
			if (previous?.isConnected) previous.focus();
		};
	}, [active, ref]);
}
