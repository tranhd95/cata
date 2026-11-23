// Everything that can be done with one preset, in a dialog: rename, save, discard, and copy.
// Swapping two presets is done by dragging one onto the other in the list.

import { isEdited, PRESET_SLOTS, shownSound } from "cata-core";
import { useState } from "preact/hooks";
import { download, withoutSlot } from "./files.ts";
import {
	copyTo,
	copyToLibrary,
	discard,
	entryOf,
	type Ref,
	removeFromLibrary,
	rename,
	save,
} from "./manager.ts";
import { toast, useUi } from "./store.ts";

export function PresetMenu({ target, close }: { target: Ref; close: () => void }) {
	const { bank, snap } = useUi();
	const connected = snap.midi.state === "connected";
	const entry = entryOf(target);
	const sound = shownSound(entry);
	const inSlot = target.kind === "slot";
	const title = inSlot ? `Preset ${PRESET_SLOTS[target.index]}` : "Library preset";
	const onAmp = inSlot ? (snap.presetNames[target.index] ?? "") : "";
	const [name, setName] = useState(sound?.name ?? onAmp);
	const act = (work: () => unknown) => {
		close();
		void work();
	};

	return (
		<div class="sheet wide" role="dialog" aria-modal="true" aria-label={title}>
			<header>
				<h2>{title}</h2>
				<button class="btn" type="button" onClick={close}>
					Close
				</button>
			</header>
			<div class="savebody">
				<label class="field">
					<span class="cap">Name (up to 32 characters)</span>
					<input
						id="preset-name"
						type="text"
						maxLength={32}
						value={name}
						autocomplete="off"
						onInput={(event) => setName(event.currentTarget.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter" && name.trim() && name !== (sound?.name ?? onAmp)) {
								act(() => rename(target, name.trim()));
							}
						}}
					/>
				</label>
				<div class="actions">
					<button
						class="btn"
						type="button"
						disabled={!name.trim() || name === (sound?.name ?? onAmp)}
						onClick={() => act(() => rename(target, name.trim()))}
					>
						Rename
					</button>
					{isEdited(entry) && (
						<>
							<button class="btn" type="button" onClick={() => act(() => discard(target))}>
								Discard changes
							</button>
							<button
								class="apply"
								type="button"
								disabled={inSlot && !connected}
								onClick={() => act(() => save(target))}
							>
								{inSlot ? "Save to the amp" : "Save in the library"}
							</button>
						</>
					)}
				</div>
				{isEdited(entry) && (
					<p class="hint">
						{inSlot
							? "Not on the amp yet. The amp still has the version from before."
							: "Not saved yet. The library still has the version from before."}
					</p>
				)}

				<span class="cap">Put a copy in a slot</span>
				<div class="slots">
					{PRESET_SLOTS.map((slot, index) => (
						<button
							key={slot}
							type="button"
							disabled={!connected || (inSlot && index === target.index)}
							onClick={() => act(() => copyTo(target, index))}
						>
							<span class="slot">{slot}</span>
							<span class="nm">
								{withoutSlot(
									shownSound(bank[index] ?? { saved: null, draft: null })?.name ??
										snap.presetNames[index] ??
										"",
									slot,
								) || "–"}
							</span>
						</button>
					))}
				</div>
				<p class="hint">
					The slot turns yellow. Nothing is written to the amp until you save. To swap two presets, drag one
					onto the other in the list.
				</p>

				<div class="actions">
					{inSlot ? (
						<button
							class="btn"
							type="button"
							disabled={!connected}
							onClick={() => act(() => copyToLibrary(target.index))}
						>
							Copy to library
						</button>
					) : (
						<>
							<button
								class="btn"
								type="button"
								disabled={!sound}
								onClick={() => {
									if (!sound) return;
									download(
										JSON.stringify({ format: "cata-library", version: 1, presets: [sound] }, null, 1),
										`${sound.name || "preset"}.cata.json`,
									);
									toast("Preset exported to a file.");
								}}
							>
								Export as file
							</button>
							<button class="btn" type="button" onClick={() => act(() => removeFromLibrary(target.id))}>
								Delete from library
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
