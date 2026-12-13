# 28 · From Algorave to editable song parts

Research update, 13 December 2026. Read [the scene history](19-algorave-history-practice-and-lineages.md) for context and [pattern semantics](20-pattern-semantics-and-live-editing.md) for the earlier design questions. This chapter follows the lineages into the current composer. All examples below use its local notation.

**Try this first.** Start a Pop loop. Open **Live patterns**. Tap **Disco** for a steady kick, **Tresillo** to put three bass attacks against four beats, then **Space** to let the existing tune through only at the edges of each bar. Listen for where the bass lands relative to the claps. Tap **Undo** once to restore the complete tune over the same rhythm section. Each tap changes one part. A tap on another preset for the same part replaces it.

## Where the ideas came from

[Collins and McLean, NIME 2014](https://www.nime.org/proc/nime2014_ncollins/index.html) describe a performance scene with varied musical and technical practices. In [McLean’s retrospective](https://slab.org/2025/11/25/when-was-tidalcycles-born/), early experiments with pattern rotation and compact rhythm syntax date to 2006. The chronology matters. Treating Algorave as a fixed drum kit would lose the ability to change a musical rule while listeners follow a pulse. Here that ability works over any genre, including a waltz.

[McLean et al., *Uzulangs*, NIME 2026, especially §§2–4 and 6–7](https://nime.org/proceedings/2026/nime2026_9.pdf) describe a family of related pattern languages. They trace how a small Haskell reimplementation helped the developers of Vortex and Strudel. They examine time queries, compact syntax, transformations, feedback and the choices involved in aligning two patterns. Their proposed shared vocabulary suggests a useful test for us. Two programs that print the same sequence of drum names may disagree about the spaces between them. Compare event spans and attacks.

| Branch or neighbour | What changes for a performer | Decision for this composer |
| --- | --- | --- |
| TidalCycles → Vortex and Strudel | A pattern can be queried for the current time even after the program changes. Strudel brings visual feedback and editing into the browser. [Uzulangs §§7.1–2](https://nime.org/proceedings/2026/nime2026_9.pdf) | Compile a pattern separately from playback. Changing to `<bd sd>` on bar two gives a snare immediately. There is no need to replay bar one. |
| Tranquility and Modal in Lua, Kidal in Kotlin, Cycles in Rust | The same broad musical ideas appear in several host languages and embedded settings. [Tidal family list](https://tidalcycles.org/docs/resource/Friends_and_relations/), [Uzulangs tables 1–2](https://nime.org/proceedings/2026/nime2026_9.pdf) | Keep the query usable without a DOM or audio engine. A host clock, a preview and a MIDI file share the same score positions. |
| Jaffle, Weft, idlecycles, Zwirn | The paper distinguishes a YAML interface, typed syntax, teaching implementations and Zwirn’s experiments with a unified grammar. [Uzulangs §§6–7](https://nime.org/proceedings/2026/nime2026_9.pdf) | Separate safe pattern text from a small menu of named operations. Pads write editable rules. Players can see exactly how a preset works. Arbitrary user functions and recursive programs stay outside the parser. |
| FoxDot → [Renardo](https://pypi.org/project/renardo/1.0.0a20/) | Its [pattern reference](https://renardo.org/learn/renardo/07-patterns/) includes periodic values with PStep, durations with a fixed total via PSum, and distributed pulses via PEuclid. | A periodic change can count notes or bars. Our selector counts score bars, even when a rest removes every attack. Weighted slots and Euclidean hits offer two distinct ways to divide that fixed span. |
| Collaborative live coding and score sharing | [Tenorio-Fornés, Scrawlink, ICLC 2025](https://iclc.toplap.org/2025/catalogue/paper/scrawlink-live-sharing-of-live-coding-scores-using-qr-codes.html) explores making a working score available to the audience through QR codes. | The demo URL stores the accepted rules alongside the seed and musical settings. A recipient can change one part. A failed draft never enters the link. This is a snapshot, with no shared clock, QR generator or remote editing. |

## How the symbols change the notes

[Strudel’s mini-notation](https://strudel.cc/learn/mini-notation/) informs the shorthand. The following is the complete local vocabulary for **One bar**. Paste only the pattern, without surrounding quotes. Separate cells with spaces.

| Try | Result |
| --- | --- |
| `bd ~ sd ~` | Kick at zero and snare halfway through. Each rest occupies one equal slot. A lone `~` silences the part on ordinary bars. |
| `bd [sd hh] ~ cp` | Split only the second quarter. The hat enters at 3/8 of the bar. The clap stays at 3/4. |
| `bd*2 sd` vs `bd!2 sd` | Compression fits two kicks into the first half. Replication creates three equal parent cells. The snare moves from 1/2 to 2/3. |
| `0@3 4@3 2@2` | Give the three notes 3, 3 and 2 shares of the bar. Their onsets match `0(3,8)`, but their gates are longer because the Euclidean version leaves empty slots. |
| `0(3,8,1)` | Rotate right one slot. The three attacks now fall at 1/8, 4/8 and 7/8. |
| `<0 [2 4] ~>` | One note, then two, then a silent bar. The ninth bar chooses silence because the three-bar alternation crosses the phrase boundary. |
| `bd*4, ~ sd ~ sd, hh*8?` | Three simultaneous drum lines. Each hat has a seeded half chance of surviving. Duplicate hits of the same drum at the same instant collapse into one. The renderer also merges near-coincident hits less than 0.012 structural beats apart and shortens gates before rapid retriggers. |
| `x ~ x` in **Gate existing notes** | Pass generated attacks in the first and last thirds. Keep their existing durations, even across a closed interval. |

Drums accept `bd` kick, `sd` snare, `rim` side stick, `cp` clap, `hh` closed hat, `oh` open hat, `lt` low tom, `ht` high tom, `ride` and `crash`. Only drums allow comma stacks. For melody, 0–6 count upward from the tonic. The first note and strong beats seek nearby chord tones, and the lead stays within an octave of its previous note. Bass 0 uses the arranged bass, including an inversion. Bass 1–6 are scale steps above the chord root, folded into bass range. Numbers describe musical intentions, so changing the key changes the resulting MIDI pitches.

### Variation without losing the beat

[Strudel’s time transformations](https://strudel.cc/learn/time-modifiers/), [conditional transforms](https://strudel.cc/learn/conditional-modifiers/) and [random transformations](https://strudel.cc/learn/random-modifiers/) motivate the following comparisons. Set **When** to every bar for an immediate demonstration. Every fourth bar means bars 4, 8, 12 and so on, subject to the arrangement.

| Variation on `bd ~ sd ~` | Onsets in quarter notes in 4/4 | Listening cue |
| --- | --- | --- |
| None | 0, 2 | Reference beat |
| Reverse | 1, 3 | The rests move too. This can create a one-bar answer. |
| Double | 0, 1, 2, 3 | Kick, snare, kick, snare. The whole cell plays twice within the bar. |
| Ratchet | 0, 0.5, 2, 2.5 | Kick, kick, snare, snare. The rests keep their positions. |
| Moving ratchet | 0, 0.5, 2 on its first pass | A different quarter receives the extra attacks each time. A silent quarter stays silent. Try `bd*4` to hear the extra kick migrate. |
| Thin out | 0 and possibly 2 | Preserve any surviving downbeat and independently admit about half the other hits. A missing downbeat stays missing. |

Double replays the same realised draw, including any random omissions. Ratchets split sounding cells and therefore apply only to replacement lines. The moving version chooses the quarter containing the attack. These are deliberately narrow adaptations of the upstream operations.

## Time, editing and musical ownership

[Strudel’s alignment examples](https://strudel.cc/technical-manual/alignment/) distinguish a whole event from the fragment returned by a query. With two held notes starting at 0 and 1/2 against three gates `x ~ x`, the first sounds across the 1/3 edge. The second is blocked at 1/2. Opening at 2/3 creates no attack. A system that retriggers at every intersection would sound a fresh note there. The distinction is audible on a piano and critical for MIDI note ownership.

```js
import { compileCycle, compose } from 'audiobus-input-composer';

const drums = { source: 'bd*4, ~ cp ~ cp, hh*8?', transform: 'chunk', every: 2 };
const query = compileCycle('percussion', drums);
const fragment = query(1, 'orbit', 0.1, 0.2);
const startsHere = fragment.filter(event => event.attack);
const score = compose({
  seed: 'orbit', genre: 'pop', meter: '7/8',
  cycles: { percussion: drums, bass: { source: '0(3,8)' },
            melody: { source: 'x ~ x', mode: 'mask' } }
});
```

- **Time.** One cycle fills the performed bar. A halfway attack in 7/8 lands 1.75 quarter notes after the bar line. A change uses the score bar index. Section jumps and repeats follow the destination’s phase. The preview shows eight pattern bars before the arrangement intervenes.
- **Replacement.** The session schedules the latest valid settings at the next bar it can still edit. Multiple taps before that boundary combine into one target. A change inside the scheduling horizon waits. The [Tidal transitions catalogue](https://userbase.tidalcycles.org/List_of_Transitions.html) also describes overlap and probabilistic transfers. Here the existing transport reconciles future attacks and releases, with a single selected rule per part.
- **Priority.** Muted and absent section parts remain silent. An explicit pattern can supply drums where the genre normally has none. A live melody can fill a genre’s habitual rest. Pinned statements, MIDI listening and captured answers retain their turns. Automatic interior bridges yield when they would rewrite a programmed part. Other parts can still play transitions and answer gaps in a live melody. Requested fills, cadential bridges and final resolutions can override the preview. In particular, a variation scheduled only on every eighth bar may yield repeatedly to cadences.
- **Safety and reversibility.** Each part accepts 192 characters, five nested groups and up to 64 slots including rests and worst-case expansion. The shortest slot is 1/64 of a bar. Multipliers and Euclidean grids go up to 32, weights and copies to 16. A cell may have a repeat or Euclidean suffix, then chance, weight and replication in that order. All alternatives are checked before acceptance. Undo remembers 16 local changes. Clear part returns control to the generator. The language has no JavaScript evaluator.
- **Precision.** Queries return whole `start/end`, clipped `partStart/partEnd`, a stable per-cycle event ID and an attack flag. Windows are half-open. The implementation normalises floating point edges to twelve decimal places. It does not implement Uzu’s full rational-time model, arbitrary joins, independent clocks or source compatibility with Tidal or Strudel.

## What would count as musical improvement?

[Dal Rí and Manenti, ICLC 2025](https://iclc.toplap.org/2025/catalogue/paper/structural-analysis-of-live-coding-performances-through-novelty.html) compare novelty-based segmentation with performers’ accounts. The two ICLC entries here were reviewed through their published abstracts. The following is a proposed symbolic listening study, separate from their audio analysis.

1. Render two 16-bar takes with identical chords, seed, instruments and tempo. Keep `bd*4` and `0(3,8)` fixed. Give the second take a moving bass ratchet every two bars. Save both MIDI files and the actual event traces.
2. Mark which attacks were added, where the cadence overrode a change and which edits affected no sounding note. Compare the number of changed onset positions per bar with the number of edits. A new program can produce a musically identical bar.
3. Randomise playback order. Ask listeners to tap the pulse, mark changes and hum the returning theme. Ask the player separately whether the change arrived where intended. A listener missing a subtle variation and a performer missing a cue are different problems.
4. Repeat in 7/8 and with the melody gated. Test whether keeping the drum pulse and the first melodic anchor helps listeners anticipate a return. No listening result is claimed here.

Current automated evidence lives in [cycle fixtures](../tests/cycles.test.mjs) and [desktop and touch interactions](../tests/browser/cycles.spec.ts). A promising next experiment is a **handover** between two patterns. Preserve shared downbeats, transfer unmatched onsets gradually and measure the largest gap and peak simultaneous notes. Test this against a single bar-line switch before adding another live control.
