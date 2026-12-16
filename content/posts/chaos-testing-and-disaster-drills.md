---
title: "The failover script still pointed to the old host"
date: 2026-03-12T20:24:00+09:00
draft: true
---

I've watched teams discover during a real incident that their failover script still had a hostname from two migrations ago.

Here’s the drill I'd build from that one.

## Which host would receive traffic?

Give the on-call engineer the runbook, a copy of the script and a list of the current hosts. Leave one retired name in the script. Tell them the primary region has stopped answering.

Before they choose whether to fail over, ask them to point to the machine that would receive the first request. Then ask how they'd check the result from the customer's side.

I'd count stopping the failover as a good outcome if they can show me the wrong destination. A stopwatch on its own would reward the person who ran the broken script first.

For a different incident you can [try this drill in Midflight](https://midflight.dev/?incident=cloudflare-bot-file). For an experiment with two local clusters, [add latency and watch the traffic](/posts/multi-region-series-part-8-chaos/).

## Disaster drills

### Tabletop exercises

No systems involved. Sit the team in a room (or a video call) and narrate a scenario:

"It's 3 AM. The primary database in us-east-1 is unreachable. Monitoring shows connections timing out. Your phone is buzzing. What do you do first?"

Go around the room. Let people talk through their response. You'll find gaps fast: nobody knows the failover procedure, or two people think they're the IC, or the runbook references a Slack channel that got archived.

Write down the first step where two people disagree.

### Live drills

Simulate a real failure. Kill a component, tell the on-call team it's a drill, and let them work through the incident process for real.

What to measure:

- How long until the right people are in the room?
- Did the IC establish communication and assign roles?
- Was the runbook accurate? Current? Findable?
- How long from detection to mitigation?

After the drill, run a retro the same way you would after a real incident. The drill is only useful if you act on what you find.

### A few things I've learned running these

People freeze the first time. That's normal and exactly why you practice.

The runbook is always out of date. Accept this. Build runbook review into the drill retro.

Don't surprise people with drills during high-stress periods like a product launch.

Make drills safe. Treat mistakes during practice as findings to fix rather than reasons to blame people. If people are afraid to fail during practice, they'll be afraid to act during a real incident.
