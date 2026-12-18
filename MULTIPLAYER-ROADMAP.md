# Playing with friends in TradeCity

Updated 17 December 2026. The game picker lists 21 playable games. A shared city room lets you meet up. Join the same activity to play a match.

## Hosting and joining

At a field, pier or arcade station, select **Play with friends → Copy match invite**. The link opens the city room and the selected station, then attempts to join its lobby. Start with two or more players. The first seated player hosts. **Watch match** offers a spectator view during play. **Practice** stays local.

| Games | Seats | Shared play |
| --- | --- | --- |
| Air Hockey, Table Tennis, Foosball | 2 | Opposite ends of one table, first to five, three-minute limit |
| Darts, Free Throw, Archery | 2–4 | Alternating attempts, 30 seconds per turn, shared replay and scores |
| Pulse | 2–4 | Five timed beats on a shared clock |
| Speedboat Racing | 2–6 | Non-contact race through 11 gates, shared start, 150-second limit |
| Go-Kart Racing, Bowling, Lakeside Golf, 8-Ball Pool | Venue rules | Meet at the circuit, lane, course or table |
| Oware, Chess, Ludo, Checkers, Dominoes, Dots and Boxes | Table rules | Join a table together |
| Hedge Maze, Pilolo, City Hunter | Event rules | Meet at the entrance or event lobby |

## Match rules and remaining validation

The eight arcade and outdoor modes share one open session per game per room. People already in the room can join an open lobby. The invite is a shortcut and does not reserve seats. It expires with the session. A disconnected player has 12 seconds to reclaim a playing seat with the same browser session. Results remain for 90 seconds and the host can restart with remaining players.

The room worker processes turns, deadlines, timing, fixed-step table and boat motion, scores and results. The browser sends control inputs, including the final aim position in target games. The new standings adapter uses server results for these eight modes. Practice, spectators and unfinished boat runs earn no score. Validate latency fairness before public rollout.

Regression coverage lives in `server/arena-matches.test.mjs`. Before a ranked rollout, test mixed real phones, physical controllers, packet loss and 60, 120 and 220 ms network delays. Check spectators, seat reclamation, rematches, competing groups and tied results.

## 14 December 2026 local validation

The room server probes latency when a connection opens. Pulse uses server-measured latency with a maximum one-way allowance of 110 ms. The optional FPS display includes round-trip time. Reconnecting spectators keep their role and players outside a tie for first place get a loss.

The loopback test in `server/arena-latency.test.mjs` ran two players and one spectator through 60, 120 and 220 ms simulated round trips. The test checks shared scores, a signed activity receipt, player seat recovery, spectator reconnection and the final standings. Separate deterministic tests cover all five beats at each delay, stale clock updates, duplicate input and tied results.

Real device testing with a DualSense, cellular handoffs, sustained packet loss, voice and asymmetric delays is still outstanding.


## Account standings in the new build

Apply commerce migration 038 before updating room workers. The ranking client uses the existing ROOMS_FEATURES_URL and BOUTIQUE_ROOM_KEY. Without that configuration, development rooms use the older local file boards. Old device IDs cannot establish account ownership, so account standings start fresh. Keep the original files for reference.

Week and month boundaries use UTC. Weeks begin on Monday. World, country and friends boards show ten leaders plus the viewer's position. The room view compares the weekly records of signed-in accounts present in that room. Players choose whether to represent a country on their profile. They can hide the flag at any time and change countries every 90 days. This affiliation is independent of audience analytics and network location.

Multiplayer standings require two distinct signed-in participants. A signed-in participant can also qualify in a supported solo, NPC, team or City Hunter role division. Local practice does not qualify. Three-lap karting and lawn Pilolo are the ranked variants. Cup, race, time and individual score challenges keep a personal best. Match points accumulate within their own mode and period.

In production, the room primary stages ranked results under `/ops/ranked-outbox` before delivery. Mount this directory on persistent writable storage. Use `RANKED_OUTBOX_PATH` to choose a different private path per primary. Only participant account IDs, scores, looks and match metadata are staged. Retryable failures back off from five seconds to five minutes. Restart recovery uses the original match ID and UTC finish time. Results expire after 24 hours. A full queue of 2,048 falls back to direct delivery for new matches. Disk errors leave new retries in memory only.

Watch Studio → System and the host health check for pending results, storage errors and dropped scores. Before release, confirm the private room-to-commerce route, country visibility after a profile change, a full two-account match, and the real-device checks above.
