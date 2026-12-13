# AudioBus Input Composer

An autonomous composer that creates musical events from rules, musical memory, time, emotion and energy, then sends them into AudioBus for connected instruments to perform.

The aim is to let a person establish a musical identity, steer its expression and hear it develop without entering every note. The composer should remember themes, coordinate parts, create contrast, leave space and bring phrases to meaningful endings. Its decisions should be understandable, reproducible and open to adjustment.

Version 0.7 includes 28 genre profiles, 13 melody generators, seven instrumental roles and nine live cues. The TypeScript library powers the `<audiobus-composer>` web component, browser demo and AudioBus/MIDI adapters. [Listening and live direction](docs/listening-and-live-direction.md) explains the listening research, what changed in the score, how to try each experimental technique and what still needs testing with listeners.

## Run it

Use Node.js 24 and pnpm 10.28.2 (the pinned package manager).

```sh
pnpm install
pnpm dev
```

Open the local address printed by Vite. Choose a genre, drag across the emotion star and press **Start**. In Live loop the composer develops successive eight-bar phrases until you choose **Finish** or **Stop**. Stop releases owned notes immediately. You can also choose a MIDI output or attach an existing AudioBus Peer.

**Try a live take.** Pick Disco and start with **Explore** near Familiar. Raise **Energy** to bring in a busier groove. Switch **Generator** to Step phasing, then move Explore toward Adventurous to shift the tune against the pulse. Tap **Breakdown** and then **Drop** a few bars later. Tap the same armed pad again to cancel it before it lands.

**Play a pattern.** Open **Live patterns** and tap **Disco**, **Tresillo** and **Echo** to layer drums, bass and melody. Try **Moving ratchet** every bar and press **Apply**. Each bar doubles the attacks in a different quarter. **Undo** steps back through edits. **Clear part** hands that part back to the composer. See [Algorave and editable song parts](docs/28-algorave-live-patterns.md) for the research, a notation guide and worked examples.

Energy, Explore, generator, live patterns, swing and instrument changes enter on a bar line. Genre, tempo, meter and emotion wait for the next phrase. Use the family menu and intensity slider for precise alternatives to the star.

```sh
pnpm check          # Type checking
pnpm test           # Library, musical invariants and transport tests
pnpm build          # ESM library + declarations in dist/, deployable demo in site/
pnpm exec playwright install chromium
pnpm test:browser   # Desktop and mobile component tests against the built site
```

## Make a full song and vary it live

Choose **Arrangement → Full song**, then **Band → Layered** or **Full band**. Short, Standard and Long provide 48, 80 and 112 bars. Standard runs Intro → Verse 1 → Build → Chorus → Verse 2 → Build → Chorus → Bridge → Final chorus → Outro, and stops after the final cadence. At 120 BPM that is about 2 minutes 40 seconds. Live loop keeps the original continuous behaviour.

The arrangement changes which instruments play and how much energy they use. The intro withholds the lead, verses leave room for answers, builds introduce arpeggios, choruses open up the selected band, the bridge removes the rhythm section, and the outro thins out. The pad supplies quiet sustained harmony; the arpeggio adds interlocking chord tones; the answering line plays in gaps in the melody. Existing melody, bass, harmony and percussion remain independently available.

### Steer while playing

- Toggle instruments directly, or switch between Simple, Layered and Full band. Changes enter at the next bar; a song section can still rest an enabled instrument.
- Press **Fill** for a one-bar pickup, **Vary** for a new elaboration of the same theme, or **Theme** to restore its original material. These join Crescendo, Breakdown, Bridge, Drop, Key change and Resolve. Keys **1–9** follow the displayed cue order; Escape cancels an armed cue.
- Click any song section to launch it at the next bar, use **Next section**, or hold the current section with **Repeat section**. Clicking a section while stopped starts there.
- Move **Explore** left for a recurring rhythm, right for displaced replies. The opening of each chorus recalls the same rhythmic hook even after a generator change. **Theme** clears Vary. Centre Explore to hear the generator without extra steering.

In Full song mode, **Export MIDI** and **Save score** export the complete planned arrangement using the current settings. **Save performance log** records the actual live dispatches, including navigation and cues. A shared URL retains the arrangement, length, instrument choices and variation. The browser provides distinct preview timbres; connected MIDI/AudioBus instruments determine the final sound.

### Save a favourite bar

Hold a bar below the piano roll, or select **Pin** and tap a bar that has a melody. The composer remembers its timing, dynamics and scale degrees. It fits the tune to the current chord on bars 1 and 5 wherever the lead plays. Tap **Vary** to leave the pin temporarily and **Theme** to recall it at the next eligible bar. **Clear pin** returns to the generated material. The demo link saves one pin.

### Change the pulse

Open **Theme & harmony → Meter**. Start with Waltz in **3/4**, then try **6/8** at the same tempo. Listen for three quarter beats changing into two groups of three eighths. **7/8** groups the pulse as 2 + 2 + 3. **4/4** remains the default for all styles. Tempo and tap always count quarter notes. Each section stays eight bars long and the exported MIDI carries the selected time signature.

### Trade two bars with a keyboard

Open **Sound & MIDI**, connect **Follow MIDI input** and enable **Trade two bars with MIDI**. Start a Live loop with Melody enabled. Play during bars 1–2, then leave bars 3–4 open. The composer fits your rhythm to the next chords and inverts the second bar’s contour. The exchange repeats on bars 5–8, with closing cadences taking priority. Play during a reply to take over the rest of the exchange. Already sounding notes finish normally.

Monitor your keyboard through its own instrument. The composer listens to input without echoing raw notes. Trading stays local to the performance. Use **Save performance log** for the generated replies, or pin a reply you want to reuse.

## Use the library or component

After building, import the library directly from `dist/index.js` in Node or a browser. The package exports also support `audiobus-input-composer` and `audiobus-input-composer/component` when installed from a local package archive. No npm publication is assumed.

```js
import { compose, scoreToMidi } from './dist/index.js';

const score = compose({
  seed: 'first-light', algorithm: 'markov', emotion: 'anticipation',
  intensity: 0.7, energy: 0.5, tempo: 104, bars: 16,
});
const midiFile = scoreToMidi(score);
```

```html
<script type="module" src="./dist/component/index.js"></script>
<audiobus-composer emotion="joy" energy="0.5"></audiobus-composer>
```

```js
const composer = document.querySelector('audiobus-composer');
composer.peer = existingAudioBusPeer; // A connected audiobus-protocol Peer with sendMidi(bytes)
composer.addEventListener('composer-phrase', event => console.log(event.detail));
```

See the [API and integration guide](docs/implementation.md) for options, events, host-owned playback, recording, deployment and implementation limits.

## Deploy the demo

[The deployment workflow](.github/workflows/deploy.yml) builds and tests the library and web component, then publishes `site/` to GitHub Pages on pushes to `main` or manual dispatch. Enable **Settings → Pages → Source → GitHub Actions** in the repository, then push the files to `main`. The workflow's deployment environment reports the resulting URL. Its relative asset paths support repository subdirectories and custom domains.

The deployed site includes the genre gallery (`gallery.html`) and standalone ESM modules under `library/` for embedding. The demo page keeps the selected settings in its URL, so a link reproduces the same music. [Continuous integration](.github/workflows/ci.yml) runs type checks, unit tests, production builds and desktop/mobile browser tests on pull requests. The workflows do not publish a package to npm.

## Implemented musical foundation

The main menu groups 28 styles, including Disco, Neo-soul, Reggaeton, Amapiano, Dub, Trance, Post-rock and IDM / glitch. Profiles supply the groove, harmony, instrumental patterns and loop form. The original motif, Markov, Life, evolution, grammar, Euclidean and torus engines now sit alongside six experimental processes. Try phasing, time reversal, additive phrases, rhythmic sieves, Thue–Morse inversion and the logistic map. The composer compares melodic proposals against the emotion's tension curve. See [the implementation notes](docs/implementation.md#genres) for the harmony, voice leading, groove and cadence rules.

Each genre also has a timing feel: a laid-back boom-bap snare, a jazz melody behind the ride, machine-tight techno. The feel is stored beside each note's notated start and played by the transport and MIDI export. A change of key, from a section's key lift or from the controls while playing, is prepared by the new key's dominant in the last bar. A connected MIDI keyboard can lead: the composer follows the key you play, and your last notes can become its theme.

`scoreMetrics(score)` measures what the generator does to the music (chord tones on strong beats, syncopation, repetition, pitch variety, range, widest leap, parallels, density, timing looseness). The tests hold every genre to bounds on these. [The gallery page](gallery.html) shows every genre and emotion side by side with these measures and plays any of them.

The Plutchik interface retains PhotoSYNTH's original 32 SVG paths and maps them to 24 named selections. Energy remains independent of intensity. Scores preserve part, degree, motif and decision provenance; exports provide MIDI and JSON. Live performance logs preserve phrase snapshots and actual MIDI dispatches.

This version implements a focused subset of the research. Full species-counterpoint solving, formal schemata/partimento realization, calibrated tension models, reharmonisation grammars, learned models, microtonal transport and the wider 115-method catalogue remain research topics. Emotion mappings are creative profiles awaiting listening evaluation.

## What we are trying to achieve

Build an Input that supplies its own musical activity: melody, bass, harmony, percussion, rests, articulation and expressive controls. It should work across several timescales, from the next attack to a phrase, section and complete performance.

A small motif should be able to become a recognizable musical identity. The system can repeat it, answer it, transform it, move it between parts and return to it after contrasting material. Harmony, rhythm and arrangement should support that development rather than emerge from unrelated generators competing for attention.

The output is symbolic music: pitches, onsets, durations, velocities, note releases and supported control events. AudioBus and the receiving instruments turn those decisions into sound. Musical meaning such as scale degree, harmonic role, phrase position and motif origin belongs in the internal score, beyond the information carried by an individual MIDI message.

## How a person steers it

The primary interface will adapt the **Plutchik emotion diagram from PhotoSYNTH.lol**. Selecting an emotion and its intensity expresses an intended character. A separate **Energy** control steers activity and arrangement. Musical profiles define how those intentions affect contour, harmony, rhythm, articulation and development.

These mappings are creative hypotheses to evaluate with listeners. They need to preserve differences between emotional families and allow several musical interpretations of the same selection. Changes should take effect at suitable musical boundaries, with clear feedback about the selected and currently applied state.

See the [Plutchik interface specification](docs/18-plutchik-interface.md).

## How the composer could work

The proposed engine combines a conductor for form and phrase goals, a harmony planner, motif memory and generators for individual parts. An arrangement stage coordinates their proposals. A validator and scheduler deliver the accepted score and manage note lifetimes. A performance record preserves the resolved events and the reasons behind important choices.

The research explores Markov chains, evolutionary search, Game of Life and other automata, grammars, pattern algebra, constraints, agents, pitch geometry and learned symbolic models. Each method has a musical responsibility and explicit limits. The goal is to choose useful combinations and test their contribution to coherence, expression and control.

Algorave and live-coding systems inform pattern structure, musical time, variation and live transitions. Inclusive City informs planning, identity and memory. HarmonEasy contributes pitch-set exploration, harmonic geometry, ensemble agency, synchronization and practical AudioBus note handling.

## What a successful first version looks like

- Develop a small authored motif over several minutes while retaining a recognizable identity.
- Coordinate melody, bass and accompaniment around shared phrase and harmonic goals.
- Respond audibly to emotion and Energy changes while preserving committed musical events.
- Handle silence, transitions, timing interruptions and stopping with correct note releases.
- Save and replay the actual performed score, with inspectable decisions and control history.

## Explore the research

- [Research index](docs/README.md): the complete reading guide and evidence conventions.
- [Concept and boundaries](docs/01-concept-and-boundaries.md): intended behaviour and success criteria.
- [Composer architecture](docs/11-composer-architecture.md): musical planning, ownership and event delivery.
- [115 individual technique studies](docs/techniques/README.md): mechanisms, examples, output effects, control mappings, limitations and sources.
- [Combining techniques](docs/techniques/COMBINING.md): eight proposed composition pipelines and ways to evaluate them.
- [Algorave practice and lineages](docs/19-algorave-history-practice-and-lineages.md): the practice, related systems and successor relationships.
- [HarmonEasy research and reuse](docs/27-harmoneasy-research-and-reuse.md): findings from its research and selected implementation paths.
- [Roadmap](docs/15-roadmap-and-open-questions.md) and [research gaps](docs/26-research-gaps-and-experiment-programme.md): implementation priorities and unresolved questions.

The documents distinguish source findings, inspected code, inherited interpretations and project proposals. Documentation and mathematical checks establish consistency; musical usefulness still requires a working instrument and listening evaluation.
