# What should a listener be able to predict?

Try singing the first bar of the chorus when it comes back. Then tap the beat through a change of generator. If either is difficult, the composer may have changed too many things at once. Those two tasks motivated the design of version 0.6.

## A first performance

1. Choose **Neo-soul**, **Full song** and **Full band**. Move **Explore** left, leave Energy near halfway and tap **Verse 1** in the section map. Listen for a short answer in the gap at the end of the second bar.
2. Tap **Chorus**. Clap its first bar. Listen for that rhythm again four bars later. Enable **Repeat section** if you want time to experiment.
3. Select **Time palindrome**, slide Explore right and press **Vary**. The reply can change while the refrain keeps its opening rhythm. Tap **Theme** to clear the variation. The generator and Explore setting remain yours.
4. Turn off Repeat, cue **Breakdown**, wait for it to land and cue **Drop**. In song mode Drop goes to the first return section. Tap **Final chorus** instead if you want to head for the outro.

**Live loop** uses each profile's own sections. **Full song** uses a shared arrangement. The original listening examples use 4/4. Version 0.7 also supports 3/4, 6/8 and 7/8 through the Meter control. A song's intro deliberately rests the lead, so switch to a verse to audition melody generators. The MIDI receiver determines the instrumental sound.

## What the evidence changes

| Evidence | Choice in this composer | Listen for and question |
| --- | --- | --- |
| [Cheung et al. (2019), uncertainty and surprise in pop harmony](https://pubmed.ncbi.nlm.nih.gov/31708393/) found pleasure depended on the combination of contextual uncertainty and the surprise of the next chord. | Explore reduces the probability of moving an attack on a shifted or tagged harmony to a quarter of its usual value. Phrase openings also get more stability. | Can a borrowed chord be heard clearly without another change competing for attention? A chord tag is a crude proxy. The paper measured harmonic expectations and did not test this melodic rule. |
| [Witek et al. (2014), syncopation, movement and pleasure](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0094446) found the strongest ratings at intermediate syncopation in their groove examples. [Sioros et al. (2014)](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2014.01036/full) tested syncopation in synthesised melodies. | Preserve the first attack. Move selected later attacks by an eighth, or alter a weak note when the destination is occupied. Leave the drum pattern under genre and Energy control. | Try the same melody against Disco and Dub. A displaced lead has different consequences over a continuous kick and a sparse one-drop. There is no calibrated universal optimum on this slider. |
| [Madison and Schiölde (2017), repeated listening](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2017.00147/full) observed growing liking across repeated exposures to music of differing complexity. | Let each seed select one of five four-attack calls. Recall its rhythm on bars 1 and 5 of return sections, including the outro, even when the generator changes. | Ask whether a listener recognises the return after a bridge. The study concerns repeated listening to pieces. The four-bar spacing is a design hypothesis. |
| [Jacoby et al. (2024), rhythm priors in 15 countries](https://mcdermottlab.mit.edu/papers/Jacoby_etal_2024_global_rhythm.pdf) found common simple ratios alongside differences between groups. | Give each profile its own placement of accents, rests, swing and bass entries. Keep manual overrides for groove, mode and tempo. | A familiar meter depends on listening experience. Ask musicians who play each style about what is missing, including what the fixed four-beat timeline gets wrong. |

## How a call becomes a conversation

The four attacks in one possible call fall on **1, 2, the and of 2, the and of 3**. Its pitches come from the motif, with the first note guided by the harmony. Each seed fixes a call independently of generator and variation. This makes it possible to keep a rhythmic identity while changing the pitch process.

* **Explore at 0** replaces the ordinary proposed rhythm with the call and reads motif degrees in attack order. Between 0 and 0.5, the chance of replacing each later slot is `1 − 2 × exploration`.
* **At 0.5** the generator supplies its normal material. The song still has its refrain, answer spaces and energy arc. A default loop keeps the original phrasing.
* **Above 0.5** each eligible beat can be displaced or decorated with probability `2 × exploration − 1` before the harmonic and opening safeguards. A seeded draw keeps the result reproducible. Changing a slider slightly may leave the current bar unchanged.
* **In a song**, outside development sections, the melody leaves beat four free in bars 2 and 6. When enabled and allowed by the section, Answer takes the direction of the last two lead notes and echoes it with two chord tones. If there is too little lead material, the ordinary gap-filling rule remains available. Automatic interior transitions leave calls and breaths alone. A deliberate live fill can take priority.
* **Over eight bars**, a development section moves from 0.16 below its section energy to 0.16 above. The outro subtracts another 0.035 per bar. Energy stays within 0–1. A crescendo or breakdown cue can override the arc.

The [phrase shaper](../src/phrasing.ts) runs before [pitch realisation and proposal selection](../src/composer.ts). Strong beats still seek chord tones. The [answer part](../src/layers.ts) inspects the resulting lead events. A cadence, a genre rest or a muted instrument can override a generator's proposal. A rhythm shown in an algorithm example is therefore a suggestion to the ensemble.

## Six experimental generators

The most useful lesson from live coding is that a small transformation can remain audible while the rest of the pattern continues. [Strudel's time modifiers](https://strudel.cc/learn/time-modifiers/) demonstrate cyclic rotation, reversal and alternating direction. Here a player can switch process at a bar line or combine two under **Theme & harmony**. The [engine implementations](../src/engines.ts) produce eight candidate degrees and gates per bar.

| Generator | Source and adaptation | Try this |
| --- | --- | --- |
| **Step phasing** · `phase` | [Steve Reich on Piano Phase](https://stevereich.com/composition/piano-phase/) describes gradual displacement between players. Here the melody rotates in discrete eighths by 0, 1, 2 and 3 slots, then realigns. The accompaniment keeps time. | Use Trance at medium Energy. Count four bars against the kick and listen for the reset. |
| **Time palindrome** · `mirror` | Based on the reversal operations in [Strudel](https://strudel.cc/learn/time-modifiers/). Two bars propose A and B. The next two read B and A backwards, including rests. A mandatory first attack, new harmony or a different density can break the symmetry. | Use a sparse Post-rock loop. Hum the contours of bars 2 and 3. |
| **Additive phrases** · `additive` | [Hutchinson's discussion of additive minimalism](https://musictheory.pugetsound.edu/mt21c/AdditiveMinimalism.html) describes growth and subtraction in repeated cells. The active span here grows from two to eight eighths, then contracts to four. Energy limits how many attacks fit inside. | Use Minimalist or Disco. The leading edge stays fixed while the rest at the end shrinks. |
| **Rhythmic sieve** · `sieve` | [Xenakis's sieve theory](https://www.iannis-xenakis.org/en/sieve-theory/) suggests combining periodic sets. At medium proposal energy keep slots divisible by 3 or congruent to 2 modulo 5. The first bar gives slots 0, 2, 3, 6, 7. Above 0.65 add residue 1 modulo 4. At or below 0.3 remove the 5-cycle hits, including intersections, then restore the downbeat. | Use IDM. Pair with Markov pitches via the pitch/rhythm split to isolate the effect of the gates. |
| **Thue–Morse inversion** · `thue-morse` | [OEIS A010060](https://oeis.org/A010060) starts 0, 1, 1, 0, 1, 0, 0, 1. Odd binary digit parity reflects a degree about the motif's first degree. Even parity keeps it. | Enter an asymmetric theme from MIDI. Keep a steady groove and listen for changing contour. A repeated single pitch gives little contrast. |
| **Logistic map** · `logistic` | [Capozucca, Fermani and Giorgini, Listening to the Logistic Map](https://archive.bridgesmathart.org/2017/bridges2017-443.html) explores musical uses of this recurrence. Seed each bar and iterate `x ← r × x × (1 − x)` with `r = 3.55 + 0.4 × proposal energy`. Round `4x − 2` to offset each degree by up to two steps before wrapping. | Use Neo-soul at low Explore, then move right. Keep the hook audible while the lead changes colour. The degree bound does not imply a two-semitone limit. |

## What distinguishes the eight new styles

These are authored starting points for symbolic performance. Tempo ranges in the [profiles](../src/styles-of-play.ts) guide the menu's suggested BPM. Each has low, medium and high activity patterns. Genre labels cover much broader traditions than these sketches.

| Menu entry | BPM | Listen for | Live move |
| --- | --- | --- | --- |
| Disco | 112–124 | Octave bass, offbeat open hats, short seventh shells | Thin the band to bass and percussion, then restore harmony. |
| Neo-soul | 68–88 | Snare and keyboard behind the beat, extended jazz harmony | Let the answering voice occupy the lead's rests. |
| Reggaeton | 88–104 | Dembow-inspired rim or snare against a steady kick | Bring the lead down to a familiar call over the accents. |
| Amapiano | 108–116 | Moving shaker subdivisions and spaced, syncopated bass | Assign the bass channel to a log-drum instrument on the receiver. |
| Dub | 68–82 | Kick and rim on beat three, gaps between offbeat chords | Let the loop reach Space. Add delay at the receiver if desired. |
| Trance | 132–144 | Repeated bass between kicks and tight arpeggios | Build with phasing, then return to Motif on the drop. |
| Post-rock | 74–102 | Sustained roots grow into eighth-note bass and fifths | Ride Energy from Still to Crest and release into Afterglow. |
| IDM / glitch | 104–144 | Irregular accents and rolls, short gates and changing chord relations | Alternate a sieve with a palindrome against an unchanged kit. |

## A reproducible check

Run `pnpm build:lib` followed by `node scripts/compare-exploration.mjs`. The [comparison](../scripts/compare-exploration.mjs) holds one seed fixed for each pairing of 28 genres with six new generators, uses all seven roles and a 48-bar song, and renders each pairing at three Explore positions. The default emotion is Joy and Energy is 0.5. All 168 matched trios had identical chord symbols within the trio.

| Explore | Songs | Mean repeated shape share | Mean chord-tone share on beats 1 and 3 | Mean lead attacks per bar |
| --- | ---: | ---: | ---: | ---: |
| Familiar · 0 | 168 | 0.644 | 1.000 | 3.008 |
| Balanced · 0.5 | 168 | 0.266 | 1.000 | 3.012 |
| Adventurous · 1 | 168 | 0.208 | 1.000 | 3.036 |

[Score metrics](../src/metrics.ts) count matching interval and onset patterns among bars with at least two melody notes. Density includes silent bars. The table averages each score's rounded measures. The biggest reduction in repetition occurs in the left half of the slider. The right half could benefit from a stronger contrast if players cannot hear the difference. These are score measurements. They tell us nothing directly about enjoyment, genre authenticity or whether a hook stays in memory.

## Follow-up listening tests

Version 0.7 implements [pinning, two-bar MIDI trades and alternate meters](implementation.md#meter-melodic-memory-and-midi-trading). These tests still need players and listeners.

1. **Pin a bar by ear.** Have a performer hold an existing bar tile to save its rhythm and scale degrees. Cue Theme to quote it over a new chord. Compare recall after a bridge against the five authored calls.
2. **Trade two bars with the player.** Play a two-bar line, then listen for the timing and contrary motion in the answer. Try resuming early. Measure how often the composer interrupts the player.
3. **Let the player teach the groove.** Record a tapped cycle and retain its accents and uneven subdivisions across a genre change. Compare that future feature against the current fixed groupings in 3/4, 6/8 and 7/8.
4. **Test the controls without looking down.** Give players a phone and ask them to vary a verse, recall the chorus and land a fill. Count missed bar lines and unintended taps. The main controls aim for the [W3C 44 CSS pixel target](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html). Small petals have equivalent menu and slider controls. Real fingers, glare and device latency need a separate trial.

For a listening session, randomise the order of three matched excerpts and keep the playback instrument and level constant. Ask listeners to tap the beat, sing back the hook, mark the return and rate surprise, enjoyment and familiarity separately. Repeat across styles they know well and styles they rarely hear. Use their answers to choose the next change.
