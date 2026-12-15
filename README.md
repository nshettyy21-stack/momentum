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

## Habits (ideas borrowed from popular apps)

- **Streaks and streak freezes** (like Duolingo): a day counts if you do one task, take one dose or take a rest day. A freeze costs 200 points (hold up to 2) and is used automatically on a missed day.
- **Daily goal and scratch card** (like Google Pay and CRED rewards): finish up to 3 of today's tasks to unlock one scratch card a day, worth 5–50 points.
- **Badges** (like Apple Fitness awards): 12 badges, for example a 7-day streak, a week of every dose taken, or a first reward.
- **Refill reminders** (like Medisafe): add "pills left" to a medicine. The app counts down as you take doses and warns when about 5 days are left.
- **Your year** (like the GitHub contribution graph): 6 months of activity as a heatmap.
- **Home-screen shortcuts:** long-press the app icon for Add a task, Today, MOMO and Rewards.
- **Announcements:** admins can post a banner on everyone's Today screen, and also send it as a phone notification.
- **Phone notifications** (like any real reminder app): dose and task reminders at their time, plus an 8 pm "keep your streak" nudge, even when the app is closed. See DEPLOY.md.
- **Liquid Glass finish** (like Apple's 2025 design): see-through, blurred surfaces over soft moving colour, a floating glass tab bar, glossy buttons and a highlight that follows the pointer. Account → Glass look turns it off; it also switches off when the phone asks for reduced transparency.
- **Feels like an app:** screens slide in from the side you tapped, cards rise in, a glass lens glides between tabs, points roll up, pop-ups slide away. Pinch and double-tap zoom are off like native apps; Account → Text size (Large, Extra large) makes text bigger instead.
- **Privacy and terms:** a plain-language page, and sign-up asks for consent.
- **Festival modes:** Christmas, Diwali, Holi, New Year, Halloween and Makar Sankranti. Switch one on from the admin console (Settings → Festival mode), or preview it with `?season=diwali` (or `christmas`, `holi`, `newyear`, `halloween`, `sankranti`). Each brings:
  - its own colours, lights along the top, and a mark on the logo
  - a gentle moving effect: snow, golden sparkles, colour puffs, confetti, leaves and bats, or kites
  - a festival card on Today with a countdown and a daily gift (5–20 points)
  - free festival outfits for you and MOMO, with one-tap dress-up and undo
  - a festive scratch card, MOMO greeting and notification titles

  Settings → Festival theme / Festival effects switch it off for one person.
- **Sound effects:** soft synthesized sounds for taps, tabs, ticks, toggles, pop-ups, toasts, scratching and gifts (bells at Christmas). They follow the Sound switch.
- **Your character:**
  - **Body:** Male or Female, with clearly different figures (broad shoulders vs a waist and hips, brows, lashes).
  - **Wardrobe and sign-up step:** one row of icon tabs (Body, Hair, Tops, Bottoms…) and picture tiles that show each item on you. Your character stays on screen while you choose.
- **Privacy page:** opens full screen with Back and ✕, and scrolls properly, even on top of sign-up.
- **Simple Account page:** your profile, account, plan and help on the front; everything else behind the ⚙️ **Settings** button (or `#settings`), grouped into Reminders, MOMO, Look and sound, Caregiver and Your data.
- **Help & support:** Account → Help & support opens a live chat ticket that the team answers from the admin console. Replies show up within seconds, with a badge and a toast. People can also email nshettyy21@gmail.com.
  - **Support reply notifications:** when support replies, the phone gets "💬 MOMENTUM support replied" with a short preview, even when it's locked, and tapping it opens that chat. The admin console sends it straight away, and the server re-checks every 5 minutes as a backup. Nothing is sent if the person already read it, or turned **Settings → Support replies** off. The chat offers to turn it on.
  - **Settings → Notifications on this phone** shows whether notifications work here (allowed, blocked, connected, or iPhone not added to the Home Screen), with **Allow notifications** / **Connect this phone** and **Send a test notification**, which sends one from the server and says what happened.
  - **Typing:** the person sees "MOMENTUM support is typing…", and the team sees "Priya is typing…".
  - Every notification is always shown, even with the app open (iPhone switches push off after silent ones); if that chat is already on screen, the app closes it straight away. Logging out disconnects the phone, and a phone used by a new account moves to that account.
  - **One open chat at a time:** starting a new chat while one is open warns first ("Continue that chat" or "Start a new chat anyway").
  - **Closed chats stay closed:** once solved, a chat can't be written in or reopened (the database refuses it too). It shows "Start a new chat" instead. The team can export any chat as JSON for the records.
  - **Quick answers first:** "Start a chat" shows 12 common questions (searchable) before the form; "Chat with us" carries over what they typed.
  - **Screenshots:** 📎 in the chat (or in the new-chat form) sends a picture. It's shrunk and re-drawn on the phone (which drops location details), stored privately in the person's own folder, visible only to them and the support team, and deleted after 90 days.
- **Easter egg:** tap "MOMENTUM · version 1.0" at the bottom of Account 7 times to open the story of MOMENTUM: its goal, why it was built, the vision, and who made it.

## New: challenges, mood, refills, reports, offers and invites
- **Challenges (Today):** pick a 7-day goal (7-day streak, perfect medicine week, 25 tasks, move 5 days, early riser) for a 100–150 point bonus. With an account the server checks it against verified points before paying (`momentum_challenge_claim`), and each challenge can be won once every 30 days.
- **Mood check-in (Today):** one tap a day. After about a week MOMO points out patterns from your own days ("you tend to feel better on days you move"). Three low days in a row shows a kind note and Tele-MANAS (14416, free, 24/7). Never medical advice.
- **Refill reminders:** set "pills left" on a medicine. Today shows "Refill in 3 days"; tap it for "I got more" (+10 / +30 / +60 / any amount). The phone gets a reminder at 10 am when 3 days or less are left.
- **Weekly report:** a phone notification on Sunday at 7 pm (doses, tasks, active days), which opens your week. **Share with family** makes a picture of the week in MOMENTUM's colours. Settings → Weekly report turns it off.
- **Quick actions:** dose reminders have a **✓ Taken** button (Android and computers) that logs the dose. Long-press the app icon for **Log a dose**. The app icon shows how many doses and tasks are left today, where the phone supports it.
- **Doctor report (PDF):** next to Medicines on Today, or Settings → Your data. 14, 30 or 90 days: adherence per medicine, a day-by-day grid, missed and skipped doses with reasons, pills left, optional mood, and a notes box. Drawn in MOMENTUM's look (lime, MOMO, Fredoka and Figtree) on the phone; nothing is uploaded. Uses jsPDF (MIT, `js/vendor/`), loaded only when someone makes a report.
- **Limited-time offers:** the team publishes them in the admin console (Offers & invites). They show at the top of Rewards with "Ends in 3 days" and "Only 12 left". The server checks the dates and stock, and each person can claim each offer once.
- **Invites:** everyone with an account gets a code (Rewards → Invite friends). A friend who joins with it (a `?ref=CODE` link, or typed in their first 14 days) and is active on 5 days earns the inviter 500 points (₹50) and themselves 200. At most 10 paid invites per person a month.

## Verified points (no loopholes)

When someone is signed in, the database decides every point, not the phone (`momentum_earn` and friends in the admin Setup SQL; the app side is `js/app/ledger.js`).

- **The server balance wins.** Editing points on the phone does nothing: the app always takes the database's balance. It works offline and catches up later.
- **Tasks:** checked against the person's own schedule. Each task counts once a day, today or yesterday only, with 8 point-earning tasks a day and a daily maximum.
  - **Timer tasks:** a task can need a timer (Tasks → Prove it with a timer). It earns points only after the server-side timer has really run.
  - **Spot checks:** a few random tasks (7% by default) ask for a photo before the points count.
- **Medicines:**
  - A plain tick earns half points.
  - A photo of the strip, or the caregiver confirming through their link, earns full points.
  - Doses logged with 0 pills left are flagged.
- **Scratch cards and Christmas gifts:** the server checks the daily goal and draws the prize.
- **Rewards:** need an account and verified points, are checked against a server-side reward list, and can't be replayed. The **monthly payout cap** means rewards are worth at most 50% of the plan price (Basic ₹149, Plus ₹199), so every subscriber stays profitable even if they cheat perfectly.
- **Admin → Points safety:**
  - red flags (more points on the phone than verified, 5+ ticks in 2 minutes, 1–5 am ticking, same minute every day, blocked attempts, undo spam, skipped spot checks, empty-strip doses, claims in the first week, shared UPI IDs)
  - photo proof with "remove points"
  - payouts to send
  - blocked attempts
  - revenue vs rewards
- **Admin → Settings → Points rules:** payout cap %, daily maximum, spot-check %.
- Proof photos are private and deleted after 30 days (by the `momentum-push` function).

Limits, honestly:
- A determined person can still fake a photo or ask a friend to confirm. The payout cap is what makes that unprofitable.
- Until real payments exist, the plan (Basic or Plus) is still chosen in the app.

## Accounts and admin

- **Accounts:** during setup people can create an account or log in (or skip). Their data syncs to Supabase and comes back on any device.
- **Admin console:** the separate `momentum-admin` app shows every user, including profile, points history, tasks, medicines, daily log, rewards, wardrobe, settings and raw data. Admins can:
  - add or remove points
  - change plans
  - edit tasks
  - pause or remove medicines
  - edit raw data

  Every change is recorded in an admin log. The console also has:
  - a live Support inbox
  - an Admin team page: **Admins** have full access; **Support agents** see only tickets, and the database enforces this. It shows each person's tickets solved, replies, changes and logins.
  - Settings for the Christmas event The user's app picks up admin changes the next time it opens. Admin changes are revision-numbered, so the phone never overwrites them.

## MOMO's personal assistant (coming soon)

The MOMO screen's Talk panel shows "Your personal assistant · Coming soon" over a blurred preview. The advice-only AI chat is built but switched off: `server/momo-server.mjs` with `MOMO_AI=1` and an Anthropic key turns it on. See DEPLOY.md.

## Live app

https://nshettyy21-stack.github.io/momentum/ (GitHub Pages). See [DEPLOY.md](DEPLOY.md).

## Tests

```bash
node tools/e2e.js            # core app: layout, points, medicines, rewards, accessibility, reward sign-in (59 checks)
node tools/e2e-features.js   # check-in, rest day, caregiver alerts, Hindi, user testing, offline (67 checks: also streaks, freezes, scratch card, badges, refills, glass, motion, Christmas, sounds, Easter egg)
node tools/e2e-momo.js       # setup, wardrobe, hair coverage, coming-soon chat, chat server in test mode (48 checks)
node tools/e2e-cloud.js ../momentum-admin   # accounts, consent, sync, admin console, edits, insights, tags, notes, timeline, announcements, test users, support chat, admin team roles, Christmas from the admin, verified points and every cheat we could think of (81 checks)
DENO_CERT=... node tools/e2e-push.js         # the phone-notification function under Deno, with a fake database and push service (32 checks)
node tools/live-check.js                    # against the REAL Supabase project with two TEST accounts it cleans up after (24 checks)
node tools/e2e-extras.js ../momentum-admin  # challenges, refills, weekly report, mood, quick actions, offers, invites, doctor PDF, quick answers, screenshots (69 checks)
```

## What a production version needs

This prototype simulates everything that touches money or partners. A real launch needs:

1. **Backend and accounts.** Points, logs and redemptions must live server-side. The client can't be trusted with balances.
2. **Subscriptions.** UPI AutoPay mandates through a payment gateway such as Razorpay or Cashfree, with webhooks for renewals and failures.
3. **Cashback payouts.** A payouts API that sends to a verified UPI ID, with KYC limits and reconciliation. Google Pay cashback specifically requires a partnership. Otherwise, use a plain UPI payout.
4. **Partner offers.** Coupon inventory from restaurant and brand partners, or an offers aggregator.
5. **Anti-abuse.** Done: verified points, payout caps, red flags and photo proof (see Verified points). Still to add: phone-number (OTP) verification, one UPI ID per person, and a short hold before new points can be claimed.
6. **Reminders.** Push notifications for task and dose times.
7. **Compliance.** Health data handling under India's DPDP Act, clear consent for caregiver sharing, and a medical disclaimer.
8. **Unit economics.** The monthly claim limit plus partner-funded coupons should keep the cost of rewards below the subscription price. `economy.js` is where to model that.

Example data (tasks, medicines, a week of history) loads on first run. It's flagged on screen and can be cleared in Account.
