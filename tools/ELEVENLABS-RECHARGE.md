# TradeCity voice recording queue

On 2 December 2026, the assigned Accra cast batch generated 1,043 unique v4 takes. ElevenLabs
reported 15,465 credits for the batch. The six previously recorded character lines remain in the
game. Dialogue without a recording uses subtitles and a soft murmur in the street.

The second batch recorded 63 city-preview lines and 28 Sideband radio lines. ElevenLabs
reported 3,966 credits for those 91 takes. The city previews use measured clip durations for
their captions and speaker cues.

The free dry run and CSV export give the current counts and the exact lines. The CSV includes the
recording status, voice slot, clip ID, acting directions and subtitle for each line.

```bash
node tools/make-sounds.mjs --dry
node tools/make-sounds.mjs --voice-list > tradecity-voice-queue.csv
```

## Accra cast

The recorded crowd shares voices with some named characters.

| Slot in `src/voice-lines.js` | Who | Recorded with |
|---|---|---|
| `crowdF1` | Woman, main street voice (also says customer orders) | Stella (`hawker`) |
| `crowdF2` | Woman, second person in chats | Tobi (`naa`) |
| `crowdM1` | Man, main street voice (also says customer orders) | Kofi (`kofi`) |
| `crowdM2` | Man, second person in chats | Leonard (`mate`) |
| `staffF` / `staffM` | Shop clerks (optional: new or keep) | Olabisi / Dela (`shopF` / `shopM`) |

Changing a voice ID or its spoken prompt creates a different recording and requires a new take.

## Interactive conversations

The 235 interactive clip entries include 162 for crowd voices, 18 for shop staff, and 55 for the
three Market Lane and mall performers below. Fixed replies in
`src/npc-dialogue.js` feed both the game and the export. Live prices, directions that depend on where
the player stands, current store names and personalized introductions stay as text with murmurs.

| Slot | Character | Recorded lines | Performance direction |
|---|---|---:|---|
| `traderF` | Afia, produce seller | 19 | Conversational Accra English. Friendly and direct, as if speaking to one person across the mat. |
| `traderM` | Efe, cloth seller | 19 | Conversational Ghanaian English. Unhurried and attentive, with room for the customer to look at the cloth. |
| `fiifi` | Fiifi, musician | 17 | Easy, relaxed delivery between songs. Keep the greeting, request and thanks at speaking volume. |

Audition one take from each slot before rendering the batch. Keep Ghanaian English natural and let
local expressions sit lightly in the line. Ask a Ghanaian listener to check place names and words
such as *Medaase*, *waakye*, *shito* and *kelewele* where they appear. Use the same voice for an NPC’s
returning dialogues so the player can recognize them.

```bash
node tools/make-sounds.mjs --voice-list '--only=talk-traderF*,talk-traderM*,talk-fiifi*'
node tools/make-sounds.mjs '--only=talk-traderF*,talk-traderM*,talk-fiifi*'
```

## Listen and fix

- Open `tools/out/sound-review.html` and play through the new clips.
- To redo a bad take, change its words or its `[direction]` and run the batch again. Only that
  line is paid for again.

## Check the recordings in the game

Things to check:
- loudness of voices against the street sound
- that the bubbles last as long as the recordings
- that clips load smoothly on a phone near Junction Road
- that only the clips you meant to keep are committed


## City previews

All 63 scripted preview lines are in the same ElevenLabs recording queue. The four roles per
city cover the buyer, seller and the two nearby-voice participants. Previews use the
recorded cast, with device speech available as a fallback.
The Accra room-demo clip uses the recorded takes captured during the multiplayer rehearsal.

- Lagos uses natural Nigerian English suited to the Marina market.
- London uses conversational London English suited to a riverside coffee cart.
- New York uses conversational Brooklyn English suited to a neighborhood deli.

Export the current preview batch with `node tools/make-sounds.mjs --voice-list '--only=preview-*'`.
Choose and audition each role, add its ElevenLabs voice ID to `src/voice-lines.js`, then record
the batch through the existing sound tool. The preview uses the same clip IDs for captions
and recordings so the lines stay matched after casting.

## Sideband radio

Six slots cover Adjoa and Fiifi on Kasa Rhythm, Kojo and Esi on Junction FM, and Naa and
Kweku on Lantern Radio. They have 28 station IDs, music links, talk-show lines and
fictional sports lines in `src/radio-programming.js`. Their roles are listed in
`src/voice-lines.js`. Sideband uses on-device speech when recorded takes are unavailable.

Export the radio script with `node tools/make-sounds.mjs --voice-list '--only=radio-*'`.

## Game commentary and Games Terrace reactions

Kobby is the default commentator. He watches like a friend at the next table,
speaks with dry disbelief and saves the punch line for the landing. His English
script mixes Ghanaian and Nigerian expressions. Keep one performer and one
accent. Maya is a calm caller who names the play and lets the next turn breathe.
The old Ghana and Nigeria settings both select Kobby. The host belongs to each
listener and has no effect on the match rules.

The app uses the selected interface language for both voices and Ludo captions.
A matching recording takes priority over a local device voice. Device voices
are temporary stand-ins. No text goes to a remote voice service during play.

### Audition before recording

| Host | Test clip | Listen for |
|---|---|---|
| Kobby | `call-banter-ludo-capture-1` | “Oya, comot from there!” in an easy, playful delivery |
| Kobby | `call-banter-ludo-capture-2` | “Chale, go house!” with the same voice and pace |
| Maya | `call-ludo-capture-1` | A clean call right on the hit |
| Kobby | `call-fr-banter-ludo-capture-1` | Natural comic timing on the arrival of the taxi |
| Maya | `call-fr-ludo-capture-1` | A clear French call |
| Guard | `call-escort-3` | Polite, calm and unimpressed |

Get native speaker feedback on word choice, accent and duration before batching.
Check each line with dice sounds and chat on a phone. Leave the next turn clear.
Nine guard and crowd lines are for future scenes.

These examples make no API requests.

```sh
node tools/game-audio-queue.mjs
node tools/game-audio-queue.mjs --language=fr
node tools/make-sounds.mjs --voice-list '--only=call-*'
node tools/make-sounds.mjs --dry '--only=call-banter-ludo-capture-1,call-banter-ludo-capture-2,call-ludo-capture-1'
node tools/make-sounds.mjs --dry '--only=call-fr-banter-ludo-capture-1,call-fr-ludo-capture-1'
```

English keeps the original call keys. Spanish, French, Portuguese, German,
Hindi and Mandarin require a matching explicit call prefix such as
`--only=call-zh-*` to generate. An unfiltered generation run skips these six
languages. CSV and inventory reports include every language. The v4 request
uses language_code, and the clip hash includes the language.

### Variety and review

Each host has at least four distinct Ludo reads and three reads per other cue
in each language. Preserve the first two recording IDs per host and event.
The cast rotates lines independently of rules, table, device and player name.
Keep the writing focused on the move, free of religious, supernatural, holiday
or superstition references. Check localized idioms before approval.

The queue now includes NPC dialogue, crowd reactions and location details.
The crowd batches include murmurs, cheers, laughter, groans, gasps and applause.
Scene details are short isolated sounds over the continuous neighbourhood beds.
Review them at normal mix levels alongside a call and live voice.

Preview costs without generating audio with the following command.

```sh
node tools/make-sounds.mjs --dry '--only=game-crowd-*,scene-*'
```

### Ludo and chess victory review

The first section of `node tools/game-audio-queue.mjs` groups pending win calls
and one-shot effects. The English review batch includes both Kobby and Maya,
the existing Ludo takes and the new chess calls. Check the dry run first.

```sh
node tools/make-sounds.mjs --dry '--only=call-ludo-win-*,call-banter-ludo-win-*,call-chess-mate-*,call-banter-chess-mate-*,victory-*'
```

Audition one language at a time. For example, the French batch uses
`--only=call-fr-ludo-win-*,call-fr-banter-ludo-win-*,call-fr-chess-mate-*,call-fr-banter-chess-mate-*`.
The other language codes are es, pt, de, hi and zh. Generate effects once across languages.

The selected Ludo sequence combines A and C. Prioritize the stack and crowd takes plus the existing win calls. Skip the stack when a timed winner has no pieces home. Keep the slide and chess tip in reserve for the other prototypes.

| Prototype | Recording | Synchronization |
|---|---|---|
| A · Stack | victory-ludo-stack | Land the first click at 0.72 s when the fourth piece touches the stack. |
| B · Last move | victory-ludo-slide | Start with motion. Align the stop with the last piece at 0.65 s. |
| C · Banter | victory-ludo-crowd | Wait for the winner's pose at 2.43 s. Keep the crowd below the host. |
| D · Checkmate | victory-chess-tip | Align the first wood knock at 0.91 s. Leave room for the wobble. |

Use one call per win. The Ludo board already announces the last move.
For chess, reserve the mate lines for a checkmate result. A clock win or
resignation should never use them. The preview page uses temporary synthesized
cues to compare timing before a treatment is selected.
