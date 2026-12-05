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
		gain: "Sets how much the amp distorts. Low: clean, for funk. Middle: crunchy, for hard rock. High: heavy, for metal. Think: AC/DC at middle settings.",
		bass: "Sets the low end. Turn it up for a big, heavy sound, as in stoner rock or doom. Turn it down for a tight, clear sound, as in funk or fast metal riffs.",
		mid: "Sets the middle of the tone, the 'voice' of the guitar. Turn it up to cut through the band. Turn it down for the hollow, scooped sound of 80s thrash. Think: early Metallica.",
		treble:
			"Sets the brightness. Up: sharp and jangly, as in surf rock. Down: dark and smooth, as in jazz or stoner rock.",
		presence:
			"Sets the bite at the very top. Up: aggressive and crisp, as in punk or modern metal. Down: soft and round, as in blues or jazz.",
		channelVolume:
			"Sets only how loud this preset is. The tone does not change. Use it to make your clean and distorted presets equally loud.",
		boostOn:
			"Adds a push before the amp, like an overdrive pedal. You get more drive and sustain. Use it for solos or to tighten a metal riff. Think: Stevie Ray Vaughan.",
		boostLevel:
			"Sets how hard the boost pushes. A low setting thickens a blues lead. A high setting gives singing sustain. Think: Slash.",
		gateOn:
			"Cuts hiss and hum when you stop playing. Use it with high-gain sounds, where silence between riffs is important. Think: Pantera.",
		gateThreshold:
			"Sets how loud you must play before sound gets through. Higher gives fully silent stops for tight metal riffs. But it can also cut quiet notes.",
		gateDecay:
			"Sets how fast the sound stops after you stop playing. Short: very tight, as in modern metal. Long: notes fade out naturally.",
		fx1Amount:
			"Sets how much of the effect you hear. Low: a hint in the background. High: the effect takes over, as in shoegaze or ambient. Think: My Bloody Valentine.",
		fx2Amount:
			"Sets how much of the effect you hear. Low: a hint in the background. High: the effect takes over, as in shoegaze or ambient. Think: My Bloody Valentine.",
		fx1On: "Switches this effect on or off, like stepping on a pedal.",
		fx2On: "Switches this effect on or off, like stepping on a pedal.",
		fx1Post:
			"Before the amp, the amp distorts the effect with the guitar: raw and gritty, like a pedal into a loud amp. After the amp, the effect stays clean and clear, like a studio recording.",
		fx2Post:
			"Before the amp, the amp distorts the effect with the guitar: raw and gritty, like a pedal into a loud amp. After the amp, the effect stays clean and clear, like a studio recording.",
		cabinet:
			"Sets the speaker cabinet you hear in headphones, USB and the direct out. 1x12: small and focused, like a club combo. 4x12: big and deep, like a rock or metal stack. It does not change the amp's own speaker.",
		mic: "Sets the microphone on the cabinet, for headphones, USB and the direct out. The 57 Dynamic is the classic rock guitar sound. Ribbon mics (121) are warmer and smoother. Condensers are brighter and more detailed.",
		fxLoop: "Turns on the amp's effects loop. Use it for real pedals connected to its send and return jacks.",
	},
	// Advanced settings by name; `by` holds overrides for one model ("Model/Name").
	deep: {
		Sag: "Sets how much the amp 'gives' when you play hard. High: soft and bluesy, like old Fender amps. Low: tight, with a fast response, as in modern metal. Think: Neil Young.",
		Bias: "Sets how hot the amp's tubes run. Higher: warm and thick, as in classic rock. Lower: cold and gritty, as in garage rock. Think: The Black Keys.",
		BiasX:
			"Sets how much the tone compresses and swells when you pick hard. Higher makes the amp respond more to your pick attack, like a loud vintage amp.",
		HumEnable:
			"Adds the quiet hum of a real tube amp. Off is cleaner. On sounds more like a real amp in the room.",
		Tempo:
			"Sets the beat, in BPM, for tempo-synced effects. 60-80 is a slow ballad. 120 is a typical pop or rock song. 180+ is punk or thrash.",
		CabMicEnable:
			"Turns the cabinet and microphone sound on for headphones, USB and the direct out. When off, these outputs get the raw, fizzy amp signal.",
		VolumePedalPost:
			"Sets where the volume pedal is. Before the amp, a lower volume cleans up the distortion, like the guitar's volume knob. After the amp, it only makes the sound quieter. Use this for swells.",
		Feedback:
			"Sets how many times the echo repeats. Low: one or two repeats, as in rockabilly. High: echoes build up and fade slowly, as in dub reggae. Think: Pink Floyd.",
		Level: "The effect's own volume.",
		Time: "Sets the time before the echo. Very short: a quick 'slap', as in rockabilly. Medium: rhythmic echoes. Long: big, spacey repeats.",
		Rate: "Sets how fast the effect moves. Slow: a gentle sweep. Fast: a nervous warble.",
		Depth:
			"Sets how strong the wobble is. Low: a light shimmer. High: seasick and unsteady. Think: Nirvana, 'Come As You Are'.",
		TempoSync: "Locks the effect's speed or echo time to the tempo, so echoes land on the beat.",
		Subdivision:
			"Sets which note value the effect follows when tempo sync is on. Quarter notes echo once per beat. Dotted eighths give a galloping echo. Think: U2, 'Where the Streets Have No Name'.",
		Headroom:
			"Sets how easily the effect itself distorts. Lower: dirty, lo-fi repeats, like old tape or garage recordings. Higher: clean.",
		Tone: "The effect's brightness. Lower: dark and distant. Higher: bright and present.",
		Decay:
			"Sets how long the reverb rings. Short: a small room, as on tight funk or punk records. Long: a cathedral, as in shoegaze and ambient. Think: Slowdive.",
		Predelay:
			"Adds a short pause before the reverb starts. More pause keeps your notes clear in front of a big reverb. Use it for polished pop and ballad solos.",
		LowCut: "Removes low end from the effect. Raise it to stop reverb or echoes from sounding muddy.",
		HiCut:
			"Removes high end from the effect. Lower it for a distant, vintage sound. Raise it for a bright, modern sound.",
		Modulation:
			"Adds slow movement inside the reverb. More makes it swirl and shimmer, as in dream pop and ambient.",
		Mode: "Chorus: a thick, shimmering double, as on 80s clean guitars. Vibrato: the pitch itself wobbles, as on old surf or country records.",
		BitDepth:
			"Sets the digital quality of the echoes. Lower is crunchy and lo-fi, like an old video game or an early hip-hop sampler.",
		SampleRate: "Also sets the digital quality. Lower is dull and grainy, like a cheap 80s sampler.",
		WowFlutter:
			"Adds the pitch wobble of a worn tape machine. More makes the echoes waver, as on old psychedelic records.",
		BBDSize:
			"Sets the size of the echo chip. Smaller: darker and grittier, like old analog delay pedals. Larger: cleaner.",
		Scale:
			"Sets the second echo's time relative to the first. Change it to get bouncing, crossing patterns, as in ambient post-rock.",
		Threshold: "Sets how loud you must play before the effect turns the echoes down.",
		Ducking:
			"Sets how much the effect turns the echoes down while you play. They swell back when you pause, so fast solos stay clear.",
		DynamicAttack: "Sets how quickly the echoes go down when you start playing.",
		DynamicRelease: "Sets how quickly the echoes come back after you stop.",
		Intensity:
			"Sets how strong the pulse is. Low: a gentle shimmer. High: a deep throb. Think: The Smiths, 'How Soon Is Now?'.",
		Width: "Sets how far the flanger sweeps by itself. At 0, it does not move.",
		Manual: "Sets the position of the flanger's sweep. Move it by hand to get the jet-plane whoosh.",
		Regen:
			"Sets how strong the flanging is. Higher is more metallic and jet-like. Think: Van Halen, 'Unchained'.",
		LampBias:
			"Sets the shape of the vibe's throb. Higher is deeper and less even. Think: Hendrix, 'Machine Gun'.",
		Drive:
			"Adds the growl of an overdriven organ speaker, as in rock organ or swirling guitar sounds. Think: The Beatles.",
		Blend: "Sets the balance between the speaker's high horn and its low rotor.",
		Normal: "Sets the volume of your normal guitar sound next to the low octave.",
		Freq: "Sets the filter's position. Low: dark and muffled. High: bright and nasal. Move it up and down to get the 'wah' sound. Think: Hendrix, 'Voodoo Child'.",
		Q: "Sets how sharp the filter is. Higher gives a sharper peak, more like a voice saying 'wow'. Use it for funk and talk-box sounds.",
		Pitch: "Shifts the effect's pitch up or down.",
		Interval1:
			"Sets the distance from the note you play to the added note. An octave up gives the Whammy sound. A third or fifth gives twin-guitar harmonies. Think: Iron Maiden.",
		Cents1:
			"Detunes the added note by a small amount. A little gives a thick, doubled sound, like 80s studio lead tones.",
		LevelVoice1: "Sets the volume of the added note.",
		Time1Delay: "Adds a small delay to the added note, so it sounds like a second player.",
		Attack:
			"Sets how slowly notes fade in. Higher removes the pick sound, like a violin or a synth pad. Think: Sigur Rós.",
		Dwell:
			"Sets how hard the effect drives the spring. Higher gives a longer, wetter reverb, as in surf guitar.",
		Drip: "Sets the springy 'splash' on each note. More gives the classic surf sound. Think: Dick Dale.",
		Pitch1: "Sets the pitch of the first shimmer voice above the reverb.",
		Pitch2: "Sets the pitch of the second shimmer voice above the reverb.",
	},
	by: {
		"Opto Trem/Rate":
			"Sets how fast the volume pulses. Slow: a swampy throb. Think: Creedence, 'Born on the Bayou'. Fast: a nervous flutter.",
		"Rotary/Rate":
			"Sets how fast the speaker spins. Slow: a gentle swirl. Fast: a shimmering warble. Think: Soundgarden, 'Black Hole Sun'.",
		"Growler/Rate": "Sets how fast the filter wobbles by itself.",
		"Gray Flanger/Rate":
			"Sets how fast the flanger sweeps by itself. Slow: a long jet whoosh. Fast: an underwater warble.",
		"Script Mod Phaser/Rate":
			"Sets how fast the phaser sweeps. Slow: a swirl. Think: Van Halen, 'Ain't Talkin' 'bout Love'. Fast: a bubbly warble.",
		"Ubiquitous Vibe/Rate":
			"Sets how fast the vibe throbs. For a slow setting, think: Pink Floyd, 'Breathe'.",
		"Plasti Chorus/Rate":
			"Sets how fast the chorus wobbles. Slow: a wide shimmer. Think: The Police. Fast: a watery warble.",
	},
	cats: {
		Delay: "Echoes: the effect repeats your playing a short time later. Think: U2.",
		Modulation:
			"Movement: the sound wobbles, swirls or pulses. This includes phaser, chorus and vibe. Think: Van Halen.",
		"Pitch/Filter":
			"Adds other notes or changes the shape of the tone: octaves, harmonies, wah and synth sounds. Think: The White Stripes.",
		Reverb:
			"Adds space around the guitar, from a small room to a cathedral. Examples: the spring sound of surf rock, or the big wash of shoegaze.",
	},
	// Amps: what Line 6 says each is based on or inspired by then who it sounds like.
	amps: {
		Clean:
			"Clarity: a Line 6 design for a pure clean sound that stays clean at high volume. Use it for funk rhythm and pop. Think: John Mayer.",
		Boutique:
			"Aristocrat: Line 6's version of rare boutique 'black-panel' amps. It gives a warm clean sound for blues that starts to distort when you pick hard. Think: Stevie Ray Vaughan.",
		Chime:
			"Carillon: inspired by the famous British EL84 combo (the Vox AC30 sound), but bigger. The sound is jangly and chiming. Think: The Beatles.",
		Crunch:
			"Voltage: inspired by the classic British 'plexi' (the old Marshall sound), with more gain. Think: AC/DC.",
		Dynamic:
			"Kinetic: a Line 6 design for modern rock that goes from clean to heavy. Your pick attack or your guitar's volume knob controls the change. Think: Foo Fighters.",
		"Hi Gain":
			"Oblivion: a Line 6 design for modern metal and 80s thrash. It is tight and heavy, with deep lows. Think: Metallica.",
		"Clean 2":
			"Archetype Clean Mod: based on the clean channel of a PRS Archon. It gives a rich, full, modern clean sound. Use it for modern pop, worship music, or clean parts in progressive metal.",
		"Boutique 2":
			"Grammatico GSG: based on the Grammatico GSG100, a boutique amp in the Dumble tradition. It gives a smooth, singing lead tone. Think: Robben Ford.",
		"Chime 2":
			"Elmsley: a Line 6 design with smooth lows and bright highs that stay clear when driven. Use it for indie and alternative rock crunch.",
		"Crunch 2":
			"2204 Mod: based on a modified Marshall JCM800, the 80s rock amp. It is aggressive and cutting. Think: Guns N' Roses.",
		"Dynamic 2":
			"Ventoux: a Line 6 design that mixes early-70s Orange and 'tweed' amp circuits. It gives a thick drive with strong mids, for 70s rock and stoner rock. Think: Neil Young.",
		"Hi Gain 2":
			"Badonk: a Line 6 design with a Mesa Rectifier-style power section. It is very heavy, with a massive low end, for nu-metal and down-tuned modern metal. Think: Korn.",
	},
	models: {
		"Simple Delay": "A clean, plain echo. Sync it to the tempo for rhythmic echoes. Think: The Edge of U2.",
		"Vintage Digital":
			"An early digital echo that can sound crunchy and lo-fi. Use it for 80s pop and new wave. Think: The Police.",
		"Transistor Tape":
			"A tape echo based on the Maestro Echoplex. The repeats are warm, wobble and get darker as they fade. At short settings, it gives rockabilly slap-back. Think: Led Zeppelin.",
		"Adriatic Delay":
			"An analog echo in the style of the BOSS DM-2 pedal. The repeats are dark and soft, with a gentle wobble. Use it for indie rock. Think: early U2.",
		"Dual Delay":
			"Two echoes at different times that bounce around. Use it for ambient and post-rock. Think: Explosions in the Sky.",
		"Ducking Delay":
			"The echoes go down while you play and swell back when you pause, so fast solos stay clear.",
		"Plasti Chorus":
			"Chorus, based on an Arion pedal: a shimmering, doubled sound. Use it for 80s clean guitars. Think: The Police.",
		"Opto Trem":
			"Tremolo, based on old Fender amps: the volume pulses up and down. Use it for surf and swamp rock. Think: Creedence, 'Born on the Bayou'.",
		"Script Mod Phaser":
			"Phaser, based on the MXR Phase 90: a slow whoosh through the tone. Think: Van Halen, 'Eruption'.",
		"Gray Flanger":
			"Flanger, based on the MXR 117: a metallic, jet-plane whoosh. Think: Van Halen, 'Unchained'.",
		"Ubiquitous Vibe":
			"Based on the Uni-Vibe pedal: a thick, watery throb. Think: Jimi Hendrix, 'Machine Gun'.",
		Rotary:
			"Based on a Leslie rotating speaker: a swirling, organ-like warble. Think: Soundgarden, 'Black Hole Sun'.",
		"Bass Octaver":
			"Based on the EBS OctaBass. It adds a note one octave lower, so the guitar sounds like a bass. Think: The White Stripes, 'Seven Nation Army'.",
		Growler:
			"A synth filter that makes the guitar growl and 'talk' like a wah. Use it for funk and electronic rock. Think: Muse.",
		"Pitch Harmony": "Adds a second note in harmony with yours, like two guitarists. Think: Iron Maiden.",
		"Tycoctavia Fuzz":
			"Based on the Tycobrahe Octavia: a fuzz with a screaming octave on top. Think: Jimi Hendrix, the 'Purple Haze' solo.",
		"Pitch Shift":
			"Shifts the guitar's pitch up or down. Think: Tom Morello's squeals in Rage Against the Machine.",
		"Synth String":
			"Turns the guitar into a slow, swelling string pad, like an 80s guitar synth. Use it for ambient and post-rock. Think: Sigur Rós.",
		"Hot Spring":
			"Spring reverb: the splashy, 'boingy' sound of old amps. Use it for surf rock, rockabilly and classic blues. Think: Dick Dale.",
		Hall: "A large concert hall: big, smooth and long. Use it for 80s power ballads. Think: Pink Floyd solos.",
		Chamber:
			"A studio echo room: warm and natural, never too big. Use it for the sound of 60s and 70s classic-rock records.",
		Plate:
			"A studio plate: bright, dense and smooth. It is the classic reverb on many rock records. Think: Led Zeppelin.",
		Ganymede: "A huge, dreamy wash that slowly drifts. Use it for shoegaze and dream pop. Think: Slowdive.",
		Plateaux:
			"Shimmer reverb: the tail rises in pitch, like a choir above your notes. Use it for post-rock. Think: U2, 'Where the Streets Have No Name' (the intro).",
	},
};
