# Climbing crew (`/climb/`)

A phone-first list for a weekly climbing group. There is no account. A name and a device id stay in the phone's local storage. Everyone shares one crew for now.

Open it from a message: [tjm.art/climb/](https://tjm.art/climb/).

## What it does

- **Going.** Name, day, time, and a gym or crag (recent places or typed). The list is grouped by day and place. One tap on a session is "I'm in". "Can't make it" takes you off it. The person who posted it can remove it.
- **Log a climb.** Place, day, boulder / top rope / lead, grade, sent or project.
- **My climbing.** Weeks in a row, sessions this month, hardest send, a short history, and the crew's sends this month.
- **Share.** Each session has a link, `/climb/p/<id>`, with Open Graph and Twitter card tags, plus Facebook, WhatsApp, X, and copy link. The link opens on that session. There is no Facebook login.

Days and times are Pacific wall-clock times, not converted.

`/climb/app.js` and `/climb/climb.css` are static files. `/climb/`, `/climb/p/*`, and `/climb/api/*` run on the website Worker so the share tags are in the first HTML byte and the list is shared. Those routes are in `worker/routes-config.mjs`. The shop, checkout, and the rest of the site are untouched except a quiet "Climbing crew" link in the footer.

## Storage

Tables are created on the first request (`worker/climb-schema.mjs`). They use the existing D1 database **`tjm-catalog`** (`CATALOG_DB`). Names start with `climb_`, and nothing in the catalog or the blog reads them.

Every plan, place, and log has `crew_id`. The only row today is `default` / slug `crew` / "The crew". A later gym or friend group is another row and a filter, not a new schema.

Preview deploys use the same D1 binding as production, so a session saved on a pull-request preview is the live crew list. Remove test rows before sharing the link widely.

If `CATALOG_DB` is missing, the API says storage is not configured. Locally, without a full site build:

```sh
node scripts/climb-preview.mjs
```

That serves `/climb/` on port 8788 with a temporary database. Add `--persist` to keep it in `/tmp/tjm-climb.sqlite`, or `--seed` for sample people. `npm run climb` is the same command.

## Removing listings

Anyone can remove a session they posted or a climb they logged.

To remove anyone's, set a secret on the **vermillionaurora** worker (the website Worker, not checkout):

```sh
npx wrangler secret put CLIMB_ADMIN_SECRET
```

Then open `/climb/`, choose My climbing, Remove a listing, and enter that passphrase. Until the secret exists, the page says so and only authors can delete.

## Abuse limits

Names are at most 40 characters, places 80. Grades, climb types, and gym/crag are allow-lists. HTML is escaped in the share page, and the phone UI sets text rather than HTML. Writes are limited per network (40 an hour) and per phone (8 new sessions and 30 logs a day). A hidden blank field rejects filled-in form posts. Mutating requests must be same-origin. Raw IP addresses are not stored; the limit key is a hash.

The pages send `noindex`. Do not add `/climb` to `robots.txt`: Facebook and WhatsApp skip links that `robots.txt` disallows, and then the preview tags never get read.

## Later

- **Crews and gyms.** Add a row to `climb_crews` and a path such as `/climb/c/<slug>`. A gym can be a crew with its own places and grades. The tables are already keyed by `crew_id`.
- **A separate database.** `npx wrangler d1 create tjm-climb`, then add a `CLIMB_DB` binding in `wrangler.jsonc` with that database id. The Worker already prefers `CLIMB_DB` and otherwise uses `CATALOG_DB`. Copying existing rows is a one-time export; new tables are created on the first request either way. Do not put a placeholder database id in `wrangler.jsonc`. A missing id fails the website deploy.
- **Facebook.** The share button is the public sharer URL. A later step is a Meta app that posts into a Group or Page, or a Messenger bot, with a Page token stored as a Worker secret. That needs Meta app review. It is not required for a preview: WhatsApp and Facebook read the Open Graph tags when someone pastes the link.
- **WhatsApp.** `wa.me` opens a chat with the session text. A later WhatsApp Business integration could post into the group through a template message and a webhook on this Worker. That needs a business account. Click-to-chat is the whole prototype.
- **Gym tools.** A read-only feed of a crew's upcoming sessions, a grade map per gym, and a check-in for members. Still no accounts until a gym asks for them.
