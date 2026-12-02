# TradeCity market dialogue

Let the scene pick the next conversation from the state of the store, the shopper's intent, and the city. The homepage loops through complete exchanges for Lagos, London, and New York. Each city shows a purchase, a pickup, and a stock change before repeating an exchange. Those scripts live in `src/city-preview-dialogue.js`.

| Moment | What the characters should know | What can vary |
| --- | --- | --- |
| Browsing | Store hours, department, category, or the item the shopper is looking at | A greeting, a useful question, a recommendation, or a follow-up about size or ingredients |
| Asking a price | Exact variant, quantity, currency, and current quote | Price by piece or quantity, qualifying bundle, pickup versus delivery |
| Paying | Available methods and current payment state | A short payment instruction, a pending confirmation, a receipt, or a retry prompt |
| Picking up | Order is ready, pickup name or code, parcel and fulfillment notes | How the vendor confirms the order, packaging, and where to collect it |
| Stock change | Available stock, substitute, price difference, and the shopper's decision | Accept the substitute, reduce the quantity, keep the rest of the order, or cancel the affected item |
| Vendor help | Business hours, queue position, and whether a seller is available | Ask a question, wait for the seller, or leave a message |

Build each exchange as a short sequence with the buyer's intent, the seller's answer, the buyer's decision, and a result. Choose a new sequence when the context changes. Draw variants without repeating the last exchanges for that shop. Interrupt politely when a player closes the counter or the order state changes.

Localise products, payment wording, amounts, meeting points, and speech cadence. Accra can use the existing Ghanaian voice cast and the established Mango Junction dialogue. Lagos examples use naira, bank transfers, a Marina ferry pickup, and plantain for dodo. London examples use pounds, contactless cards and the riverside coffee cart. Brooklyn examples use dollars, deli orders, and nearby stoops. Have someone familiar with each city review its scripts and record representative takes before those lines ship in the live district.

In live checkout, take prices, inventory, allowed payment methods, and order status from the commerce API. Prompt the customer to confirm a replacement before changing a real order. A voice line about payment or collection should follow a confirmed state change. Captions and recordings should use the same line ID, with a short alternative for a noisy or fast-moving scene.

The homepage stories illustrate these flows with scripted data. The city scenes use two named avatars to show where the speaking indicator appears. The room demo captures the live Accra client receiving nearby audio from a second controlled client and shows both clients taking turns on push-to-talk. It uses two recordings from TradeCity’s existing voice assets. Keep real voice traffic inside the room and collect demonstration recordings only from consenting participants or controlled fixtures.
