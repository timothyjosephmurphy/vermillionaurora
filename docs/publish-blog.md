# Publish a Stories from the Studio post

New stories go out from the editor at **https://tjm.art/blog-admin/**. After the one-time setup below, a post does not need a pull request, a merge, or a deploy, and it does not change site code.

The stories already on the site stay as modules in `src/content/blog/posts/`. This path does not move them.

## One-time setup

Do this once, after the editor code is on `main` and Workers Builds has deployed it. Do not put the password in the repo, in `wrangler.jsonc`, or in a shell command that keeps it in history.

1. Set the Worker secret **`BLOG_ADMIN_PASSWORD`** on the website Worker `vermillionaurora`:

```bash
npx wrangler secret put BLOG_ADMIN_PASSWORD
```

Wrangler asks for the value. It is a new password, separate from `CATALOG_ADMIN_PASSWORD`. If the secret is missing, the editor refuses to sign in or save.

The assistant that drafts stories uses a second secret, `BLOG_API_TOKEN`, and `scripts/blog-post.mjs`. That path is described in [blog-publishing.md](blog-publishing.md). The token is not the editor password.

2. Create the blog tables in the existing D1 database `tjm-catalog`. This adds `blog_posts`, `blog_photos`, `blog_meta`, and `blog_login`. It does not change the catalog tables.

```bash
npx wrangler d1 execute tjm-catalog --remote --file=catalog/d1/blog-schema.sql
```

Until that file has been applied, the public site keeps serving the static blog, and the editor reports that the migration is missing.

## Write and publish

Open https://tjm.art/blog-admin/ and sign in.

1. Set the title, the address (`/blog/your-address/`), the date, and a short summary. The address cannot be changed after the first save.
2. Type or paste the story. `##` is a heading. A blank line starts a new paragraph. Photos use `![alt text](photo:…)` which the editor inserts for you. A pipe table is a header row, a `| --- |` separator row (optional `:---` / `:---:` / `---:` alignment), then body rows. Write a pipe inside a cell as `\|`. The story body can be at most 100,000 characters.
3. Drop a photo in. The browser makes WebP at 480, 960, and 1600 pixels wide (or the original width when the photo is smaller) and a 1200×630 share JPEG, padded on a warm off-white ground, not cropped. Write the alt text first. The files go to the `tjm-images` bucket under `blog/<slug>/` and are served from `https://img.tjm.art`. They are not added to `scripts/display-files.json`.
4. To put an interactive 3D model in the story, press **Insert 3D Model**. Paste an `https://img.tjm.art/…/*.glb` address, or upload a `.glb` (the file is stored under `blog/<slug>/` in the same bucket). Add optional poster image URL, required alt text, and an optional caption, check the live preview, then **Add to story**. The editor inserts a block like:

```markdown
![What the model shows](model:https://img.tjm.art/blog/your-story/piece.glb|https://img.tjm.art/blog/your-story/poster.jpg)
Drag to rotate, pinch or scroll to zoom.
```

The poster after `|` is optional. A site path that starts with `/` and ends in `.glb` or `.gltf` is also allowed. The published page loads `/blog/vendor/model-viewer-4.4.0.min.js` only when the story contains a model. Pasting a `<figure class="model"><model-viewer …>` block is rewritten to the same safe viewer. Other hosts, `javascript:` addresses, and extra attributes are dropped.
5. Press **Preview**. That page is `noindex`. It is not on the blog index, the RSS feed, the Atom feed, or the sitemap.
6. Press **Publish**. That is the only step that makes the story public.

Publish checks the address, one title, a summary, a date, at least one photo, alt text, a card image, and the share image. There is no required payment line. For a story about the work for sale, a short **₿ preferred** note is enough.

**Save** on a draft does not publish. Autosave runs only for a draft that has already been saved once. **Save** on a live story updates the live page. **Unpublish** takes it off the index, the feeds, and the sitemap, and the public address goes back to a normal 404. The draft stays in the editor.

Published pages use the same shell, type, newsletter signup, and article CSS as the module-built stories, including the Open Graph and Twitter tags and Schema.org `BlogPosting` JSON-LD. The index, RSS, Atom, and sitemap pick up the story on the next request. Those pages are cached at the edge under a key that includes a blog revision number. Publish, Unpublish, and a save of a live story bump that number.

If D1 is down, `/blog/`, the feeds, and the sitemap fall back to the files from the last deploy. The older module-built stories are still those files. A request for one of them is handed straight back to the asset layer.

## Stories that still go through git

Use this only when a story needs something the editor does not do (custom HTML beyond a photo, video, 3D model, or pipe table, or a change to the page template). `main` is production. The ruleset **Protected releases** blocks a direct push and requires a pull request whose **`gate`** check is green. Do not change that ruleset for a post.

The source is a module at `src/content/blog/posts/<slug>.mjs`, registered in `src/content/blog/posts/index.mjs`. `scripts/render-blog-pages.mjs` writes `static/blog/<slug>/index.html` from that module and `src/content/blog/shell.mjs`. Add a card at the top of `src/pages/blog/index.astro`: one `data-static-story` article, one link in the `<h2>` to `/blog/<slug>/`, and the photo in `class="journal-card-image"`. Keep the page background white. Photos for these older stories still use `/display/…` and `scripts/display-files.json`. Video stays at `https://img.tjm.art/blog/<slug>/…`.

`npm run build` writes `sitemap.xml`, `/blog/feed.xml`, and `/blog/atom.xml` from the built index. Upload changed display and social files with `gh workflow run publish-blog.yml --ref <branch>` before the squash-merge, then `node scripts/verify-blog-pages.mjs --live` after the deploy. The details of that media workflow are in `.github/workflows/publish-blog.yml`.
