# When ElevenLabs is recharged

Three cast auditions are ready for review. After approval, record the remaining lines in batches.
The game uses subtitles and a soft murmur when a recorded line is unavailable.

The current queue includes 1,043 unique cast takes still to record, at about 35,126 credits.
Another 63 city-preview lines (5,177 characters) and 28 Sideband radio lines (3,829 characters)
need casting. Budget roughly 44,132 credits for one v4 pass, or 55,000–62,000 credits with
25–40% set aside for new takes. The tool counts spoken prompts and performance directions.
Recasting the crowd or using voice-library multipliers can change the cost.

The free dry run and CSV export give the current counts and the exact lines. The CSV includes the
recording status, voice slot, clip ID, acting directions and subtitle for each line.

```bash
node tools/make-sounds.mjs --dry
node tools/make-sounds.mjs --voice-list > tradecity-voice-queue.csv
```

## 1. Choose new voices for the street crowd

The crowd currently borrows the voices of minor characters. Pick four new voices from the
ElevenLabs Voice Library: Ghanaian or West African, casual, and clearly different from each other.

| Slot in `src/voice-lines.js` | Who | Borrowed for now |
|---|---|---|
| `crowdF1` | Woman, main street voice (also says customer orders) | Stella (`hawker`) |
| `crowdF2` | Woman, second person in chats | Tobi (`naa`) |
| `crowdM1` | Man, main street voice (also says customer orders) | Kofi (`kofi`) |
| `crowdM2` | Man, second person in chats | Leonard (`mate`) |
| `staffF` / `staffM` | Shop clerks (optional: new or keep) | Olabisi / Dela (`shopF` / `shopM`) |

Paste the new voice IDs into `VOICES` **before recording**. A clip's name comes from its voice
and words, so changing a voice after recording means paying for those lines again.

## 2. Record the 18 character lines that were never made (~1,000 credits)

Only 6 of the 24 named-character lines exist (abena-hello, yaw-hello, akosua-hello, ama-hello,
mate-call-1, hawker-call-1). Still missing:
- abena-advance, abena-lunch, yaw-call
- the queue orders: adwoa-order, kwame-order, esi-order
- the errand thanks: kofi-thanks, naa-thanks, guard-thanks, maame-thanks
- mate-call-2, hawker-call-2
- the shop counter greetings: shopF-1, shopF-2, shopF-food, shopM-1, shopM-2, shopM-food

```bash
node tools/make-sounds.mjs --only=abena-advance,abena-lunch,yaw-call,adwoa-order,kwame-order,esi-order,kofi-thanks,naa-thanks,guard-thanks,maame-thanks,mate-call-2,hawker-call-2,shopF-1,shopF-2,shopF-food,shopM-1,shopM-2,shopM-food
```

## 3. Record the talk in every district in batches

Most useful first:

| Batch | Lines | Credits |
|---|---|---|
| Shop clerks and stall cooks, including counter help and replies | 92 | ~2,916 |
| Main crowd voices, including location and time-based dialogue | 592 | ~20,128 |
| Second chat voices: replies and partings | 70 | ~1,816 |

```bash
node tools/make-sounds.mjs --only=talk-staff*
```
```bash
node tools/make-sounds.mjs --only=talk-crowdF1*,talk-crowdM1*
```
```bash
node tools/make-sounds.mjs --only=talk-crowdF2*,talk-crowdM2*
```

## 3b. Interactive conversations

The recording queue now includes 235 additional clip entries. Main crowd voices account for 162,
staff voices for 18, and the three Market Lane and mall performers below for 55. Fixed replies in
`src/npc-dialogue.js` feed both the game and the export. Live prices, directions that depend on where
the player stands, current store names and personalized introductions stay as text with murmurs.

| Slot | Character | Missing lines | Performance direction |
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

## 4. Listen and fix

- Open `tools/out/sound-review.html` and play through the new clips.
- To redo a bad take, change its words or its `[direction]` and run the batch again. Only that
  line is paid for again.

## 5. Check the recordings in the game

Things to check:
- loudness of voices against the street sound
- that the bubbles last as long as the recordings
- that clips load smoothly on a phone near Junction Road
- that only the clips you meant to keep are committed


## City previews

All 63 scripted preview lines are in the same ElevenLabs recording queue. The four roles per
city cover the buyer, seller and the two nearby-voice participants. The voice slots are empty
until the cast is chosen. Current previews use device speech when a recording is missing.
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
