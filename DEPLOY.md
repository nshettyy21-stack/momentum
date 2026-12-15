# Publishing MOMENTUM

## The app (live now)
The app is published with **GitHub Pages** from the `main` branch of `nshettyy21-stack/momentum`:
**https://nshettyy21-stack.github.io/momentum/**

- Open it on a phone and tap **Add to Home Screen** (iPhone: Share → Add to Home Screen; Android: ⋮ → Install app). It gets an icon, opens full screen and works offline.
- Updating: push to `main`. Installed apps pick up the new version by themselves (the build stamp in `index.html` changes on every release).
- Accounts and data sync use Supabase (the same project as the admin console).

## The admin console
Published from `nshettyy21-stack/momentum-admin` (`main`): **https://nshettyy21-stack.github.io/momentum-admin/**
Viewing works straight away. The SQL now also creates the notes/tags and announcements tables. It is safe to run again if you already ran an older version. To allow editing users and recording an admin log, open the console's **Setup** page and run its SQL once in Supabase → SQL Editor.

## Phone notifications (free)
Reminders at dose and task times, an 8 pm "keep your streak" nudge, and announcements, even when the app is closed.
- The sender is a Supabase Edge Function, `momentum-push`. Its code is in the admin repo (`setup/momentum-push.ts`), and the admin console's Setup page has a **Copy function code** button with step-by-step instructions.
- The Setup SQL creates the tables and a schedule (pg_cron) that runs the function every 5 minutes.
- The function makes its own keys (VAPID) on first run, so there is nothing secret to copy anywhere.
- People turn it on in the app: Account → ⚙️ Settings → **Allow notifications** (needs an account). On iPhone it works only after **Add to Home Screen** (iOS 16.4 or later).
- **Not working?** Settings → **Send a test notification**. It tells you which part is missing: notifications not allowed on the phone, phone not connected, or the server function not deployed. If it says the server couldn't send it, run the Setup SQL again and redeploy `momentum-push`.
- Medicine reminders stay neutral: medicine name, dose and note only. No points or pressure.

## Keeping Supabase awake
The free plan pauses a project after about a week with no requests. Two things now prevent that:
- the notification schedule (every 5 minutes), and
- `.github/workflows/keep-alive.yml`, a tiny read every 2 days using the public key. GitHub turns scheduled workflows off after 60 days without a commit; re-enable it under the repo's **Actions** tab if that happens.
If it ever pauses anyway: supabase.com → your project → **Restore project**.

## Support chat, admin team and Christmas (run the SQL again)
Admin console → **Setup** → copy the One-time SQL → Supabase → SQL Editor → **Run**. It is safe to run again. It adds:
- the support ticket tables
- the admin team table with roles; whoever is admin today stays the owner
- the settings table that switches Christmas on

It also switches on **verified points**: the points ledger, timers, the reward list, the private `momentum-proof` photo bucket, caregiver confirm links, and a one-time opening balance (up to 1,500) for existing accounts.

It also adds **custom roles** and **approvals**. Everyone already on your admin list becomes an **owner**.

Also **redeploy the `momentum-push` function** with the new code from Setup → Copy function code; it now also sends support-reply notifications and test notifications. The SQL also makes closed support chats final (no new messages, no reopening). It also uses the database clock for chat times (a phone or PC with a wrong clock made replies look already read, so no notification went out), adds "typing…", and lets a phone move to whichever account is signed in on it. It now deletes proof photos after 30 days.

**December update (run the SQL again and redeploy `momentum-push`).** The SQL adds: challenges, limited-time offers (new columns on the rewards table), invites (`momentum_ref_codes`, `momentum_referrals`), and support screenshots (a private `momentum-support` bucket). The function adds refill reminders, the Sunday weekly report, the "✓ Taken" button on dose reminders, and deletes support screenshots after 90 days.

Then:
- **Admin team:** add helpers there. They sign up on the console with that email.
- **Settings:** turn on Christmas.

## Privacy and consent
The app has a plain-language **Privacy and terms** page (Account → Privacy and terms, or `#privacy`). Sign-up asks people to agree to it. It covers what is stored, why, who can see it (including the support team), and how to delete everything. It was written with India's DPDP Act 2023 in mind but is not legal advice; have it checked before a real launch, The support email (nshettyy21@gmail.com) is on the page.

## Your own web address (optional, about ₹500–1,000 a year)
1. Buy a domain (for example from GoDaddy, Hostinger, Namecheap or Cloudflare), e.g. `momentumapp.in`.
2. At the domain seller, add a DNS record: type **CNAME**, name **app**, value **nshettyy21-stack.github.io**.
3. On GitHub: `momentum` repo → **Settings → Pages → Custom domain** → enter `app.momentumapp.in` → Save, then tick **Enforce HTTPS** (can take up to an hour).
4. In Supabase: **Authentication → URL Configuration** → set Site URL to the new address.
5. In `momentum-admin/setup/momentum-push.ts` nothing changes; notifications keep working.

## Google Play Store (optional, $25 one time)
The app can be packaged for Android as a "Trusted Web Activity" (the real app, full screen, with your icon).
1. Set up your own web address first (above): Google needs a file at the root of your domain.
2. Go to **pwabuilder.com**, enter the app's address, choose **Android → Generate package**. It gives you an `.aab` file, a signing key (keep it safe forever) and an `assetlinks.json` file.
3. Put `assetlinks.json` in the app repo at `.well-known/assetlinks.json` and publish.
4. Create a Google Play Console account ($25), make a new app, and upload the `.aab`.
5. New personal accounts must run a closed test with at least 12 testers for 14 days before going public. Play also asks for a privacy policy link (use `…/#privacy`) and a data-safety form (health data: yes; shared with third parties: no; encrypted in transit: yes; users can request deletion: yes).

## MOMO's personal assistant (AI chat) — switched off
The app shows "Your personal assistant · Coming soon". The server for it is kept in `server/` for later. To turn it on you'd host that server (for example on Render with `render.yaml`) with `MOMO_AI=1` and an Anthropic API key, which is billed per message.
