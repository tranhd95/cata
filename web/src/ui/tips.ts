// What each control does to the sound, in plain words, with a band, song or genre to hang it on.
// What each model is based on follows what Line 6 has said publicly; the artists are familiar
// reference points for that kind of sound.
// Shown on hover, or while a finger rests on a control. The examples are familiar reference points,
// not claims about the exact gear those artists used.
interface Tips {
	/** Main controls, by name. */
	keys: Record<string, string>;
	/** Advanced settings, by name. */
	deep: Record<string, string>;
	/** Overrides for one model's setting: "Model/Name". */
	by: Record<string, string>;
	/** Effect categories. */
	cats: Record<string, string>;
	amps: Record<string, string>;
	/** Effect models. */
	models: Record<string, string>;
}

export const TIPS: Tips = {
	keys: {
		gain: "How distorted the amp is. Low: clean, like funk or early Beatles. Middle: crunchy, like AC/DC. High: heavy, like Metallica.",
		bass: "The low thump. Turn it up for a big, heavy sound (stoner rock, doom); down for a tight, clear one (funk, fast metal riffs).",
		mid: "The 'voice' of the guitar. Up: it cuts through, like AC/DC or Santana. Down: the hollow, scooped sound of 80s thrash, like early Metallica.",
		treble:
			"Brightness. Up: sharp and jangly, like The Smiths or surf rock. Down: dark and smooth, like jazz or stoner rock.",
		presence:
			"The bite at the very top. Up: aggressive and crisp, like punk or modern metal. Down: soft and round, like blues or jazz.",
		channelVolume:
			"Only how loud this preset is; the tone stays the same. Use it so your clean and your distorted presets are equally loud.",
		boostOn:
			"A push in front of the amp, like stepping on an overdrive pedal: more drive and sustain. Think Stevie Ray Vaughan's solos, or tightening up a metal riff.",
		boostLevel:
			"How hard the boost pushes. A little thickens a blues lead; a lot gives singing sustain, like a Santana or Slash solo.",
		gateOn:
			"Cuts the hiss and hum when you stop playing. Useful for high-gain sounds, where silence between riffs matters (Metallica, Pantera).",
		gateThreshold:
			"How loud you must play before sound gets through. Higher gives dead-silent stops for tight metal riffs, but can swallow quiet notes.",
		gateDecay:
			"How fast the sound shuts off after you stop. Short: machine-gun tight, like modern metal. Long: notes fade out naturally.",
		fx1Amount:
			"How much of the effect you hear. Low: a hint in the background. High: the effect takes over, like shoegaze (My Bloody Valentine) or ambient.",
		fx2Amount:
			"How much of the effect you hear. Low: a hint in the background. High: the effect takes over, like shoegaze (My Bloody Valentine) or ambient.",
		fx1On: "Switches this effect on or off, like stepping on a pedal.",
		fx2On: "Switches this effect on or off, like stepping on a pedal.",
		fx1Post:
			"Before the amp, the effect gets distorted along with the guitar: raw and gritty, like a pedal into a loud amp (Hendrix, Van Halen). After the amp it stays clean and clear, like a studio recording (The Edge of U2).",
		fx2Post:
			"Before the amp, the effect gets distorted along with the guitar: raw and gritty, like a pedal into a loud amp (Hendrix, Van Halen). After the amp it stays clean and clear, like a studio recording (The Edge of U2).",
		cabinet:
			"The speaker cabinet you hear through headphones, USB and the direct out. 1x12: small and focused, like a club combo. 4x12: huge and deep, like a rock or metal stack. It doesn't change the amp's own speaker.",
		mic: "The microphone 'recording' the cabinet, for headphones, USB and the direct out. The 57 Dynamic is the classic rock guitar sound on countless records; ribbons (121) are warmer and smoother; condensers are brighter and more detailed.",
		fxLoop: "Switches on the amp's effects loop, for real pedals plugged into its send and return jacks.",
	},
	// Advanced settings by name; `by` holds overrides for one model ("Model/Name").
	deep: {
		Sag: "How much the amp 'gives' when you hit hard. High: squishy and bluesy, like Neil Young or old Fender amps. Low: tight and immediate, like modern metal.",
		Bias: "How hot the amp's tubes run. Higher: warm and thick, like classic rock. Lower: cold and gritty, like garage rock (The Black Keys).",
		BiasX:
			"How much the tone squashes and blooms when you dig in. Higher makes the amp react more to how hard you pick, like a cranked vintage amp.",
		HumEnable:
			"Adds the faint hum of a real tube amp. Off is cleaner; on is a touch more like standing next to one.",
		Tempo:
			"The beat, in BPM, that tempo-synced effects follow. Around 60-80 is a slow ballad, 120 is a typical pop or rock song, 180+ is punk or thrash.",
		CabMicEnable:
			"Turns the cabinet and microphone sound on for headphones, USB and the direct out. Off gives the raw, fizzy amp signal there.",
		VolumePedalPost:
			"Where a volume pedal sits. Before the amp, rolling back cleans up the distortion (like turning down the guitar). After the amp, it only makes things quieter, for swells.",
		Feedback:
			"How many times the echo repeats. Low: one or two, like rockabilly. High: echoes pile up and trail off, like Pink Floyd or dub reggae.",
		Level: "The effect's own volume.",
		Time: "The gap before the echo. Very short: a quick 'slap', like Elvis or rockabilly. Medium: rhythmic echoes, like The Edge of U2. Long: big spacey repeats, like Pink Floyd.",
		Rate: "How fast the effect wobbles. Slow: a gentle sweep, like Pink Floyd. Fast: a nervous warble.",
		Depth:
			"How strong the wobble is. Low: a subtle shimmer, like The Police. High: seasick and woozy, like Nirvana's 'Come As You Are'.",
		TempoSync: "Locks the effect's speed or echo time to the tempo, so echoes land on the beat.",
		Subdivision:
			"Which beat the effect follows when tempo sync is on. Quarter notes echo once per beat; dotted eighths give the galloping echo of U2's 'Where the Streets Have No Name'.",
		Headroom:
			"How easily the effect itself gets gritty. Lower: dirty, lo-fi repeats, like old tape or garage recordings. Higher: clean.",
		Tone: "The effect's brightness. Lower: dark and distant. Higher: bright and present.",
		Decay:
			"How long the reverb rings. Short: a small room, like a tight funk or punk record. Long: a cathedral, like shoegaze and ambient (Slowdive, Cigarettes After Sex).",
		Predelay:
			"A tiny pause before the reverb starts. More keeps your notes clear in front of a big reverb, as on polished pop and ballad solos.",
		LowCut: "Thins out the effect's low end. Raise it to stop reverb or echoes from sounding muddy.",
		HiCut: "Darkens the effect. Lower it for a distant, vintage sound; raise it for a bright, modern one.",
		Modulation:
			"A slow drift inside the reverb. More makes it swirl and shimmer, like dream pop and ambient.",
		Mode: "Chorus: a thick, shimmering double, like 80s clean guitars (The Police, The Cure). Vibrato: the pitch itself wobbles, like an old surf or country record.",
		BitDepth:
			"Digital quality of the echoes. Lower is crunchy and lo-fi, like an old video game or early hip-hop sampler.",
		SampleRate: "Also digital quality. Lower is dull and grainy, like a cheap 80s sampler.",
		WowFlutter:
			"The pitch wobble of a worn tape machine. More makes the echoes waver, like an old psychedelic record.",
		BBDSize:
			"The size of the echo chip. Smaller: darker and grittier, like old analog delay pedals. Larger: cleaner.",
		Scale:
			"The second echo's timing compared with the first. Change it for bouncing, criss-crossing patterns, like ambient post-rock.",
		Threshold: "How loud you must play before the echoes get turned down.",
		Ducking:
			"How much the echoes are turned down while you play. They swell back when you pause, so fast solos stay clear.",
		DynamicAttack: "How quickly the echoes duck when you start playing.",
		DynamicRelease: "How quickly the echoes come back after you stop.",
		Intensity:
			"How strong the pulsing is. Low: a gentle shimmer. High: a deep throb, like the tremolo on The Smiths' 'How Soon Is Now?'.",
		Width: "How far the flanger sweeps by itself. At 0 it stays still.",
		Manual: "Where the flanger's sweep sits. Moving it by hand gives the jet-plane whoosh.",
		Regen: "How intense the flanging is. Higher is more metallic and jet-like, like Van Halen's 'Unchained'.",
		LampBias:
			"The shape of the vibe's throb. Higher is deeper and more lopsided, closer to Hendrix's 'Machine Gun'.",
		Drive:
			"Adds the growl of an overdriven organ speaker, like a rock organ or The Beatles' swirling guitar sounds.",
		Blend: "The balance between the speaker's high horn and its low rotor.",
		Normal: "The volume of your normal guitar next to the low octave.",
		Freq: "Where the filter sits. Low: dark and muffled. High: bright and nasal. Sweeping it is the 'wah' sound, like Hendrix's 'Voodoo Child'.",
		Q: "How sharp the filter is. Higher is peakier and more like a voice saying 'wow', as in funk and talk-box sounds.",
		Pitch: "Shifts the effect's pitch up or down.",
		Interval1:
			"How far the added note is from the one you play. An octave up is the Whammy sound (Rage Against the Machine); a third or fifth gives twin-guitar harmonies (Iron Maiden, Thin Lizzy).",
		Cents1:
			"Tiny detuning of the added note. A little gives a thick doubled sound, like 80s studio lead tones.",
		LevelVoice1: "The volume of the added note.",
		Time1Delay: "A small delay on the added note, so it sounds like a second player.",
		Attack:
			"How slowly notes fade in. Higher removes the pick sound, like a violin or a synth pad (Sigur Rós, ambient).",
		Dwell: "How hard the spring is driven. Higher gives a longer, wetter reverb, like surf guitar.",
		Drip: "The springy 'splash' on each note. More is the classic surf sound (Dick Dale, The Ventures).",
		Pitch1: "The pitch of the first shimmer voice floating above the reverb.",
		Pitch2: "The pitch of the second shimmer voice floating above the reverb.",
	},
	by: {
		"Opto Trem/Rate":
			"How fast the volume pulses. Slow: the swampy throb of Creedence's 'Born on the Bayou'. Fast: a nervous flutter.",
		"Rotary/Rate":
			"How fast the speaker spins. Slow: a gentle swirl. Fast: the shimmering warble on Soundgarden's 'Black Hole Sun'.",
		"Growler/Rate": "How fast the filter wobbles by itself.",
		"Gray Flanger/Rate":
			"How fast the flanger sweeps by itself. Slow: a long jet swoosh. Fast: an underwater warble.",
		"Script Mod Phaser/Rate":
			"How fast the phaser sweeps. Slow: the swirl on Van Halen's 'Ain't Talkin' 'bout Love'. Fast: a bubbly warble.",
		"Ubiquitous Vibe/Rate":
			"How fast the vibe throbs. Slow: Pink Floyd's 'Breathe'. Faster: Hendrix's 'Machine Gun'.",
		"Plasti Chorus/Rate":
			"How fast the chorus wobbles. Slow: a wide shimmer, like The Police. Fast: a watery warble.",
	},
	cats: {
		Delay: "Echoes: your playing repeated a moment later. Think U2, Pink Floyd, rockabilly slap-back.",
		Modulation:
			"Movement: the sound wobbles, swirls or pulses. Think Van Halen's phaser, The Police's chorus, Hendrix's vibe.",
		"Pitch/Filter":
			"Adds other notes or reshapes the tone: octaves (The White Stripes), harmonies (Iron Maiden), wah and synth sounds.",
		Reverb:
			"Space around the guitar, from a small room to a cathedral. Think surf rock's spring, or the huge wash of shoegaze.",
	},
	// Amps: what Line 6 says each is based on or inspired by then who it sounds like.
	amps: {
		Clean:
			"Clarity: a Line 6 design for a pristine clean that stays clean even when loud. Think funk rhythm, pop, John Mayer's clean parts.",
		Boutique:
			"Aristocrat: Line 6's take on rare boutique 'black-panel' amps: a warm clean that breaks up when you dig in. Think blues: Stevie Ray Vaughan, John Mayer.",
		Chime:
			"Carillon: inspired by the famous British EL84 combo (the Vox AC30 sound), only bigger. Jangly and chiming. Think The Beatles, Brian May of Queen, The Edge of U2.",
		Crunch:
			"Voltage: inspired by the classic British 'plexi' (the old Marshall sound) with extra gain. Think AC/DC, Led Zeppelin, early Van Halen.",
		Dynamic:
			"Kinetic: a Line 6 design that goes from clean to heavy just by how hard you play or your guitar's volume knob. Think Foo Fighters, modern rock.",
		"Hi Gain":
			"Oblivion: a Line 6 design for modern metal and 80s thrash: tight and heavy with deep lows. Think Metallica, Slayer, Slipknot.",
		"Clean 2":
			"Archetype Clean Mod: based on the clean channel of a PRS Archon. A rich, full modern clean. Think modern pop, worship music, clean parts in progressive metal.",
		"Boutique 2":
			"Grammatico GSG: based on the Grammatico GSG100, a boutique amp in the Dumble tradition. A smooth, singing lead tone. Think Robben Ford, Larry Carlton, John Mayer's solos.",
		"Chime 2":
			"Elmsley: a Line 6 design with smooth lows and sparkling highs that stay clear when driven. Think indie and alternative rock crunch.",
		"Crunch 2":
			"2204 Mod: based on a modded Marshall JCM800, the 80s rock amp. Aggressive and cutting. Think Guns N' Roses, Judas Priest, Metallica's 'Kill 'Em All'.",
		"Dynamic 2":
			"Ventoux: a Line 6 design mixing early-70s Orange and 'tweed' amp circuits: thick, mid-heavy drive. Think 70s rock, stoner rock, Neil Young's ragged crunch.",
		"Hi Gain 2":
			"Badonk: a Line 6 design with a Mesa Rectifier-style power section: extremely heavy, with a massive low end. Think nu-metal and down-tuned modern metal: Korn, Meshuggah.",
	},
	models: {
		"Simple Delay":
			"A clean, plain echo. Set it to follow the beat for the rhythmic echoes of The Edge (U2).",
		"Vintage Digital":
			"An early digital echo that can go crunchy and lo-fi. Think 80s pop and new wave: The Police.",
		"Transistor Tape":
			"A tape echo based on the Maestro Echoplex: warm repeats that wobble and fade darker. Think Led Zeppelin, Eddie Van Halen, or rockabilly slap-back at short settings.",
		"Adriatic Delay":
			"An analog echo in the style of the BOSS DM-2 pedal: dark, soft repeats with a gentle wobble. Think early U2, The Cure, indie rock.",
		"Dual Delay":
			"Two echoes at different times that bounce around. Think ambient and post-rock: Explosions in the Sky.",
		"Ducking Delay":
			"Echoes that step back while you play and swell up when you pause, so fast solos stay clear.",
		"Plasti Chorus":
			"Chorus, based on an Arion pedal: a shimmering, doubled sound. Think 80s clean guitars: The Police, The Cure, Nirvana's 'Come As You Are'.",
		"Opto Trem":
			"Tremolo, based on old Fender amps: the volume pulses up and down. Think surf and swamp rock: Creedence's 'Born on the Bayou', The Smiths' 'How Soon Is Now?'.",
		"Script Mod Phaser":
			"Phaser, based on the MXR Phase 90: a slow swoosh through the tone. Think Van Halen's 'Eruption' and 'Ain't Talkin' 'bout Love', or Pink Floyd.",
		"Gray Flanger":
			"Flanger, based on the MXR 117: a metallic, jet-plane whoosh. Think Van Halen's 'Unchained', Heart's 'Barracuda'.",
		"Ubiquitous Vibe":
			"Based on the Uni-Vibe pedal: a thick, watery throb. Think Jimi Hendrix's 'Machine Gun', Pink Floyd's 'Breathe', Robin Trower.",
		Rotary:
			"Based on a Leslie spinning speaker: a swirling, organ-like warble. Think Soundgarden's 'Black Hole Sun', late Beatles, Stevie Ray Vaughan's 'Cold Shot'.",
		"Bass Octaver":
			"Based on the EBS OctaBass: adds a note one octave lower, so the guitar sounds like a bass. Think The White Stripes' 'Seven Nation Army', Royal Blood.",
		Growler:
			"A synth filter that makes the guitar growl and 'talk' like a wah. Think funk, Muse, electronic-rock sounds.",
		"Pitch Harmony":
			"Adds a second note in harmony with yours, like two guitarists. Think Iron Maiden, Thin Lizzy, Brian May.",
		"Tycoctavia Fuzz":
			"Based on the Tycobrahe Octavia: a fuzz with a screaming octave on top. Think Jimi Hendrix's 'Purple Haze' solo.",
		"Pitch Shift":
			"Shifts the guitar's pitch up or down. Think Tom Morello's squeals in Rage Against the Machine, or Jack White's solos.",
		"Synth String":
			"Turns the guitar into a slow, swelling string pad, like an 80s guitar synth. Think ambient and post-rock: Sigur Rós.",
		"Hot Spring":
			"Spring reverb: the splashy, 'boingy' sound of old amps. Think surf rock (Dick Dale), rockabilly, classic blues.",
		Hall: "A large concert hall: big, smooth and long. Think Pink Floyd solos and 80s power ballads.",
		Chamber: "A studio echo room: warm and natural, never too big. Think 60s and 70s classic-rock records.",
		Plate:
			"A studio plate: bright, dense and smooth. The classic reverb on countless rock records, from Led Zeppelin to Pink Floyd.",
		Ganymede:
			"A huge, dreamy wash that slowly drifts. Think shoegaze and dream pop: Slowdive, Cigarettes After Sex.",
		Plateaux:
			"Shimmer reverb: the tail rises in pitch like a choir above your notes. Think the intro of U2's 'Where the Streets Have No Name', post-rock.",
	},
};
