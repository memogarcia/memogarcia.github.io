---
title: "AI as god, data centers as churches"
date: 2026-12-08T11:45:00+09:00
draft: false
---

> History likes to repeat itself

Every prompt you send to a frontier model leaves your machine, hits a warehouse of GPUs owned by one of a few companies, passes through their prompts and filters, and comes back as an answer.

If AI is turning into a modern oracle, the frontier labs are the clergy, data centers are the churches, and governments are the kings.

## How the church centralized access to god

Early Christianity ran as a loose network of house churches and hand-copied letters.

That changed in the fourth century. Constantine legalized it in 313, then convened the Council of Nicaea in 325 to lock down one official creed. In 380, Theodosius I made it Rome's state religion.

By 800, Pope Leo III was crowning Charlemagne Emperor. Kings brought armies and taxes; the church brought literacy and divine legitimacy. Even when they clashed, like Henry IV waiting in the snow for Pope Gregory VII at Canossa in 1077, ordinary people stayed outside the room.

Three bottlenecks held the monopoly:

1. **Language.** Scripture stayed in Latin (Jerome's Vulgate), so you needed a priest to read it.
2. **Infrastructure.** Cathedrals took generations of tithes and royal money to build.
3. **Mediation.** Confession and indulgences turned access to god into a metered service.

## Data centers as churches, labs as the clergy

AI compressed the same consolidation into a decade. Deep learning started in open academic labs sharing papers and weights. Scaling laws ended that era. Training a frontier model now takes billions in GPUs and hundreds of megawatts of continuous power.

Hyperscale data centers act like medieval cathedrals, absorbing billions in capital, grid upgrades, and dedicated nuclear or gas power deals. Only a handful of companies can build them.

Church and crown are aligning again. Labs hold the models and compute; governments control chip exports, energy permits, defense budgets, and licensing. Both sides need each other.

For users, access runs through an API:

- You never touch the weights.
- Hidden system prompts and classifiers filter every answer.
- Labs control rate limits, logging, terms of service, and deprecations.

You pay a tithe per million tokens and accept whatever doctrine is live that week.

## Local inference as the Reformation

Europe's monopoly cracked when cheap reproduction met local language.

By the 1450s, Gutenberg's printing press broke the monastic bottleneck on copying Bibles. Martin Luther challenged indulgences in 1517 and published his German New Testament in 1522. William Tyndale printed an English version in 1526 and was executed for heresy in 1536. Luther's core idea, the priesthood of all believers, cut out the middleman: you could read the text at home and talk to god directly.

Local inference pulls AI the same way. Quantization and runtimes like `llama.cpp` and MLX act as the printing press. Downloading open weights (`Gemma`, `Qwen`, `Llama`, `DeepSeek`) puts the model on your desk.

No API key, no hidden system prompt, no server logs, and no silent deprecations. You talk to the model directly without going through the church.
