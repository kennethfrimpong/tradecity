# Nearby voice pilot

Open **Voice** on the street, choose an audience and microphone mode, then activate voice. Anyone nearby is the default for a new device. Friends only requires both players to approve the connection with **Add friend** and **Accept friend**. The browser saves preferences and contacts, and the room checks both contact lists before forwarding signaling. Players can listen with the mic off or use push-to-talk with V, L1 or the touch control.

The room server checks room membership, world position, floor, storefront boundaries, blocks and restrictions before forwarding signaling. Each client connects to up to six participants within 16 metres and attenuates and pans their audio. Browsers use WebRTC over authenticated TURN. Reports store the two accounts, their display names, the reason, optional details, the room or call and a timestamp. The preview captures zero audio recordings.

In **Studio → Voice safety**, an operator can dismiss a report, restrict an account for up to 30 days and review the account’s appeal. Studio saves the decision, operator and reason. Restrictions apply to nearby voice and vendor calls across sessions on the same account. Players can read the reason and submit an appeal through **Voice safety**. Preview guests who create a new account get a new identity.

## Vendor help desks

Enable a store in **Studio → Voice safety → Vendor voice pilot**. Store staff open **Voice desk** and choose **Go online** to accept requests in arrival order. While waiting, shoppers can close the call panel and keep browsing. The game shows when staff are ready and asks the shopper to join the private call. If the desk is offline, shoppers can leave a message and return to the shop’s help desk for the reply. Staff can end a call or block the account from that shop’s help desk. Both participants can submit a report.

In **Studio → Features**, **Vendor calls** can pause live calls across shops and show a custom notice. The message inbox remains available.

## Preview configuration

The room server reads `ROOMS_VOICE_SECRET`, `ROOMS_VOICE_TURN_SECRET` and `ROOMS_VOICE_TURN_URL`. Use different secrets with at least 32 characters. Provide the same TURN URL and TURN secret to the private preview API for vendor calls. The TURN URL is the base `turn:` endpoint without a transport query. The relay accepts time-limited credentials and should restrict peer addresses and allocation bandwidth. Set `ROOMS_VOICE_LOG` to a private writable path on the same persistent volume as the room moderation log.

Configure `ROOMS_FEATURES_URL` on the room server to use the private commerce API. Set the same `BOUTIQUE_ROOM_KEY` in commerce and the room server to sign voice identities and authenticate internal room calls. Apply commerce migration `004_voice_services.sql` before starting the account-backed room server. The preview seeding script enrolls Market Lane Demo Store in the vendor pilot while preserving any operator change to that desk.

Rehearse microphone permission, audio in both directions, proximity cutoff, mute, blocking, report submission and review, restrictions, appeal, and room movement from real devices. Movement load tests and voice relay capacity tests measure separate workloads.

On onerun, the authenticated relay listens on TCP and UDP 3478. Relay allocations use UDP 49160–49287. The existing room service reads the private `voice-pilot.env` file on startup when it is present. Keep the TURN secret and room signing secret outside the Docker build context.
