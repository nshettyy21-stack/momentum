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

## MOMO's personal assistant (AI chat) — switched off
The app shows "Your personal assistant · Coming soon". The server for it is kept in `server/` for later. To turn it on you'd host that server (for example on Render with `render.yaml`) with `MOMO_AI=1` and an Anthropic API key, which is billed per message.
