---
title: "Better Me, the app I built for doctor’s visits"
date: 2026-09-24T16:30:00+09:00
draft: false
aliases:
  - /posts/i-vibe-coded-the-app-of-my-dreams/
---

As I get older, I find myself visiting doctors and clinics more often. The problem is that every visit leaves me with another piece of paper or prescription, and none of these records are connected.

Before an appointment, I was digging through old lab sheets and pharmacy slips just to remember what changed since the last visit. I built Better Me to keep my papers, medicines, and Apple Health readings in one place, along with the questions I want to ask.

When I'm with my doctor, I can hand over a report on my phone or share it as a PDF. It compares my readings over equal periods and puts each lab result beside the previous one.

{{< figure class="app-screen app-pair" src="/img/better-me-doctor-report.png" link="/img/better-me-doctor-report.png" alt="Better Me doctor report showing the chosen doctor, report dates, and a medicine list with sample records." width="360" caption="Preparing a report for a visit." >}}

{{< figure class="app-screen app-pair" src="/img/better-me-visit-comparisons.png" link="/img/better-me-visit-comparisons.png" alt="Better Me report comparing resting heart rate and heart rate variability with the previous 88 days, using sample records." width="360" caption="Comparing readings over equal periods." >}}

In Japan, clinics and pharmacies still hand you paper for almost everything. I can scan the QR code on a pharmacy slip instead of typing each medicine, or import a lab report in English or Japanese. Lab reports often put several dates in the same table, and reading the digits correctly is no help if the app takes last year's result from the next column. Before saving, I check the extracted values against the page, and every result links back to the original paper.

I also wanted my health data to stay on my phone. The records are encrypted on my iPhone, with no account, no cloud sync, and no external AI. When I prepare a report, I choose the dates and sections the doctor sees.

{{< figure class="app-screen" src="/img/better-me-sharing-controls.png" link="/img/better-me-sharing-controls.png" alt="Better Me Show or hide screen with switches for readings, symptoms, medicines, test results, papers, health summary, and questions." width="360" caption="Choosing what appears in the report." >}}

I didn't build Better Me to interpret my results or label them good or bad. I just wanted my records in order for the next appointment.

**December 2026.** I've since retired Better Me. I kept working on the part I needed at the clinic, a single page to show my doctor. That became Brief. I [tested three models on the same lab sheets](/posts/apple-intelligence-vs-gemma/) to see how often they picked the right column.
