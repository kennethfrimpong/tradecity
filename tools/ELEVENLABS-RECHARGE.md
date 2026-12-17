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

## Ludo commentary and Games Terrace reactions

Banter is the default voice setting. Ghana and Nigeria have their own Ludo lines.
The other games share the global Banter script. Normal keeps the original event IDs.
The preference belongs to each listener and is independent of the table rules.

The queue is generated from the script and sound inventory. These commands only
list pending work or estimate credit use. They do not contact ElevenLabs.

```bash
node tools/game-audio-queue.mjs
node tools/make-sounds.mjs --dry '--only=call-banter-ludo-*,call-gh-ludo-*,call-ng-ludo-*,call-ludo-*,call-escort-*'
node tools/make-sounds.mjs --voice-list '--only=call-gh-*,call-ng-*,call-banter-*,call-escort-*,call-ludo-*'
```

### First auditions

| Cast slot | Test clip | Listen for |
| --- | --- | --- |
| callsMate | call-gh-ludo-double-1 | Dry suspicion that lands on the second six |
| callsFiifi | call-gh-ludo-capture-1 | A quick, playful Ghanaian delivery |
| callsAuntie | call-gh-ludo-close-1 | Mock sympathy, with just a little delight |
| callsNaijaM | call-ng-ludo-capture-1 | Natural Nigerian Pidgin timing on “Oya, comot from there!” |
| callsNaijaF | call-ng-ludo-close-1 | A small pause before “suffering” |
| callsGuard | call-escort-3 | Calm, polite and utterly unimpressed |

Listen with Ghanaian and Nigerian speakers before a full run. The provisional
voice IDs in src/voice-lines.js can be recast independently of the street NPCs.
Aim for under two seconds for a board reaction. Check captions on a phone,
listen alongside the dice, and leave a gap for the next turn. The escort lines
are queued for future optional scenes and have no triggers yet.
