# When ElevenLabs is recharged

Everything here waits on ElevenLabs credits. The game already works without these recordings:
people whose lines aren't recorded show a speech bubble with a muffled murmur underneath.

**Total still to record: about 16,000 credits** (592 clips). The free dry run gives the current figure:

```bash
node tools/make-sounds.mjs --dry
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

## 3. Record the talk in every district in batches (~15,000 credits)

Most useful first:

| Batch | Lines | Credits |
|---|---|---|
| Shop clerks and stall cooks: greetings, "Next, please", thanks | 74 | ~2,100 |
| Main crowd voices: chats, calls, hellos, bumps, queue, remarks, orders in every shop, Market Lane traders' calls | 430 | ~11,100 |
| Second chat voices: replies and partings | 70 | ~1,800 |

```bash
node tools/make-sounds.mjs --only=talk-staff*
```
```bash
node tools/make-sounds.mjs --only=talk-crowdF1*,talk-crowdM1*
```
```bash
node tools/make-sounds.mjs --only=talk-crowdF2*,talk-crowdM2*
```

## 3b. Before recording: add the conversation lines

The conversations from Phase 3 (`src/conversations.js`) are not on the recording list yet. Ask
Claude to add their fixed lines first: greetings, moods, recommendations, goodbyes and the clerks'
small talk and the Market Lane traders' haggling openers. Directions and quoted prices are put
together on the fly (which shop, how far, how many cedis) and keep the murmur.

## 4. Listen and fix

- Open `tools/out/sound-review.html` and play through the new clips.
- To redo a bad take, change its words or its `[direction]` and run the batch again. Only that
  line is paid for again.

## 5. Then ask Claude to check it in the game

Things to check:
- loudness of voices against the street sound
- that the bubbles last as long as the recordings
- that clips load smoothly on a phone near Junction Road
- that only the clips you meant to keep are committed
