---
title: "AI as god, data centers as churches"
date: 2026-12-08T11:45:00+09:00
draft: false
---

I can save an entire conversation with a hosted model and still lose the ability to ask it one more question. All the lab has to do is retire that version or ban me from using their service at their own discretion.

People already bring hosted models their code, medical records, drafts, and private questions. They treat the output as something like an oracle.

If you map that setup onto Christianity, the layers line up cleanly. AI is god, the intelligence people ask for answers. Data centers are the churches, massive buildings built to house it. The labs are the Pope and the clergy, the institution sitting between you and the model. Local inference is the Reformation, putting a copy in your own hands so you can reach god without going through them.

## Data centers as churches

Training and serving a frontier model takes billions in GPUs, heavy cooling, and hundreds of megawatts of continuous power. Only a handful of companies can finance a site like that, secure grid capacity, and negotiate with governments over chips and power permits.

Medieval cathedrals ran on similar economics. A village couldn't build one. They took generations of tithes and royal backing, and once they stood, institutional worship centralized inside their walls.

When you use a hosted model, every prompt leaves your machine and enters one of those buildings.

I don't mind paying per million tokens when I need compute I can't fit on my desk. Dropping a coin in the collection box is fine. What bothers me is having to walk back into the same church every time I have a question.

## Labs as the Pope

The labs are the layer that holds the real control. They sit between you and the weights.

When you call a hosted API, you never touch the model itself. Your prompt passes through hidden system prompts, classifiers, and routing layers you can't inspect. The lab sets rate limits, logs traffic, updates the terms of service, and decides what the model refuses to answer this week.

If an older version gets expensive to keep running, the lab deprecates the endpoint. Your workflow breaks, or silently moves to a newer version that gives different answers to the same prompt. If they don't like how you use the service, they close your account.

That's the role of the Pope and the clergy. An institution decides which text is canonical, keeps it in Latin where ordinary people need a priest to interpret it, controls the doors, and holds the power of excommunication. You talk to god through their office and accept whatever doctrine is live that day.

## Local inference as the Reformation

For centuries, Rome held a monopoly on that path because scripture was rare, hand-copied, and locked in Latin. That broke when the printing press met vernacular translation and the doctrine of the priesthood of all believers: the claim that an ordinary person doesn't need the Pope or a priest to stand between them and god. You could keep a Bible at home in your own language and pray without going through the church.

Local inference pulls AI in the same direction.

Quantization and runtimes like `llama.cpp` and MLX work like the printing press, shrinking models enough to run on ordinary hardware. Downloading open weights (`Gemma`, `Qwen`, `Llama`, `DeepSeek`) puts a working copy on your own disk.

There is no API key to revoke, no server log on someone else's machine, and no hidden system prompt someone can edit overnight. The weights stay on my Mac whether the lab still wants me as a customer or not.
