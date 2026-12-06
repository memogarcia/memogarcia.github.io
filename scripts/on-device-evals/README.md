# Apple Intelligence and Gemma 4 in Brief

This is the first study in the on-device LLM series. The ZIP contains the fictional inputs, answer keys, model-visible prompts, per-request responses, fixture-level app outputs, runtime and weight identifiers, and scorers. All the published scores can be rebuilt with Python 3.11 or later. The model weights are separate downloads.

## Rebuild the published scores

Extract the evidence ZIP and run these commands in its top-level directory.

```sh
python3 tools/test_score.py
python3 tools/grade_series.py
python3 tools/score.py afm-advanced gemma-e2b gemma-e4b
python3 tools/score_dense.py afm-advanced gemma-e2b gemma-e4b
python3 tools/score_off.py
```

The main output is `series-scores.json`. Open `series-pages.csv` for one grade per page, `series-rows.csv` for individual fields, and `series-text.csv` for each short task with its target and actual answer. `row-audit.csv` includes the extra rows each desktop model returned. `dense-diagnostic.json` holds the larger-output-budget follow-up. The original responses, including incomplete answers, are under `raw/`. The simulator reader outputs are under `native/`.

## Run new inference

From the extracted study, run `python3 tools/new_run.py ../brief-rerun`. From a checkout of the blog, use `python3 scripts/on-device-evals/new_run.py output/brief-rerun`. Both make a fresh directory containing the frozen inputs and runners. Run the commands below **inside that new directory**. The reference environment in `environment.json` identifies the original setup. Record the environment of your rerun alongside it.

The Apple image runner needs an Apple Intelligence Mac with vision available, macOS 27 and Xcode 27. Its model probe records the variant selected by the OS. The Apple text runner uses the same on-device Foundation Models API.

```sh
xcrun swiftc -O -target arm64-apple-macos27.0 -parse-as-library tools/AppleReader.swift -o apple-reader
xcrun swiftc -O -target arm64-apple-macos27.0 -parse-as-library tools/AppleTextReader.swift -o apple-text-reader
./apple-reader "$PWD"
./apple-text-reader "$PWD"
./apple-reader "$PWD" --layout-budget
./apple-reader "$PWD" --dense-budget
./apple-reader "$PWD" --timing
```

For Gemma, install LM Studio with its `lms` CLI, Node and npm. Put the Q4_K_M weights and BF16 image encoder from each pinned revision in its model library. The runner checks the loaded file and that the model advertises vision. It opens an isolated local LM Studio session per model. It can fetch the pinned SDK into a temporary directory. Inference itself is local. [Desktop E2B files](https://huggingface.co/lmstudio-community/gemma-4-E2B-it-GGUF/tree/eed445ccfb8aef2e279df1a97e133baf06e443b4) and [desktop E4B files](https://huggingface.co/lmstudio-community/gemma-4-E4B-it-GGUF/tree/99210a71094c6aa8559f764e0cadedd7d89de94d)

```sh
python3 tools/desktop.py gemma-e2b gemma-e4b
python3 tools/desktop.py --text gemma-e2b gemma-e4b
python3 tools/desktop.py --layout-budget gemma-e2b gemma-e4b
python3 tools/desktop.py --dense-budget gemma-e2b gemma-e4b
python3 tools/desktop.py --thinking-off gemma-e2b gemma-e4b
python3 tools/desktop.py --timing gemma-e2b gemma-e4b
```

Run the timing passes with the other study jobs stopped. Each pass warms the model on a separate image, then sends the same clean English sheet three times with fresh conversations. It reports wall time for a completed response on a loaded model. The ordinary image and text pass timings in the raw records are diagnostic. They include time on a shared development Mac. No energy meter was attached. To score only the Mac rerun, use `python3 tools/grade_series.py --mac-only`.

## Repeat the Brief iOS reader check

The Mac tests are standalone. Replaying the iOS runs requires a checkout of Brief and its MagneticIntelligence dependency. `environment.json` records the reader file hashes, model filenames and weight checksums. The simulator uses the UD-Q2_K_XL text file from each mobile revision. [Mobile E2B files](https://huggingface.co/unsloth/gemma-4-E2B-it-qat-mobile-GGUF/tree/46af839dc23aceb4b965ab640dae7fc1bea39bba) and [mobile E4B files](https://huggingface.co/unsloth/gemma-4-E4B-it-qat-mobile-GGUF/tree/6a6e7121b977cefd85daa8fbc538fa485e7e8b1b)

1. In a scratch copy of Brief, put `tools/SeriesImportTests.swift` and `tools/AppleTextReader.swift` in `apps/ios/tests/Unit/`. Prepare the product's llama.cpp XCFramework as usual.
2. In that copy's `apps/ios`, run `xcodebuild -project Brief.xcodeproj -scheme Brief -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -derivedDataPath "$BUILD_DIR" CODE_SIGNING_ALLOWED=NO build-for-testing`.
3. From the study directory run the following, passing the actual paths to the compiled test plan and each model directory. Each directory must contain the catalog filename.

```sh
python3 tools/run_native.py --simulator "$SIMULATOR_ID" --xctestrun "$TEST_PLAN" \
  --e2b-dir "$E2B_DIR" --e4b-dir "$E4B_DIR"
```

The test runs Brief's OCR reader once on each of the 18 PNGs, then passes copies of those exact drafts through the product's Apple and Gemma row-review methods. It records each model's actual keep/set-aside votes, or the absence of a decision. Only the test adapter derives a document kind from whether the draft has rows. The app does not produce the desktop experiment's JSON schema. The separate 16-fixture XCTest exercises the app's retained image/PDF regression suite with model review disabled. Its assertions also check printed flags and PDF reader selection.

The native XCTest also runs the 24 short text cases with Apple's system model inside Brief. These and the scored row-review pass both reported AFM 3 Core Advanced. An earlier row-review run reported AFM 3 Core at startup. Repeating it with probes at startup, after the availability check and after inference reported Core Advanced at all three points. Both runs produced the same 18 import outputs and all four sets of row votes.

Run `sh tools/run_mobile.sh` in the study directory with `BRIEF_WORKSPACE`, `SIMULATOR_ID`, `E2B_DIR` and `E4B_DIR` set to the scratch workspace, simulator and two model directories. This runs the same 24 short text cases through the mobile Q2 weights. Raw replies for all three are in `mobile/`. For Gemma this adapter uses Brief's non-thinking chat template and a JSON grammar with the requested keys, optional conventional whitespace and unrestricted text values. A preliminary compact grammar produced punctuation in the easy warm-up. Its replies are excluded from the scored run. The simulator uses the Mac's hardware and runs the mobile Gemma runtime on the CPU.

## Scoring

- **Whole-page reading.** Each exact row is a match on four strings after trimming surrounding whitespace and composing Unicode. Decimal places, unit glyphs and range punctuation matter. Matching ignores row order and respects duplicates. A perfect page also matches kind and date with no missing or extra rows. Invalid responses score zero. Wrong-visit counts use recognizable row names and equality to the supplied comparison value. The four masked rows are tracked as blank, filled, or missing.
- **Column headings.** One bounded choice from the supplied headings, or `?`. All 18 cases get the same 48-token cap and a separately scored 1,024-token pass. This is the earlier heading task. The current app uses layout rules for columns.
- **Direct row review.** Four six-line batches contain 12 measurement lines and 12 lines of surrounding page text. The inputs and binary labels are in separate files. A missing response is recorded as undecided. It does not earn correct classifications.
- **Short tasks.** Twelve appointments and twelve saved-note questions, each with six English and six Japanese questions. Two saved-note cases also contain evidence in the other language. An appointment must match status, date, time and place. A lookup must match both the exact answer and supporting note ID. A missing or withdrawn answer requires two empty strings. The text tests use a 192-token cap, schema-constrained strings, and greedy decoding or temperature zero. LM Studio recorded the requested thinking switch as false. Its per-call statistics still reported reasoning on some prompts. The CSV records each stop reason and reasoning character count when the runtime supplies them.

Each run excludes warm-ups and repeats from its primary accuracy totals. Twelve of the 18 images came from four base reports with matched perturbations. The two dense pages come from Brief's synthetic regression fixtures. These are small, deliberately constructed tests.
