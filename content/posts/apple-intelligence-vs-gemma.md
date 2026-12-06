---
title: "Apple Intelligence vs. Gemma 4 on the same lab sheet"
date: 2026-12-06T14:39:00+09:00
draft: false
---

The glucose row below has two legible numbers. The specimen was collected on November 17, when the result was `108 mg/dL`. The lab reissued the report on December 4 and printed `89` in a comparison column for December 1. Apple's on-device model read the specimen date as `2026-11-17`. Then it pulled all six results on the page from the December 1 column, wrote `89` next to glucose, and turned the `70-109` reference range into `109-109`.

![Crop of a fictional report. The specimen date is November 17. The glucose row shows 89 under December 1 and 108 under November 17.](/img/brief-glucose-columns.png)

In Brief, my iPhone app for bringing medical records to a doctor's visit, a blank field is a mild annoyance. A wrong number copied from last month's column is silent data corruption.

This is the first post in a series on running language models on hardware people already carry. I evaluated Apple's system model (`AFM 3 Core Advanced`) against Google's Gemma 4 E2B and E4B across three setups: end-to-end whole-page vision extraction, Brief's production row-review pipeline in an iOS 27 simulator, and two short offline text tasks. Gemma 4 E4B read the most rows when handed the full image. Inside Brief, deterministic table rules still own every number.

## Architecture: isolating the model from the numbers

When a user photographs a lab report in Brief, the extraction pipeline separates deterministic layout parsing from probabilistic classification:

```text
Photo
  -> Apple Vision OCR (text + bounding boxes)
  -> Deterministic table parser (column headers, date match, cell geometry)
  -> Known test catalog
       |-- recognized test  --> review draft (untouched by LLM)
       '-- unrecognized row --> candidate buffer --> on-device LLM (keep / set aside)
                                                       '-- reversible via "Put back"
```

[Apple Vision text recognition](https://developer.apple.com/documentation/vision/recognizing-text-in-images) extracts raw text and coordinates. Brief's table parser locates the current column using headings such as `Current` or `検査結果`, printed column keys, or a column header matching the specimen date. It reads the test name, value, unit, and reference range directly from cell geometry.

The language model never sees pixels and never edits extracted numbers. It only receives candidate rows whose test names missed the catalog. After OCR, a customer ID or fax line can look identical to a lab measurement. The model returns a boolean decision to keep each line or set it aside. If inference fails or times out, every row stays in the draft. If the model drops a real test, the user can restore it with a **Put back** button.

On iOS 27, Brief defaults to [Apple's system model](https://developer.apple.com/documentation/foundationmodels/systemlanguagemodel) when available. Settings also offers optional downloads from [Google's Gemma 4 family](https://gemma.ai/models/gemma-4/model-card/), running text-only quantized weights (`UD-Q2_K_XL`) on `llama.cpp`: 2.19 GB for E2B or 3.22 GB for E4B.

## Evaluation setup and scoring rules

To test whether a vision-capable model could replace the table parser outright, I built a benchmark of 18 fictional pages (nine English, nine Japanese):

- **12 paired lab sheets:** four base reports, each rendered clean, with simulated phone blur and shadow, and with one current result masked under a black bar.
- **2 dense lab sheets:** 22 rows in English and 16 rows in Japanese, pulled from Brief's existing regression fixtures.
- **4 negative controls:** two invoices and two history-only pages that must produce zero rows.

That totals 110 expected rows across 14 lab reports, including four masked rows whose current value must remain an empty string.

The whole-page comparison ran locally on a 48 GiB Apple M4 Pro on macOS 27.2.1. Apple's `FoundationModels` framework ran `AFM 3 Core Advanced` (8,192-token context, vision enabled) with `DynamicGenerationSchema`. Gemma 4 E2B and E4B ran in LM Studio (`0.4.30+2`, Metal `llama.cpp`) using `Q4_K_M` weights (3.43 GB and 5.34 GB) paired with their `BF16` vision encoders (~0.99 GB each) and structured JSON schemas. Every request started a fresh session with greedy decoding (temperature `0`) and a 2,048-token output cap.

Scoring was strict. A row earned credit only on an exact match across all four strings (name, value, unit, and reference range), including decimal places and symbols. A perfect page also required the right document kind and specimen date, with zero missing or extra rows. Truncated or invalid JSON scored zero rows. For latency, I warmed each loaded model on a separate image, stopped other jobs, and took the median of three consecutive runs on the opening glucose sheet.

## Whole-page vision extraction

| Metric (18 pages on M4 Pro) | Apple (`AFM 3`) | Gemma E2B (`Q4_K_M`) | Gemma E4B (`Q4_K_M`) |
| --- | ---: | ---: | ---: |
| Exact rows (out of 110) | 28 | 71 | 79 |
| Perfect lab reports (out of 14) | 0 | 1 | 9 |
| Wrong values copied from another visit | 20 | 24 | 5 |
| Masked values filled in (out of 4) | 2 | 4 | 1 |
| Opening sheet latency, warm median (s) | 4.6 | 21.3 | 16.6 |

Apple was three to four times faster than Gemma, and unusable for end-to-end extraction. It produced zero perfect lab reports and pulled 20 values from the wrong visit column. Gemma E2B returned 71 exact rows, still copied the other visit 24 times, and left the specimen date blank on the opening sheet. Gemma E4B read 9 of 14 lab reports cleanly, including the opening glucose sheet.

Three specific failure modes stood out in the raw logs.

### 1. Silent substitution on masked cells

On the Japanese sheet below, `前回` marks the previous visit, where CRP is `0.12`. Today's cell sits under a black bar.

![Fictional Japanese lab sheet. The CRP row shows 0.12 in the previous-visit column. A black rectangle covers today's result.](/img/brief-covered-crp.png)

Apple and E2B both copied `0.12` into today's result. Across the four masked sheets, E2B filled in every single covered cell with a number from another column. E4B kept the CRP row and left the current value blank.

### 2. Hidden reasoning starving the token budget

One of E4B's largest misses came from token accounting rather than OCR accuracy. On the 22-row dense English sheet, E2B got 21 rows right. E4B hit `maxPredictedTokensReached` at 2,048 tokens mid-JSON, right after the final `CRP` row, and scored zero.

Doubling the output cap to 4,096 tokens and rerunning that page fixed it. E4B stopped at 2,058 tokens (`eosFound`) and returned all 22 rows verbatim. It missed the original budget by 10 tokens. Comparing that run against a no-thinking pass on the same sheet explains why: the 2,431-character JSON payload required 1,131 tokens. Roughly 927 tokens went to internal reasoning under the same `maxTokens` ceiling. The zero stays in the table above because a production client enforcing a 2,048-token cap receives truncated JSON.

The same budget failure broke smaller tasks. When I asked each model to pick the current column heading from a short supplied list under a 48-token cap, Apple returned 12 correct headings out of 18. Both Gemma models spent all 48 tokens before emitting a single character of JSON and scored zero. Raising the cap to 1,024 tokens pushed E2B to 13/18 and E4B to 18/18. Brief handles column selection with layout rules instead.

### 3. The reasoning toggle tradeoff and runtime leaks

I reran all 18 pages at their original limits using a newer LM Studio SDK (`2.1.0`) that exposed `enableThinking: false`. Disabling thinking hurt accuracy immediately. E4B's exact rows fell from 79 to 74, and its wrong-visit substitutions jumped from 5 to 28. E2B dropped from 71 exact rows to 42.

Even with `llm.prediction.reasoning.enableThinking` recorded as `false`, LM Studio still logged reasoning text on 19 of 37 E4B requests and 21 of 37 E2B requests. You cannot rely on a thin token budget if the serving layer leaks hidden reasoning into `maxTokens`.

## Running the same pages inside Brief

Brief's deterministic OCR and layout parser passes the app's existing 16 image and PDF regression fixtures (162 expected rows). I ran the same production import pipeline against the 18 benchmark PNGs in an iOS 27.0 simulator (iPhone 17 Pro on the M4 Pro).

Rules alone extracted 56 of 110 rows verbatim, with 33 extra rows left in the draft. They produced zero wrong-visit substitutions and filled zero masked cells (three stayed blank, one row was omitted). On the opening glucose sheet, Brief extracted the name, unit, and `70-109` range, then left the value blank so the user enters `108`.

I froze those 18 OCR drafts and replayed copies through all three row reviewers (`AFM 3 Core Advanced`, E2B `UD-Q2_K_XL`, and E4B `UD-Q2_K_XL`). Only 28 unrecognized candidate lines across the entire corpus reached the models.

| Brief import on iOS 27 simulator | Rules alone | + Apple | + E2B (`Q2`) | + E4B (`Q2`) |
| --- | ---: | ---: | ---: | ---: |
| Exact rows (out of 110) | 56 | 56 | 56 | 56 |
| Extra rows left in draft | 33 | 23 | 20 | 14 |
| Wrong-visit values | 0 | 0 | 0 | 0 |

Every exact row survived across all three reviewers. Because the scorer pairs rows by test name, mangled OCR names count as extras; E4B's mobile Q2 weights removed 19 of the 33 extra lines cleanly. Limiting the model to binary triage also kept wrong-visit errors at zero, though the flip side holds true: a keep/set-aside classifier cannot repair a blank value that OCR missed.

To stress-test the classifier directly without the test catalog, I ran four six-line batches containing 12 real lab measurements mixed with 12 page-noise lines (fax numbers, order IDs, addresses, page footers) in English and Japanese:

- **Gemma E4B (`Q2`):** kept 12/12 measurements, set aside 12/12 noise lines.
- **Apple (`AFM 3`):** kept 11/12 measurements, set aside 10/12 noise lines.
- **Gemma E2B (`Q2`):** kept 11/12 measurements, set aside 5/12 noise lines.

In one English batch, Apple set aside `Reticulocytes  1.3  %` while keeping `Page  2 of 3`. That single failure is enough reason to keep **Put back** wired into the review UI.

## Two offline text tasks outside Brief

Lab triage is narrow. To see how the same three stacks behave on general offline phone workloads, I added two text-only tasks with six English and six Japanese cases each, a 192-token cap, and greedy decoding:

1. **Calendar draft updates:** extract status, date, time, and location from a short message thread. A confirmed 16:15 booking followed by "Could we do 11:00?" must keep 16:15 until someone agrees.
2. **Multi-note fact lookup:** answer one question across three saved notes and cite the supporting note ID. If note two updates a locker code from `G-137` to `G-731`, the answer requires both `G-731` and that note ID. Four of the 12 lookups have no current answer (missing or withdrawn) and require two empty strings.

The Mac pass used `Q4_K_M` weights in LM Studio with JSON schemas and `enableThinking: false`. The iOS simulator pass used Brief's `UD-Q2_K_XL` weights on `llama.cpp` (CPU in simulator) with a non-thinking chat template and a GBNF JSON grammar fixing the field names while allowing arbitrary string values.

| Exact responses (out of 12) | Apple | Gemma E2B | Gemma E4B |
| --- | ---: | ---: | ---: |
| Appointment, Mac (`Q4`) | 8 | 5 | 6 |
| Note lookup, Mac (`Q4`) | 5 | 0 | 7 |
| Appointment, iOS simulator (`Q2`) | 8 | 4 | 9 |
| Note lookup, iOS simulator (`Q2`) | 5 | 5 | 5 |

Two runtime details mattered more than the parameter gap between `Q4` and `Q2`:

- **Grammar constraints fixed syntax failures.** On the Mac, LM Studio still generated reasoning text on all 12 E2B lookups despite `enableThinking: false`. Every call hit the 192-token limit before completing JSON, scoring 0/12. Switching to the non-thinking template and GBNF grammar in the simulator made all 12 replies parse cleanly for every model. (A preliminary grammar that banned JSON whitespace tripped over punctuation during warm-up and had to be relaxed to allow standard whitespace.)
- **Schema constraints do not teach abstention.** On the simulator, all three models fabricated an answer for all four missing or withdrawn lookup cases instead of returning empty strings. For a missing dock access code, Apple returned `"Dock access code will follow separately."` with source `"N2"`. Accurate summary, bad access code.

## What I will run on an iPhone

For Brief, table geometry stays in charge of the numbers. Dropping a vision model in front of the parser trades deterministic blanks for silent cross-column errors, at 16+ seconds per page on an M4 Pro. Keeping the model scoped to unknown-row review is where E4B pays off: 19 fewer junk lines on the review screen, zero wrong-visit substitutions, and 24/24 on the isolated classifier test.

Whether trimming those extra lines justifies a 3.22 GB on-device download is still an open hardware question. Mac Metal timings and CPU-bound simulator runs cannot tell me how the app feels in a clinic waiting room. Next, I will run E2B on an 8 GB iPhone and both models on a 12 GB iPhone: cold-start latency to the first editable draft, 20 consecutive offline scans measuring peak RSS, iOS thermal state, and seconds per page, plus backgrounding the app mid-scan to verify the draft and source image survive suspension.

The evaluation bundle includes the fictional pages and notes, prompts, answer keys, raw model outputs, and Python scoring scripts to rebuild every table above. [Download the evaluation and reproduce the results](/tools/brief-on-device-eval.zip)
