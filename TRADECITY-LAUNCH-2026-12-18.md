# TradeCity release readiness · 18 December 2026

Pre-deployment checks for the release following 42a6fc2. No charge, test order on a live shop, refund or audio generation was made during these checks.

## What players will notice

- Results can say **Sync pending** while commerce is unavailable. Queued match IDs survive room service restarts on persistent storage. A recovered result uses the original finishing week and month. Studio → System shows the backlog, errors and dropped results.
- Nkuto Haven preserves the basket during a checkout pause. Catalog failures and sold-out items prevent checkout. Status can recover when the same catalog becomes available again.
- After Paystack approval, the client checks the existing reference at intervals of 2, 4, 8 and 15 seconds while confirmation is pending. The buyer can check again. Private rooms and the shop show clearer states. The updated embedded payment dialog was exercised with a stand-in.
- The Wardrobe can quote three pets and four vehicles at USD list prices of $0.99–$2.49. A ten-minute GHS quote and adult self-confirmation precede payment. Email sign-in is required. Garage can open from the in-city collection without reloading the street.
- **Daily challenge** tracks three different completed games, a day streak and milestones at 5, 10 and 21 games. Practice counts. Progress uses local browser storage, shared by people using the same browser profile. The day changes at local midnight. Optional analytics are independent. No financial rewards are attached.
- Sound loads by area, with up to four files fetching and decoding together. Inactive ambient loops fade and retire after five seconds.

## Checks and measurements

| Check | Result | Scope |
| --- | --- | --- |
| Release verification | 383 passed | 255 room and tooling tests, 116 commerce tests, 12 operations tests including room Docker build inputs. Commerce type checking and production build passed. |
| Chrome game menus | 84 game and viewport combinations | Opened each of 21 lobbies, loaded fixture standings and switched to country rankings. Checked horizontal overflow at 320×640, 360×780, 844×390 and 1366×768. These checks cover menus, not entire rounds. |
| Chrome buyer flows | Passed with fixtures | Challenge progress, dialog handoff, private room pending then confirmed, retained bag, offline, restock and in-place Garage callback. |
| Payments | Passed with simulated provider | All seven items, owner isolation, stale and mismatched quotes, duplicate callbacks, late confirmation, refunds, dashboard totals and both hosting products. |
| Leaderboards | Passed locally | Restart recovery, duplicate delivery, account privacy and UTC boundaries. |
| Dependency checks | 0 advisories reported by npm across all three projects | Upgraded Vite to 7.3.8 and replaced the unused glTF CLI with its directly imported libraries. Repeated the 255 root tests and production build. Read and re-exported the shade tree in memory. |
| Backup mirror | Passed with a mock destination | Stale, missing and altered files rejected. A real restore drill is still needed. |

### Sound startup in local Chrome

The test enabled the visit sound module for 4.2 seconds. PCM bytes are calculated from decoded samples and channel counts. These are cumulative audio figures, not whole-tab memory or a frame-rate benchmark.

| Metric | Previous | Updated |
| --- | ---: | ---: |
| Files decoded | 172 | 26 |
| Peak simultaneous decodes | 13 | 4 |
| Compressed bytes processed | 6,240,103 | 581,502 |
| Decoded PCM bytes | 124,842,092 | 13,407,600 |

The build still warns about large JavaScript chunks for the world, visit and characters. Measure frame times on a phone before declaring the loading pauses resolved.

## Payments and operations

The public Nkuto Haven catalog reported live checkout ready with seven of ten products in stock when checked. This does not verify a shipping quote, card or mobile-money authorization, WooCommerce fulfilment or merchant settlement. Public private-room sales reported disabled. The new digital-item path defaults off.

1. Apply commerce migration 039 before the new API. Confirm the room service has persistent write access to /ops/ranked-outbox and only one primary per directory. Review MULTIPLAYER-ROADMAP.md for retry limits.
2. Verify the platform callback at /api/webhooks/paystack with the intended Paystack account. Keep merchant payments separate. Check the real [Paystack InlineJS](https://paystack.com/docs/developer-tools/inlinejs/) dialog, including cancellation, return from bank approval and network loss on mobile. Check [refund events](https://paystack.com/docs/payments/refunds/) against provider records.
3. Keep sales paused until payment verification is complete. ITEM_PAYSTACK=live and CITY_PAYSTACK=live are independent server switches. Live items require production mode, HTTPS, a live platform key and preview disabled. Hosting additionally requires room integration and no competing Xsolla configuration. The Paystack Clubhouse implementation grants 30 days per payment. It does not automatically renew.
4. In Studio → Money, compare the last 30 days of started checkouts, paid orders, full refunds and proceeds before fees with the provider ledger. Identified partial refunds subtract from the total once per refund ID. A partial refund without a stable ID or an ambiguous amount is flagged for review. Reconcile those manually before relying on totals. Full refunds remove the entitlement. These figures do not establish bank settlement.
5. Configure a separate encrypted backup destination and monitoring route, then perform a restore drill. See ops/README.md. No off-host transfer or external alert was enabled here.

## Remaining acceptance checks

- Two signed-in people in one live room on different networks. Complete a ranked match over Wi-Fi and cellular, background the phone, reconnect, check both profiles, voice and the leaderboard, then repeat with a DualSense.
- Test an authorized end-to-end Nkuto order, confirm stock and merchant receipt, then verify refund and payout records. Confirm delivery rates for each launch destination.
- Measure first entry, mall entry, game start and karting frame times on physical hardware. Check actual speaker balance and first-use sound latency.
- Paid ElevenLabs output and standalone mobile publishing remain separate work.
