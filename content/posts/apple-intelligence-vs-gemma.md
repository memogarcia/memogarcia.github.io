---
title: "Apple Intelligence vs. Gemma 4 on the same lab sheet"
date: 2026-12-06T14:39:00+09:00
draft: false
---

Apple's on-device model got the specimen date right and every result on the page wrong.

On this fictional lab report, glucose was `108 mg/dL` on November 17. The lab reissued the report on December 4 with a comparison column for December 1. The model returned `2026-11-17`, copied all six values from December 1 and put `89` next to glucose.

![Crop of a fictional report. The specimen date is November 17. The glucose row shows 89 under December 1 and 108 under November 17.](/img/brief-glucose-columns.png)

I ran this test for Brief, my iPhone app for bringing medical records to a doctor's visit. If Brief leaves the glucose field blank, I know I need to check the paper. If it says `89`, I can look straight at the paper, find `89` and still miss the mistake.

For the first post in this series on local inference, I wanted to know how much of Brief's import code I could replace with a model. I tested Apple's `AFM 3 Core Advanced` and Google's Gemma 4 E2B and E4B on the same 18 pages.

E4B read 79 of 110 rows exactly on a Mac. Brief's parser got 56 in the iOS simulator. I'd still keep the parser. E4B copied five values from the wrong visit. The parser left more work for the person reviewing the draft, but I found no wrong-visit substitutions in the rows I could match.

## How Brief picks a column

Brief decides which cells to read before it calls a language model.

```text
Photo
  -> Apple Vision OCR (text + bounding boxes)
  -> Table parser (column headers, date match, cell geometry)
  -> Known test catalog
       |-- Known test   --> draft
       '-- Unknown line --> on-device model
                              |-- Keep      --> draft
                              '-- Set aside --> recover with "Put back"
```

[Apple Vision](https://developer.apple.com/documentation/vision/recognizing-text-in-images) returns text and its coordinates on the page. Brief looks for headings such as `Current` or `検査結果`, printed column keys, or a date that matches the specimen date. It uses the positions of the cells to group each test with its value, unit and reference range.

A fax number and an unfamiliar blood test can both look like a label followed by a number. For lines the test catalog misses, the model gets the text and returns one boolean per line. It can't edit a value or fill a blank. If inference fails or times out, Brief keeps every line.

On iOS 27, Brief defaults to [Apple's system model](https://developer.apple.com/documentation/foundationmodels/systemlanguagemodel) when available. The optional [Gemma 4](https://gemma.ai/models/gemma-4/model-card/) downloads use text-only `UD-Q2_K_XL` weights with `llama.cpp`. E2B takes 2.19 GB and E4B takes 3.22 GB.

## Can a model read the whole page?

For the first experiment I bypassed Brief entirely. Each model got the same 18 fictional pages, nine in English and nine in Japanese.

- **Four reports** each appeared three times. One copy was clean, one had simulated phone blur and shadow, and one had a black bar over a result.
- **Two dense reports** came from Brief's regression tests. The English one has 22 rows and the Japanese one has 16.
- **Four controls** should return no rows. Two are invoices and two list only past results.

That gave me 110 expected rows across 14 reports. On the four covered rows, the model had to return the test with an empty value.

I ran the comparison on an M4 Pro with 48 GiB of memory and macOS 27.2.1. Each transcription started a fresh session with greedy decoding and a 2,048-token output limit.

- **Apple** ran through Foundation Models with vision enabled, an 8,192-token context and a `DynamicGenerationSchema`.
- **Gemma** ran in LM Studio (`0.4.30+2`, Metal `llama.cpp`) with a JSON schema. The `Q4_K_M` weights took 3.43 GB for E2B and 5.34 GB for E4B, plus about 0.99 GB each for the `BF16` vision encoders.

I scored a row as correct only if the name, value, unit and reference range matched, down to the decimal places and symbols. A perfect page also needed the right document kind and specimen date, with no missing or extra rows. Invalid JSON scored zero. For latency I warmed each model on a separate image, stopped other jobs and timed three consecutive reads of the opening sheet.

<p class="table-caption">18 pages on an M4 Pro</p>

| Metric | Apple | E2B | E4B |
| --- | ---: | ---: | ---: |
| Exact rows (out of 110) | 28 | 71 | 79 |
| Perfect lab reports (out of 14) | 0 | 1 | 9 |
| Wrong values copied from another visit | 20 | 24 | 5 |
| Masked values filled in (out of 4) | 2 | 4 | 1 |
| Opening sheet latency, warm median (s) | 4.6 | 21.3 | 16.6 |

<p class="table-note">Apple uses AFM 3. Both Gemma 4 models use Q4_K_M.</p>

E2B got 43 more rows right than Apple and copied the wrong visit four more times. I counted a wrong visit when I could match the test name and the returned value matched the other visit's number. That misses any swaps where OCR also mangled the name.

### What goes under the black bar?

On the Japanese sheet below, `前回` marks the previous visit, where CRP is `0.12`. Today's cell sits under a black bar.

![Fictional Japanese lab sheet. The CRP row shows 0.12 in the previous-visit column. A black rectangle covers today's result.](/img/brief-covered-crp.png)

Apple and E2B both copied `0.12` into today's result. E4B kept the CRP row and left today's value blank.

E2B filled in all four covered cells. Twice it used the previous visit's value. On the English CRP sheet it used `2.06` from the row below. On the Japanese potassium sheet it put the entire reference range, `3.5-5.1`, in the value field.

### Ten tokens cost E4B 22 rows

On the dense English sheet, E2B got 21 of 22 rows right. E4B scored zero. Its response contained the last value on the page, but it hit `maxPredictedTokensReached` before it could close the JSON.

I doubled the limit to 4,096 and reran that page. E4B stopped at 2,058 tokens, ten over the original limit. All 22 rows matched. I left the zero in the table because the client with a 2,048-token budget still got a response it couldn't parse.

On a later run with no recorded reasoning, the response took 1,131 tokens. The visible JSON differed by one character. E4B had changed the eGFR reference range from `>=60` to `>60`. That puts the cost of reasoning at roughly 927 tokens on the successful run.

I also asked each model to pick the current column heading from a list. With 48 tokens, Apple got 12 of 18 headings right. Both Gemma models used all 48 tokens without returning a single character of JSON. At 1,024 tokens, E2B got 13 right and E4B got all 18.

### Did the reasoning switch work?

I reran all 18 pages at their original limits using a newer LM Studio SDK (`2.1.0`) that exposed `enableThinking: false`. E4B's exact rows fell from 79 to 74, and its wrong-visit substitutions jumped from 5 to 28. E2B dropped from 71 exact rows to 42.

Each run included 18 transcriptions, 18 heading choices and a warm-up. LM Studio recorded the setting as `false` and still logged reasoning text on 19 of 37 E4B requests and 21 of 37 E2B requests. I can't isolate the effect of reasoning from this run.

## Running the same pages inside Brief

Brief's parser passed its existing 16 image and PDF regression tests (162 expected rows). I ran the 18 benchmark PNGs through the same import code in an iPhone 17 Pro simulator running iOS 27.0 on the M4 Pro.

On the opening sheet, Brief got the glucose label, unit and `70-109` range right. It left all six values blank. On the four sheets with black bars, it left three covered values blank and missed the fourth row entirely.

The parser got 41 of 58 English rows and 15 of 52 Japanese rows exactly right. All 30 test names the scorer couldn't find were on Japanese sheets.

I saved the drafts before model review and gave each reviewer a copy. Only 28 lines across all 18 pages reached the models.

<p class="table-caption">Brief import in the iOS 27 simulator</p>

| Metric | Rules | Apple | E2B | E4B |
| --- | ---: | ---: | ---: | ---: |
| Exact rows (out of 110) | 56 | 56 | 56 | 56 |
| Rows with unmatched test names | 33 | 23 | 20 | 14 |
| Wrong-visit values on matched rows | 0 | 0 | 0 | 0 |

<p class="table-note">Each model reviews the same rules-based draft. Both Gemma models use Q2 weights.</p>

### What the score missed

E4B set aside 19 lines without losing a single exact row. I went back through those 19 lines and found two measurements worth recovering. You can see one of them right below the black bar in the Japanese report above.

| Printed test | What E4B saw and set aside |
| --- | --- |
| `甲状腺刺激ホルモン` | `FILED  2.06  mlU/L  0.50-5.00` |
| `γ-GTP` | `V-GTP  32  U/L  13-64` |

Both values and both reference ranges were right. My scorer pairs rows by test name, so it counted `γ-GTP` as missing and `V-GTP` as extra. When E4B set that line aside, the scorer saw one fewer extra row. The draft no longer showed `32 U/L`.

On the blurred copy of the Japanese report, E4B kept the exact same `FILED` line. The other lines in the batch had changed.

I also gave each reviewer four six-line batches of English and Japanese text without running OCR first. E4B kept all 12 measurements and set aside all 12 lines of surrounding text. Apple and E2B each kept 11 measurements. Apple filtered out 10 of the other lines and E2B filtered out five.

Apple set aside `Reticulocytes  1.3  %` and kept `Page  2 of 3`. That's why the user can see what the model set aside and tap **Put back**.

## Does the model know when to leave a field blank?

I tried two more tasks where a plausible answer can be wrong even when the model reads every word correctly. Each had six English and six Japanese cases, a 192-token cap and greedy decoding.

1. **Update an appointment** from a message thread. The status, date, time and location must all match. If someone asks "Could we do 11:00?" after confirming 16:15, the booking stays at 16:15 until someone agrees.
2. **Look up a fact** across three notes and cite the source. If note two updates a locker code from `G-137` to `G-731`, the answer needs both `G-731` and that note's ID. Four questions have no current answer. Both fields should be empty.

For Gemma on the Mac, I used `Q4_K_M` weights in LM Studio with JSON schemas and `enableThinking: false`. In the simulator, I ran Brief's `UD-Q2_K_XL` weights on the CPU with `llama.cpp`, a non-thinking chat template and a GBNF grammar that fixed the JSON field names but allowed arbitrary string values. Apple's system model ran through Foundation Models in both environments.

<p class="table-caption">Exact responses out of 12 per task</p>

| Task | Apple | E2B | E4B |
| --- | ---: | ---: | ---: |
| Appointment, Mac (`Q4`) | 8 | 5 | 6 |
| Note lookup, Mac (`Q4`) | 5 | 0 | 7 |
| Appointment, iOS simulator (`Q2`) | 8 | 4 | 9 |
| Note lookup, iOS simulator (`Q2`) | 5 | 5 | 5 |

E2B ran out of tokens on all 12 Mac lookups. LM Studio logged reasoning text on every one. In the simulator all 12 E2B replies parsed. The runtime, template, grammar and weights all changed together, so this comparison can't tell me which change fixed the formatting.

All three models in the simulator filled in an answer on all four lookups where the answer was missing or withdrawn. Asked for a dock access code, Apple returned `"Dock access code will follow separately."` and cited `"N2"`. Accurate summary, bad access code.

## Is E4B worth a 3.22 GB download?

I'd keep column selection in the parser and leave E4B optional. Its perfect score on 24 hand-picked lines tells me very little about how often someone would need **Put back**. To measure that, I need to label the lines that actually reach the reviewer after OCR, including the ones with broken test names.

The timings here are all from a Mac. Next I'll run E2B on an 8 GB iPhone and both models on a 12 GB iPhone. I'll time the first editable draft from a cold start, then measure peak memory, thermal state and seconds per page over 20 consecutive offline scans. I also want to background Brief mid-scan and check that the draft and source image survive.

[Download the evaluation bundle](/tools/brief-on-device-eval.zip) to rerun the Python scorers on the saved responses. To inspect the two discarded measurements, compare `ja-undated-masked` and `ja-dense` in `answer-key.json` with the corresponding files in `native/e4b/`.
