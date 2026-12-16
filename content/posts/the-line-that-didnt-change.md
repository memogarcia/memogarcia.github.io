---
title: "The line that didn’t change"
date: 2026-12-16T11:00:00+09:00
draft: true
---

Does saving a draft email your subscribers?

That's the question in [the example I use for Mooomooo](https://mooomooo.app/). The pull request adds a Save draft button. The interesting part of the diff looks like this.

```diff
- await publish(post);
+ if (post.isDraft) {
+   await saveDraft(post);
+ } else {
+   await publish(post);
+ }
```

The draft gets saved. It skips `publish`. That's what I asked for.

Here's the next line.

```ts
await emailSubscribers(post);
```

It's white in the diff. Nobody touched it.

I'd ask for a test with a subscriber. Save a draft, open the outbox and count the messages. Publish the same post and count again. I want zero, then one.

The first version of [Mooomooo](/posts/mooomooo/) was my attempt to follow work across Jira, Git and production. These days I spend a lot of time following an agent's changes through code on my Mac. I want to be able to ask a question about a pull request and check the answer against the lines that run.

In this case I only had to read one more line.
