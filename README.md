# MOMENTUM

MOMENTUM is a subscription wellness app (₹299 or ₹399 a month) that helps people beat procrastination and stay consistent with their daily routine and medicines. Users set up tasks, routines and medicine schedules. Each one they complete earns points, and they can claim those points as Google Pay (UPI) cashback or restaurant, café and other partner offers.

MOMO, an expressive virtual companion, sits next to the user's customizable avatar. MOMO celebrates wins and offers playful encouragement. It's a supporting feature, not the product.

This repository is a working front-end prototype: plain HTML, CSS and JS with no build step. Open `index.html` in a browser.

## Screens

| Screen | What it does |
|---|---|
| **Today** | Progress ring, points earned today, a "next tiny step" nudge, today's medicine doses (Taken / Skip), and tasks and routines (complete, undo, or "Later" with a tiny version, a 5-minute timer or "not today"). Also the avatar + MOMO companion, level progress and a 7-day points chart. |
| **MOMO** | A big MOMO next to your character. **Talk**: ask MOMO for health habits, motivation or app help by typing or by voice, with replies optionally read aloud. **Dress up**: clothes for you and for MOMO. |
| **Tasks** | Create, edit and delete tasks and routines (category, effort size, repeat, reminder time, tiny version). Add, edit, pause and delete medicines with multiple daily times. |
| **Rewards** | Points balance and rupee value, the monthly claim meter, a catalogue (cashback, food and dining, shopping), the claim flow (UPI ID check for cashback, coupon code for offers), claimed rewards and points history. |
| **Plans** | Basic ₹299 vs Plus ₹399, with upgrade or switch through a simulated UPI AutoPay. |
| **Account** | Caregiver access (Plus), a link to the wardrobe, MOMO and app settings, promises, clear example data, reset. |

## Points economy

All the numbers live in `js/app/economy.js`, so they're easy to tune.

| Rule | Value |
|---|---|
| Conversion | 10 points = ₹1 |
| Task points | Small 10 · Medium 20 · Big 35 |
| Medicine | 10 per scheduled dose |
| Daily task cap | 8 point-earning tasks a day. Tasks beyond that still count toward progress but earn 0 points. |
| Basic ₹299 | 1x points, standard coupons, claim up to ₹200 a month |
| Plus ₹399 | 1.5x points, Google Pay cashback and premium restaurant partners, claim up to ₹600 a month, caregiver access |
| Levels | Based on lifetime points: Seedling → Sprout → Sapling → Steady → Unstoppable → Momentum master |

Undo removes points that were earned (or is blocked if they've already been spent), so the undo button can't be used to farm points.

## Medicine safeguards

Medicines earn points, and points turn into real money, so these rules are enforced in code (`Economy.dosePoints`, `Today.takeDose`/`skipDose`, `Manage`):

- A dose earns points only if it's on the schedule, only once, and only when the schedule was set before today. New medicines, schedule changes and resumed medicines start earning the next day, so adding doses can't inflate points.
- There's no way to log an extra dose.
- Skipping a dose never removes points. The skip sheet asks for a reason (doctor's advice, forgot, ran out, other) and suggests asking a doctor or pharmacist about late doses.
- "Pause" lets the user follow a doctor's instruction to stop a medicine without anything showing as missed.
- The copy tells users plainly never to take, skip or change a dose because of points.
- MOMO stays calm about medicine: only neutral or kind moods (`Safeguards.emotionFor`), no sadness or pressure.
- Caregiver alerts (Plus) need explicit consent, and the user can turn them off or remove the caregiver.

## MOMO companion

MOMO is a reusable SVG character with 20 core moods plus interaction states, gestures (tap, repeated taps, double tap, long press, pet, tickle, drag, shake), a behaviour state machine, idle life, contextual dialogue and reduced-motion support. MOMO reacts to completed tasks, logged doses, missed tasks (with humour, never guilt), claimed rewards and plan upgrades. It can be turned off in Account.

```js
const momo  = new Momentum.MomoCharacter(el, { outfit: {} });
const brain = new Momentum.MomoBrain(momo, { host: null, onSay: text => show(text) });
brain.onGoal('done', task);            // celebrate
brain.onGoal('done', { medication: true });  // calm acknowledgement
brain.onReward('food');                // "FOOD DISCOUNT?! Now we're talking."
```

## First-run setup

The first visit opens a short setup flow:
1. Welcome.
2. Your name.
3. Create your character (skin, 9 hairstyles, hair colour, clothes and colours, glasses).
4. Meet MOMO and pick its first outfit.
5. Start with example data or start fresh.

The setup runs once. Everything can be changed later under MOMO → Dress up.

## Wardrobe

Clothes use the same points as rewards. Every price also shows its ₹ value, so users can see what they're spending.

- **Your character.** Basic tees, hoodies, kurtas, jeans, track pants, sneakers, chappals and glasses are free. Shop items cost 60–200 points. Plus exclusives (bandhgala, neon run top, gold joggers, glow sneakers, halo band, star shades, medal) cost 150–300 points and need Plus.
- **MOMO.** Its outfits unlock as your level grows:

  | Level | Outfit |
  |---|---|
  | 2 | Knit scarf |
  | 3 | Sporty cap |
  | 4 | Midnight hoodie |
  | 5 | Superhero cape |
  | 6 | Tiny crown |

  Shop items cost points. Plus members get exclusives such as angel wings and headphones.

Locked items can be tried on before buying.

## Talking to MOMO (advice only)

MOMO answers questions about healthy habits, motivation, sleep, stress, focus and how the app works. It **only gives advice**:
- It has no tools and cannot change tasks, medicines, points or settings.
- Replies are shown as plain text and are never run.
- It never changes medicine doses; it points you to your doctor.
- Crisis or emergency messages always show Tele-MANAS (14416) and 112.

There are two modes:
- **Built-in tips (default, works offline).** A library of short replies that don't repeat back to back.
- **AI chat.** Replies come from Claude through a small local server. The API key stays on the server, never in the browser. The server has a fixed advice-only system prompt and no tools. It also limits message length, history and rate (20 per minute).

  ```bash
  npm install
  ant auth login   # or set ANTHROPIC_API_KEY
  npm start        # http://localhost:8080
  ```

Voice input uses the browser's speech recognition (Chrome, Edge, Safari). Read-aloud uses the browser's speech voices.

## Put it online as a phone app

See [DEPLOY.md](DEPLOY.md): host it on Render with your API key, then "Add to Home Screen" on any phone.

## Tests

```bash
node tools/e2e.js            # core app: layout, points, medicines, rewards, accessibility (58 checks)
node tools/e2e-features.js   # check-in, rest day, caregiver alerts, Hindi, user testing, offline (35 checks)
node tools/e2e-momo.js       # setup, wardrobe, hair coverage, MOMO chat, AI server in test mode (40 checks)
```

## What a production version needs

This prototype simulates everything that touches money or partners. A real launch needs:

1. **Backend and accounts.** Points, logs and redemptions must live server-side. The client can't be trusted with balances.
2. **Subscriptions.** UPI AutoPay mandates through a payment gateway such as Razorpay or Cashfree, with webhooks for renewals and failures.
3. **Cashback payouts.** A payouts API that sends to a verified UPI ID, with KYC limits and reconciliation. Google Pay cashback specifically requires a partnership. Otherwise, use a plain UPI payout.
4. **Partner offers.** Coupon inventory from restaurant and brand partners, or an offers aggregator.
5. **Anti-abuse.** Server-side caps, device and account limits, anomaly checks on completion patterns, and optional proof for big tasks.
6. **Reminders.** Push notifications for task and dose times.
7. **Compliance.** Health data handling under India's DPDP Act, clear consent for caregiver sharing, and a medical disclaimer.
8. **Unit economics.** The monthly claim limit plus partner-funded coupons should keep the cost of rewards below the subscription price. `economy.js` is where to model that.

Example data (tasks, medicines, a week of history) loads on first run. It's flagged on screen and can be cleared in Account.
