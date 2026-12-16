---
title: "Birb, the Mac editor I built to review agent diffs"
date: 2026-12-16T09:00:00+09:00
draft: true
---

I have been a fan of Bear for years. I always wanted that same calm interface for reading and editing code, paired with the split Git diff from JetBrains. I never had the time to build an editor from scratch.

Now I can vibe-code one. Most of my coding time goes into Codex, Antigravity, and Claude anyway. I spend far more time reading files, editing notes, and reviewing diffs than living inside a heavy IDE. A smaller, more focused editor fits how I work now.

So I built Birb, a local Mac app (SwiftUI, AppKit, and a bundled CodeMirror view) with the exact set of features I actually use.

## 1. A clean interface (for my taste, at least)

Notes and code live in one file tree. Code opens with line numbers, syntax colors, folding, and a quiet status bar. Markdown renders inline as you edit, showing the raw syntax only around the cursor.

![Birb light mode showing Chorus.swift in the code editor with line numbers, syntax highlighting, file tree, and tabs.](/img/birb-code.png)

![Birb light mode showing a Markdown note with an inline illustration, highlighted text, blockquote, and sidebar outline.](/img/birb-markdown.png)

There is no extension marketplace, no built-in terminal, no debugger, and no cloud sync. Open a folder, read a file, edit it, save.

## 2. Basic Git commands and a real split diff

When an agent finishes a pass, the main thing I want is a clear diff. Birb compares uncommitted changes, staged files, or the last commit, and connects matching lines across the center of a split diff the way JetBrains does.

![Birb split diff view in light mode comparing Chorus.swift with curved connectors between changed lines, inline highlights, and review circles.](/img/birb-diff.png)

From the Changes sidebar, I can check the files I want, write a commit message, and commit, stash, or push without leaving the window. There is also a commit history tree for browsing local branches and reviewing older commits without checking them out.

![Birb dark mode showing the Changes sidebar with file checkboxes, commit message field, Commit, Push, and Stash controls beside a split diff.](/img/birb-git.png)

That is the whole app. An editor I like looking at, and the few Git commands I reach for every day.
