// The small line icons, drawn on a 24 x 24 grid.

const PATHS = {
	guitar: '<path d="M12 3c4 0 7 2 7 5 0 5-4 10-7 13-3-3-7-8-7-13 0-3 3-5 7-5z"/>',
	amp: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><circle cx="7.5" cy="7.5" r=".6"/><circle cx="11" cy="7.5" r=".6"/><circle cx="14.5" cy="7.5" r=".6"/>',
	gate: '<path d="M3 19h18M6 19V8l6-4 6 4v11M10 19v-6h4v6"/>',
	boost: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
	delay: '<circle cx="9" cy="12" r="3"/><circle cx="11" cy="12" r="6"/><circle cx="13" cy="12" r="9"/>',
	mod: '<path d="M2 12c2-7 4-7 6 0s4 7 6 0 4-7 6 0"/><path d="M2 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0" opacity=".5"/>',
	pitch:
		'<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M9 5v14M15 5v14M7.5 5v8h3V5M13.5 5v8h3V5"/>',
	reverb: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
	speaker:
		'<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14" r="3.5"/><circle cx="12" cy="7" r="1"/>',
	mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
	cab: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="9" cy="9" r="2.2"/><circle cx="15" cy="9" r="2.2"/><circle cx="9" cy="15" r="2.2"/><circle cx="15" cy="15" r="2.2"/>',
	out: '<path d="M4 12h12M12 7l5 5-5 5M20 5v14"/>',
	// The cast frame with arrows both ways: the remote controls the amp, and the main device stays in control.
	remote:
		'<path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6M2 12a8 8 0 0 1 8 8M2 16a4 4 0 0 1 4 4M2 20h.01M18 9h-7l2-2M11 14h7l-2 2"/>',
	scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
	power: '<path d="M12 3v9"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>',
	sliders:
		'<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
	preset: '<path d="M6 4h12v16l-6-4-6 4z"/>',
	read: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5"/>',
	save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
	sidebar: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/>',
	undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>',
	gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
	sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
	moon: '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11z"/>',
	copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
	close: '<path d="M18 6 6 18M6 6l12 12"/>',
	check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
	chevron: '<path d="m9 6 6 6-6 6"/>',
	tap: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
	info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
	return (
		<svg
			viewBox="0 0 24 24"
			width={size}
			height={size}
			class="ic"
			aria-hidden="true"
			dangerouslySetInnerHTML={{ __html: PATHS[name] }}
		/>
	);
}

/** Category colours follow the effects chart on the amp: delay green, modulation blue, pitch purple, reverb orange. */
export const CATEGORY_CLASS: Record<string, "delay" | "mod" | "pitch" | "reverb"> = {
	Delay: "delay",
	Modulation: "mod",
	"Pitch/Filter": "pitch",
	Reverb: "reverb",
};
