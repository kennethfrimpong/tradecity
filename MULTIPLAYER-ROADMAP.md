# Playing with friends in TradeCity

Updated 13 December 2026. The game picker lists 22 destinations. A shared city room lets you meet up. Join the same activity to play a match.

## Hosting and joining

At a field, pier or arcade station, select **Play with friends → Copy match invite**. The link opens the city room and the selected station, then attempts to join its lobby. Start with two or more players. The first seated player hosts. **Watch match** offers a spectator view during play. **Practice** stays local.

| Games | Seats | Shared play |
| --- | --- | --- |
| Air Hockey, Table Tennis, Foosball | 2 | Opposite ends of one table, first to five, three-minute limit |
| Darts, Free Throw, Archery | 2–4 | Alternating attempts, 30 seconds per turn, shared replay and scores |
| Pulse | 2–4 | Five timed beats on a shared clock |
| Speedboat Racing | 2–6 | Non-contact race through 11 gates, shared start, 150-second limit |
| Go-Kart Racing, Bowling, Lakeside Golf, 8-Ball Pool | Venue rules | Meet at the circuit, lane, course or table |
| Oware, Chess, Ludo, Checkers, Dominoes, Dots and Boxes, Kite & Calabash | Table rules | Join a table together |
| Hedge Maze, Pilolo, City Hunter | Event rules | Meet at the entrance or event lobby |

## Match rules and remaining validation

The eight arcade and outdoor modes share one open session per game per room. People already in the room can join an open lobby. The invite is a shortcut and does not reserve seats. It expires with the session. A disconnected player has 12 seconds to reclaim a playing seat with the same browser session. Results remain for 90 seconds and the host can restart with remaining players.

The room worker processes turns, deadlines, timing, fixed-step table and boat motion, scores and results. The browser sends control inputs, including the final aim position in target games. These eight modes are unranked. Keep public competition disabled until there is more evidence about device timing, input validation and latency fairness.

Regression coverage lives in `server/arena-matches.test.mjs`. Before a ranked rollout, test mixed real phones, physical controllers, packet loss and 60, 120 and 220 ms network delays. Check spectators, seat reclamation, rematches, competing groups and tied results.

## 14 December 2026 local validation

The room server probes latency when a connection opens. Pulse uses server-measured latency with a maximum one-way allowance of 110 ms. The optional FPS display includes round-trip time. Reconnecting spectators keep their role and players outside a tie for first place get a loss.

The loopback test in `server/arena-latency.test.mjs` ran two players and one spectator through 60, 120 and 220 ms simulated round trips. The test checks shared scores, a signed activity receipt, player seat recovery, spectator reconnection and the final standings. Separate deterministic tests cover all five beats at each delay, stale clock updates, duplicate input and tied results.

Public ranking remains out of scope. Real device testing with a DualSense, cellular handoffs, sustained packet loss, voice and asymmetric delays is still outstanding.
