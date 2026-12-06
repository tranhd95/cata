// The dialogs that open over the page: a list to pick from, saving to a slot, and a question before
// something that cannot be taken back. One is open at a time, with focus trapped inside.

import { PRESET_SLOTS } from "cata-core";
import { useEffect, useRef, useState } from "preact/hooks";
import { withoutSlot } from "./files.ts";
import { useDialogFocus } from "./focus.ts";
import { PresetMenu } from "./PresetMenu.tsx";
import {
	type AskState,
	confirmAsk,
	isDeep,
	type PickerState,
	type SaveState,
	save,
	setValue,
	untested,
	update,
	useUi,
	valueAt,
} from "./store.ts";

function PickerSheet({ picker, close }: { picker: PickerState; close: () => void }) {
	const { snap } = useUi();
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, true);
	const byPosition = isDeep(picker.key);
	const value = valueAt(snap, picker.key);
	const list = useRef<HTMLDivElement>(null);
	useEffect(() => list.current?.querySelector(".cur")?.scrollIntoView({ block: "center" }), []);
	return (
		<div class="sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={picker.label}>
			<header>
				<h2>{picker.label}</h2>
				<button class="btn" type="button" onClick={close}>
					Close
				</button>
			</header>
			<div class="list" ref={list}>
				{picker.options.map((option, index) => (
					<button
						key={option}
						type="button"
						class={(byPosition ? index : option) === value ? "cur" : undefined}
						onClick={() => {
							close();
							setValue(picker.key, byPosition ? index : option);
						}}
					>
						{option}
					</button>
				))}
			</div>
		</div>
	);
}

/** Save the amp's current sound into a slot: pick the slot, name it, confirm the overwrite. */
function SaveSheet({ dialog, close }: { dialog: SaveState; close: () => void }) {
	const { snap } = useUi();
	const sheet = useRef<HTMLDivElement>(null);
	const name = useRef<HTMLInputElement>(null);
	useDialogFocus(sheet, true);
	useEffect(() => {
		name.current?.focus();
		name.current?.select();
	}, []);
	const held = (slot: string) =>
		snap.presetNames[PRESET_SLOTS.indexOf(slot as (typeof PRESET_SLOTS)[number])] ?? "";
	const { slot } = dialog;
	const risk = untested(snap);
	return (
		<div
			class="sheet"
			ref={sheet}
			tabIndex={-1}
			role="dialog"
			aria-modal="true"
			aria-label="Save current sound"
		>
			<header>
				<h2>Save current sound</h2>
				<button class="btn" type="button" onClick={close}>
					Cancel
				</button>
			</header>
			<div class="savebody">
				<label class="field">
					<span class="cap">Name (up to 32 characters)</span>
					<input
						id="save-name"
						type="text"
						maxLength={32}
						value={dialog.name}
						aria-label="Preset name"
						autocomplete="off"
						ref={name}
						onInput={(event) => update({ save: { ...dialog, name: event.currentTarget.value } })}
					/>
				</label>
				<span class="cap">Save into</span>
				<div class="slots">
					{PRESET_SLOTS.map((s) => (
						<button
							key={s}
							type="button"
							aria-pressed={s === slot}
							onClick={() => update({ save: { ...dialog, slot: s } })}
						>
							<span class="slot">{s}</span>
							<span class="nm">{withoutSlot(held(s), s) || "–"}</span>
						</button>
					))}
				</div>
				{risk && <p class="warn">{risk} Saving may not store what you see here.</p>}
				{slot ? (
					<p class="warn">
						This replaces what is in {slot}
						{held(slot) ? ` (“${held(slot)}”)` : ""}. It cannot be undone.
					</p>
				) : (
					<p class="hint save-hint">Pick a slot above to overwrite it with this sound.</p>
				)}
				<div class="actions">
					<button class="apply" type="button" disabled={!slot || dialog.busy} onClick={save}>
						{dialog.busy ? "Saving…" : slot ? `Save to ${slot}` : "Pick a slot"}
					</button>
				</div>
			</div>
		</div>
	);
}

function AskOption({ option }: { option: NonNullable<AskState["option"]> }) {
	const [checked, setChecked] = useState(option.checked);
	return (
		<label class="check askoption">
			<input
				type="checkbox"
				checked={checked}
				onChange={(event) => {
					const on = (event.currentTarget as HTMLInputElement).checked;
					setChecked(on);
					option.set(on);
				}}
			/>
			<span>{option.label}</span>
		</label>
	);
}

function AskSheet({ question, close }: { question: AskState; close: () => void }) {
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, true);
	return (
		<div class="sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={question.title}>
			<header>
				<h2>{question.title}</h2>
				<button class="btn" type="button" disabled={question.busy} onClick={close}>
					Cancel
				</button>
			</header>
			<div class="savebody">
				{question.lines.map((line, index) =>
					typeof line === "string" ? (
						<p key={line} class={line.startsWith("!") ? "warn" : "hint"}>
							{line.replace(/^!/, "")}
						</p>
					) : "names" in line ? (
						<ul key={`names-${index}`} class="diff names" aria-label={line.title}>
							<li class="dtitle">{line.title}</li>
							{line.names.map((item) => (
								<li key={item.name}>
									<span class="dlabel">{item.name}</span>
									{item.renamed && <span class="dnote">new name: the name is taken</span>}
								</li>
							))}
						</ul>
					) : "changes" in line ? (
						<ul
							key={`changes-${index}`}
							class="diff"
							aria-label={line.title ? `Changes to ${line.title}` : "Changes"}
						>
							{line.title && <li class="dtitle">{line.title}</li>}
							{line.changes.map((change) => (
								<li key={change.label}>
									<span class="dlabel">{change.label}</span>
									<span class="dwas">
										<span aria-hidden="true">−</span> {change.was}
									</span>
									<span class="dnow">
										<span aria-hidden="true">+</span> {change.now}
									</span>
								</li>
							))}
						</ul>
					) : (
						<div key="rows" class="slots">
							{line.map(([slot, name]) => (
								<div key={slot} class="slotrow">
									<span class="slot">{slot}</span>
									<span class="nm">{name || "–"}</span>
								</div>
							))}
						</div>
					),
				)}
				{question.option && <AskOption option={question.option} />}
				{question.busy && (
					// A moving bar; with a count (all 12 presets), a bar that fills.
					<div
						class={`askbar${question.done ? " count" : ""}`}
						role="progressbar"
						aria-label={question.step === "first" ? question.first?.working : question.working}
						aria-valuemin={question.done ? 0 : undefined}
						aria-valuemax={question.done ? 12 : undefined}
						aria-valuenow={question.done || undefined}
					>
						<span style={question.done ? { width: `${(question.done / 12) * 100}%` } : undefined} />
					</div>
				)}
				<div class="actions">
					{question.first && (
						<button class="btn" type="button" disabled={question.busy} onClick={() => confirmAsk("first")}>
							{question.busy && question.step === "first"
								? `${question.first.working}${question.done ? ` ${question.done} of 12` : ""}…`
								: question.first.action}
						</button>
					)}
					<button class="apply" type="button" disabled={question.busy} onClick={() => confirmAsk()}>
						{question.busy && question.step !== "first"
							? `${question.working}${question.done ? ` ${question.done} of 12` : ""}…`
							: question.action}
					</button>
				</div>
			</div>
		</div>
	);
}

export function Dialogs() {
	const { picker, save: saving, ask, presetMenu } = useUi();
	const busy = Boolean(saving?.busy || ask?.busy);
	const close = () => {
		if (!busy) update({ picker: null, save: null, ask: null, presetMenu: null });
	};
	const open = Boolean(picker || saving || ask || presetMenu);

	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") close();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	});

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: a click on the dimmed backdrop closes the dialog; Escape and the Cancel button do the same
		// biome-ignore lint/a11y/useKeyWithClickEvents: see above
		<div
			id="modal"
			class="modal"
			hidden={!open}
			onClick={(event) => {
				if (event.target === event.currentTarget) close();
			}}
		>
			{ask ? (
				<AskSheet question={ask} close={close} />
			) : saving ? (
				<SaveSheet dialog={saving} close={close} />
			) : presetMenu ? (
				<PresetMenu target={presetMenu} close={close} />
			) : picker ? (
				<PickerSheet picker={picker} close={close} />
			) : null}
		</div>
	);
}
