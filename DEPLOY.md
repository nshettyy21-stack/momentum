# Put MOMENTUM online as a phone app

You get a link like `https://momentum-xxxx.onrender.com`. Open it on a phone, tap **Add to Home Screen**, and MOMENTUM gets its own icon, opens full screen, works offline, and MOMO's AI chat works anywhere. About 15 minutes, once.

## 1. Get an Anthropic API key
1. Sign in at console.anthropic.com (separate from a claude.ai subscription; billed per use).
2. Add a little credit under **Billing**.
3. **API keys** → **Create key**. Copy it somewhere safe. Never put it in the app's files.

## 2. Put the code on GitHub
1. Sign in at github.com → **New repository** → name it `momentum` → **Private** → **Create**.
2. On the empty repository page, click **uploading an existing file**.
3. Drag in everything from the unzipped `momentum-app` folder (including the `css`, `js`, `icons` and `server` folders) → **Commit changes**.

## 3. Host it on Render (free)
1. Sign in at render.com with your GitHub account.
2. **New** → **Blueprint** → pick your `momentum` repository. Render reads `render.yaml`.
3. When it asks for `ANTHROPIC_API_KEY`, paste your key → **Apply**.
4. Wait for **Live** (a few minutes). Your link is at the top of the service page.

Check it: open the link, go to the MOMO tab. The label next to "Ask MOMO" should say **AI chat**.

## 4. Install it on your phone
- **Android (Chrome):** open the link → menu ⋮ → **Install app** (or **Add to Home screen**).
- **iPhone (Safari):** open the link → Share → **Add to Home Screen**.
- **Computer (Chrome or Edge):** the install icon in the address bar, or Account → Install app.

## Good to know
- **Free plan sleep:** Render's free plan sleeps after 15 minutes without visitors. The app itself still opens instantly (it's stored on the phone); the first AI message after a sleep can take up to a minute, and until then MOMO uses built-in tips. Render's paid Starter plan never sleeps.
- **Your bill is capped:** each visitor gets up to 60 AI messages a day and 20 a minute, and the whole app up to 500 a day. Change `MOMO_USER_DAILY` and `MOMO_DAILY_LIMIT` in Render → Environment.
- **Updating:** upload changed files to GitHub again; Render redeploys by itself.
- **Data:** each person's tasks, medicines and points are saved on their own phone, not on the server.
- Anyone with the link can use the app, so share it only with people you choose.
