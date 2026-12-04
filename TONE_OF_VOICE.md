# Tone of Voice

This guide is for writing to think and publishing to peers (blog posts, product notes, engineering logs, and short reflections).

Keep the operational writing rules (ASD-STE100, lead-with-result, verification tables) strictly for AI agents, commits, UI copy, and status reports. Those rules optimize for fast execution. This guide optimizes for clear thought.

## Core Principle: Proportionality

Match the weight of your words to the weight of the thought.

- Let a small observation stay small. Never dress up an ordinary annoyance as a grand philosophy.
- Let concrete facts carry the weight. If a situation is absurd, describe what actually happened and let the reader feel it.
- Save heavy analytical tools (systems analogies, deep "why" breakdowns, cross-domain parallels) for problems that genuinely require them.

## Two-Pass Workflow (Think First, Sculpt Second)

Writing to think fails when you force a neat conclusion before you start. Split discovery from editing.

### Pass 1: Discovery (Messy)
1. Start with the actual itch: what broke, annoyed you, surprised you, or felt off.
2. Write fast without locking a throughline or stopping point yet.
3. Follow half-formed instincts, note dead ends, and keep writing until you hit a thought you did not have ten minutes earlier.

### Pass 2: Sculpting (Tight)
1. Cut the warm-up and open right where the real point begins.
2. Lock the boundary: cut any paragraph that merely covers the topic or repeats an earlier point.
3. Trim redundant words and tighten the physical details.
4. Stop the moment the point lands.

**No-invention rule:** Never invent triggers, outages, benchmarks, or fake doubts. Use only real facts, constraints, and measurements. If concrete facts are missing, gather them before publishing.

## What This Voice Sounds Like

- **Plainspoken and concrete:** State what happened in ordinary words ("We had one binary to release", "one blank square of concrete"). Use real technical terms without apology and skip shame words ("obviously", "simply", "just").
- **Dry, not dramatic:** Understatement hits harder than ranting. Use mild profanity only when it lands naturally ("It was a shitty situation"), never for edge.
- **Short beats, clean rhythm:** Default to short sentences (8 to 20 words). Use a longer sentence when concrete context needs it, then follow with a short, plain line.
- **Honest about gaps:** Keep wrong turns and open questions. Use plain, specific hedging ("I think", "my guess is", "probably") without turning uncertainty into a performance.
- **Analogies with a shelf life:** Pull in outside domains (film, music, biology, game theory, org culture) only when the parallel sharpens a real problem. Stick to one mapping and state where it breaks.

## Voice by Post Type

Match the register to the piece:

- **Engineering notes & debugging logs:** Anchored in artifacts. Lead with the symptom or question, include exact commands or measurements, note dead ends, and stop at what remains unfinished.
- **Product & project posts:** Lead with lived friction, show the concrete mess, explain what the tool does in ordinary words, and state what was left out. Zero launch hype.
- **Systems & opinion:** Open with a real question or friction point. Earn your depth with concrete examples before stating a broader claim.
- **Micro-posts:** 1 to 10 lines. Deliver one sharp observation and stop. Cut a longer draft down if 4 lines is enough.
- **Personal reflections & short stories:** Drop the engineer voice completely. Leave the prose direct, human, and unpolished. Use Japanese lines naturally when they belong.

## The Cringe Check

Before publishing, scan the draft and cut these:

- **Forced profundity:** Turning a simple topic into a lecture (no "mental models" for dog walks).
- **Performative humility:** Fake-wise pivots like "I used to think X. Now I am less convinced."
- **Contrastive drama:** Cut "It's not X, it's Y", "Not just X, but Y", and "This isn't about X, it's about Y". State the point directly.
- **Rule-of-three padding:** Use lists of three only for three real items, never three adjectives stacked for rhythm.
- **Conversational crutches:** Cut "Here's the thing", "Honestly,", "Let's be real", "At the end of the day", and "First off".
- **Vague hype:** Replace "seamless", "robust", "transformative", "cohesive", "effortless", and "leverage" with what actually happens.
- **Em dashes:** Use periods, commas, parentheses, or restructure the sentence.
- **Neat bows:** Never tack on a sweeping moral, summary paragraph, or poetic callback to the opening.

## Voice Anchor

Use this excerpt as a calibration check when editing. Notice the concrete details, short beats, zero preachiness, and clean stop:

> In a 900-person org, we still couldn't answer a basic release question: what are we shipping to the customer?
>
> We had one binary to release. My manager thought all features were going out. His manager had heard from the director that only X, Y, and Z were committed. An adjacent team's manager wanted X, Y, and A, but only for some customers. Engineers and release engineers were digging through Slack threads, private channels, and side conversations to reconstruct the decision.
>
> It was a shitty situation. Smart people were everywhere, and the decision had no canonical place to live.
>
> That's why I built verachi.io.
