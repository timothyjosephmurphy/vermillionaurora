# Assistant: send a story to the editor

TJ reviews every story. The assistant writes the markdown and uploads a **draft**. Nothing goes on tjm.art until Publish. Voice and wording stay with TJ and the assistant. This page is only the upload path.

Two secrets, set by hand on the website Worker `vermillionaurora`. They must be different. Do not put either value in the repo or on a command line.

```bash
npx wrangler secret put BLOG_ADMIN_PASSWORD
npx wrangler secret put BLOG_API_TOKEN
npx wrangler d1 execute tjm-catalog --remote --file=catalog/d1/blog-schema.sql
```

If setting a secret fails with Cloudflare error 10215 ("latest version isn't currently deployed"), a pull request preview upload is newer than the deployed version. Merge to main and wait for the Workers Builds deploy to finish, then set the secret again.

`BLOG_ADMIN_PASSWORD` is the browser sign-in at https://tjm.art/blog-admin/. `BLOG_API_TOKEN` is the Bearer token for the assistant. The password is not accepted as a Bearer token, and the token is not accepted as the password.

## Markdown file

```markdown
---
title: A day in the studio
slug: a-day-in-the-studio
date: 2026-12-01
description: One sentence for the story card.
photos:
  - file: window.png
    alt: The studio window in the morning
    card: true
---

The first paragraph.

![The studio window in the morning](window.png)

Originals and prints are on tjm.art. **₿ preferred.**
```

There is no required payment line. For a story about the work for sale, a short **₿ preferred** note is enough.

Put the image files in one folder. The names in `photos` match those files. In the story, refer to a photo by its file name. The script turns that into the stored photo id.

## Video

A story can play an mp4 with a poster still. Both files must already be in the `tjm-images` bucket under `blog/<slug>/` and served from `img.tjm.art`. The upload script and the API do not upload video. Put the files there first (for example `wrangler r2 object put tjm-images/blog/<slug>/clip.mp4 --file clip.mp4 --content-type video/mp4 --remote`), then add a block of its own to the story:

```markdown
![What the clip shows, for screen readers](video:clip.mp4|clip-poster.jpg)
```

File names are plain lowercase letters, digits, dot, dash, and underscore. The video ends in `.mp4` or `.webm`. The poster ends in `.jpg`, `.png`, or `.webp`. It renders as `<video controls playsinline preload="metadata" poster=…>`. Alt text is required. Anything else renders as plain text, not a player.

## 3D model

A story can embed an interactive `.glb` or `.gltf` with Google's `<model-viewer>`. The file must already be on `https://img.tjm.art/…` or a site path that starts with `/`. In the browser editor, **Insert 3D Model** uploads a `.glb` to `blog/<slug>/` or accepts a pasted R2 URL, then writes the block. In markdown:

```markdown
![What the model shows, for screen readers](model:https://img.tjm.art/blog/<slug>/piece.glb|https://img.tjm.art/blog/<slug>/poster.jpg)
Drag to rotate, pinch or scroll to zoom.
```

The `|poster` is optional. The next line is an optional caption. The renderer emits `<figure class="model"><model-viewer …>` with camera controls, auto-rotate, lazy loading, a 560px-tall viewer, and a `#1b1d22` background. `/blog/vendor/model-viewer-4.4.0.min.js` is added only on stories that contain a model. A pasted `<figure class="model">` block is accepted and rewritten to that same markup. Other hosts and unsafe URLs render as plain text, not a viewer.

## Tables

A story can include a pipe table. The block is a header row, a separator row, then body rows, with no blank lines inside the table:

```markdown
| Painting | Status | Clip |
| --- | :---: | ---: |
| Aunt Fran and Cousin Hillary | animated | [Watch the clip](https://tjm.art/) |
| Oil \| watercolor | in progress | |
```

Outer pipes are optional. The separator cells are one or more hyphens, with an optional leading colon for left align, trailing colon for right align, or both for center. Write a literal pipe in a cell as `\|`. Cells use the same bold, italic, and link rules as the rest of the story. Raw HTML stays escaped, and `javascript:` links stay plain text. A line that merely contains `|` is not a table unless the next line is a matching separator. The renderer emits a `<table>` with `<thead>`, `<tbody>`, and `<th scope="col">`, wrapped in a keyboard-focusable region so a wide table can scroll sideways on a phone. Cards, the meta description, RSS, and Atom still use the story summary, not the table.

The editor save path refuses a story longer than 100,000 characters (`The story is too long.`). A 300-row, 5-column table with links is typically about 60–80 KB and fits under that limit.

## Upload a draft

```bash
BLOG_API_TOKEN='…' node scripts/blog-post.mjs story.md --photos ./photos
```

That writes a draft and prints:

```text
draft https://tjm.art/blog/a-day-in-the-studio/
preview https://tjm.art/blog/a-day-in-the-studio/?preview=1
```

The script uses Sharp. Each photo becomes WebP at 480, 960, and 1600 pixels wide, or at the original width when the photo is smaller. The card photo also becomes a 1200×630 JPEG, padded on a warm off-white ground, not cropped. Files land in the `tjm-images` bucket under `blog/<slug>/`.

To publish a draft that is already uploaded, without re-uploading anything:

```bash
curl -sS -X POST https://tjm.art/blog-admin/api/publish -H "Authorization: Bearer $BLOG_API_TOKEN" -H 'Content-Type: application/json' -d '{"slug":"a-day-in-the-studio","publish":true}'
```

`--publish` is the only way this script makes a story public. It sends `publish: true`. Without that flag the story stays a draft, including when the command is run again. A story that is already live is left unchanged unless `--publish` is passed. `--replace` overwrites photo files that are already stored.

TJ opens the preview after signing in at `/blog-admin/`. The assistant can also request the preview URL with `Authorization: Bearer` and the API token. Anyone else gets a 404. The preview is `noindex` and is not on the index, RSS, Atom, or sitemap.

## API

All of these need `Authorization: Bearer <BLOG_API_TOKEN>`. A wrong token is refused, and eight failures in 15 minutes from the same network wait out the rest of the window. There is no browser Origin check on these calls.

| Request | What it does |
| --- | --- |
| `GET /blog-admin/api/posts` | List every story, drafts included. |
| `GET /blog-admin/api/post?slug=` | One story and its photos. |
| `POST /blog-admin/api/save` | Create or update a draft. `publish` defaults to false. |
| `POST /blog-admin/api/publish` | Publish only when the JSON body has `"publish": true`. The Bitcoin rule still applies. |
| `POST /blog-admin/api/unpublish` | Take a live story back to a draft. |
| `PUT /blog-admin/api/photo?...` | One already-resized WebP. The Worker does not resize. |
| `POST /blog-admin/api/photo/done` | Record the photo after every size is uploaded. |
| `PUT /blog-admin/api/social?slug=` | The 1200×630 JPEG. |
| `PUT /blog-admin/api/model?slug=&name=` | One `.glb` stored at `blog/<slug>/<name>` and served from `https://img.tjm.art`. |

`POST /blog-admin/api/save` with `"publish": true` also publishes, after the same checks. If the checks fail, the story stays a draft and the response says why.

If `BLOG_API_TOKEN` is missing, these calls return 503 and change nothing. The public site keeps serving the static blog.
