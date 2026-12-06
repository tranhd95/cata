// Everything that can be done with one preset, in a dialog: rename, save, discard, and copy.
// Swapping two presets is done by dragging one onto the other in the list.

import { isEdited, PRESET_SLOTS, shownSound } from "cata-core";
import { useRef, useState } from "preact/hooks";
import { fmt, fullLabel } from "./describe.ts";
import { saveFile, withoutSlot } from "./files.ts";
import { useDialogFocus } from "./focus.ts";
import {
	copyTo,
	copyToLibrary,
	discard,
	entryOf,
	type Ref,
	removeFromLibrary,
	rename,
	sameRef,
	save,
} from "./manager.ts";
import { ask, changedKeys, getUi, savedValue, toast, useUi } from "./store.ts";

export function PresetMenu({ target, close }: { target: Ref; close: () => void }) {
	const { bank, snap } = useUi();
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, true);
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
		<div class="sheet wide" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}>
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
							<button
								class="btn"
								type="button"
								onClick={() => {
									close();
									ask({
										title: `Discard changes to ${title}?`,
										lines: ["!All unsaved edits in this preset will return to its saved version."],
										action: "Discard changes",
										working: "Going back",
										run: () => discard(target),
									});
								}}
							>
								Discard changes
							</button>
							<button
								class="apply"
								type="button"
								disabled={inSlot && !connected}
								onClick={() => {
									close();
									const ui = getUi();
									const rows = sameRef(ui.current, target)
										? changedKeys(ui).map((key) => ({
												label: fullLabel(ui.snap, key),
												was: fmt(ui.snap, key, savedValue(ui, key)),
												now: fmt(ui.snap, key),
											}))
										: [];
									ask({
										title: inSlot ? `Save changes to ${title}?` : "Save changes in the library?",
										lines: [
											...(rows.length > 0
												? [
														`${rows.length} change${rows.length > 1 ? "s" : ""} since it was saved:`,
														{ changes: rows },
													]
												: [
														inSlot
															? `This writes your modified draft into ${title} on the amp.`
															: "This updates the saved version in your browser library.",
													]),
										],
										action: inSlot ? `Save to ${PRESET_SLOTS[target.index]}` : "Save in library",
										working: "Saving",
										run: () => save(target),
									});
								}}
							>
								{inSlot ? "Save to the amp" : "Save in the library"}
							</button>
						</>
					)}
				</div>
				{isEdited(entry) && (
					<p class="hint">
						{inSlot
							? "Not saved to the amp yet. The amp still holds the previous version."
							: "Not saved yet. The library still holds the previous version."}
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
					The destination slot stays a draft until you save. Drag a preset onto another in the sidebar to swap
					them.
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
									void saveFile(
										JSON.stringify({ format: "cata-library", version: 1, presets: [sound] }, null, 1),
										`${sound.name || "preset"}.cata.json`,
										"Preset file",
										"Preset exported to a file.",
									);
								}}
							>
								Export as file
							</button>
							<button
								class="btn danger"
								type="button"
								onClick={() => {
									close();
									ask({
										title: `Delete “${sound?.name || "Library preset"}”?`,
										lines: ["!This removes the preset from your browser library permanently."],
										action: "Delete preset",
										working: "Deleting",
										run: async () => {
											removeFromLibrary(target.id);
											toast("Preset deleted from library.");
										},
									});
								}}
							>
								Delete from library
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
