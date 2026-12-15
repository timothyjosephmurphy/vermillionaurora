export function duePosts(posts, nowMs, activatedAtMs, deliveredIds = new Set()) {
  return posts.filter((post) => {
    const scheduledMs = Date.parse(post.scheduledAt);
    return Number.isFinite(scheduledMs)
      && scheduledMs <= nowMs
      // Backfill entries (X posts TJ asked to catch up on Nostr) keep their original X time,
      // which is often before the publisher was first activated, so the activation guard skips only campaign entries.
      && (post.backfill === true || scheduledMs >= activatedAtMs - 5 * 60_000)
      && !deliveredIds.has(post.id);
  }).sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
}

export function eventContent(post) {
  const text = post.text.replace(/([?&])utm_source=x\b/g, '$1utm_source=nostr');
  const productLink = post.productUrl ? `https://tjm.art${post.productUrl}` : '';
  // A note whose text already ends with its product link (Moonrise) does not repeat it.
  const appendLink = productLink && !text.includes(productLink) ? productLink : '';
  return [text.trim(), appendLink, post.imageUrl].filter(Boolean).join('\n\n');
}

export function scheduledSeconds(post) {
  const millis = Date.parse(post.scheduledAt);
  if (!Number.isFinite(millis)) throw new Error(`Invalid schedule for ${post.id}`);
  return Math.floor(millis / 1000);
}

export function pendingPosts(posts, testPost, nowMs, activatedAtMs, deliveredIds = new Set()) {
  const pendingTest = testPost && !deliveredIds.has(testPost.id) ? [testPost] : [];
  return [...pendingTest, ...duePosts(posts, nowMs, activatedAtMs, deliveredIds)];
}
