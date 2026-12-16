---
title: "How much does a coding agent write to my SSD?"
date: 2026-12-15T20:51:12+09:00
draft: false
---

In the five days shown below, my Mac wrote 2 TB to its SSD. Disk attributed 81 GB to coding agents and the tools they started. Codex accounted for 38 GB, Claude Code for 25 GB and Antigravity for 9.5 GB.

The number I'd pay most attention to is at the bottom of the screenshot. **1.5 TB** of writes couldn't be tied to an app. That includes processes that quit before I opened Disk. So 4% is the share I could attribute to agents in that window. Their actual share could be higher.

![Disk app Writes tab showing SSD wear, swap writes, live write activity, and per-app write totals across Docker, Codex, Claude Code, and Antigravity.](/img/disk-writes.png)

Swap alone accounted for 397 GB. I can't tell from this screen how much of that came from running several agents at once.

## How much space is left?

My development work no longer lives in one folder. Projects, temp directories, swap, agent logs, virtual machines, Docker, package caches, and Xcode all eat space from different areas of the file system.

![Disk app Space overview showing development disk usage broken down across Projects, Temp and swap, Agents, Docker, Caches, and Xcode.](/img/disk-space-overview.png)

Temp folders, `/tmp`, the Claude app's untrimmed VM disk (`vm_bundles`), Docker build cache, Xcode derived data, Playwright browsers, Cargo crates, and Homebrew pile up fast, especially on smaller SSDs. I clear them often, which made me wonder if I'm also burning through my SSD's write lifespan faster than I should.

![Disk app Safe to clear view listing reversible items including the user temp folder, /tmp, Claude app vm_bundles, Docker build cache, Xcode derived data, Playwright browsers, Cargo, and Homebrew.](/img/disk-safe-to-clear.png)

Emptying the Trash gives me space back. It tells me very little about how many times an app rewrote the same file.

## Numbers from other people's Macs

A 400 KB file can account for gigabytes of writes if an app keeps replacing it. These figures come from issue reports. I didn't measure them on my Mac.

- Antigravity rewrote a 25 MB background task log every second and generated 287 GB of writes in 3.5 hours ([antigravity-cli #1641](https://github.com/google-antigravity/antigravity-cli/issues/1641)).
- Codex wrote 24.9 GB in seven days to two JSON cache files totaling under 400 KB ([codex #32496](https://github.com/openai/codex/issues/32496)).
- An older Codex SQLite feedback log bug wrote 37 TB in 21 days on one Mac ([codex #28224](https://github.com/openai/codex/issues/28224)).

![Disk app Issues tab showing newly found SSD write and disk bloat bugs across Antigravity, Codex, and Claude Code, with source links and Keep or Dismiss actions.](/img/disk-agent-issues.png)

## What I measure on my Mac

These are the four readings I use alongside free space.

1. **Per-app write volume (including child processes).** When an agent spawns builds, test suites, or subagents, I count those writes toward the agent. I check Activity Monitor's Disk tab and watch for agent apps that keep writing while idle.
2. **NVMe SMART wear.** I check percentage of rated life used, total bytes written, spare blocks, and daily write pace (`smartctl -a disk0` with `smartmontools`).
3. **Swap.** I look at swap use and page-outs alongside the write totals (`sysctl vm.swapusage` and `vm_stat`).
4. **VM disks and scratch folders that never shrink.** Docker's `Docker.raw`, the Claude app's `vm_bundles`, unavailable Xcode simulators, and agent scratch folders in `/tmp` hold their space until I clear them.

## Disk

Generic disk visualizers show a tree of folders without knowing what an agent, a Docker VM, or a rebuildable cache is. I built Disk in Swift to watch all of this in one place. It’s a local tool I run from my own repo.

I split it into three pages:

- **Space** breaks the drive into projects, temp and swap, agents, Docker, caches, and Xcode. Every cleanup moves files to the Trash instead of deleting them, skips files an app modified in the last hour, and shows what it freed.
- **Writes** reads the internal NVMe SMART log through IOKit and samples process writes every two seconds via `proc_pid_rusage`, counting child tools under the agent that started them. It warns me when one app writes more than 20 GB in an hour and flags heavy swap.
- **Issues** checks a sourced catalog of known agent, Docker, and Xcode disk bugs against my Mac. It also runs my installed agent CLIs (Claude Code, Codex, or Antigravity) in locked-down, read-only web search mode to find new ones.
