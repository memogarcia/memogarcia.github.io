"""Run an isolated LM Studio development session against one named local instance."""

import argparse
import json
import os
import shutil
import signal
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPOS = {
    "gemma-e2b": "gemma-4-E2B-it-GGUF",
    "gemma-e4b": "gemma-4-E4B-it-GGUF",
}
PROFILES = {
    "primary": ("", "requests.json"),
    "layout-budget": ("budget-", "layout-budget-requests.json"),
    "dense-budget": ("dense-", "dense-budget-requests.json"),
    "thinking-off": ("off-", "thinking-off-requests.json"),
    "text": ("text-", "text-requests.json"),
    "timing": ("timing-", "timing-requests.json"),
}


def run(model, profile):
    instance = "brief-lab-" + model
    out = ROOT / "raw" / model
    out.mkdir(parents=True, exist_ok=True)
    prefix, request_file = PROFILES[profile]
    thinking_off = profile in ("text", "thinking-off")
    sdk_version = "2.1.0" if thinking_off else "1.5.0"
    if (out / (prefix + "completed.json")).exists():
        return
    library = json.loads(subprocess.check_output(["lms", "ls", "--json"]))
    matches = [
        m
        for m in library
        if REPOS[model].lower() in m["path"].lower()
        and m["path"].lower().endswith("q4_k_m.gguf")
        and m.get("deviceIdentifier") is None
    ]
    if len(matches) != 1:
        raise RuntimeError(f"Expected one indexed local GGUF for {model} (found {len(matches)})")
    loaded = json.loads(subprocess.check_output(["lms", "ps", "--json"]))
    if any(m.get("identifier") == instance for m in loaded):
        raise RuntimeError(f"Benchmark identifier already in use: {instance}")
    with (out / (prefix + "load.log")).open("w") as log:
        subprocess.run(
            [
                "lms",
                "load",
                matches[0]["modelKey"],
                "--identifier",
                instance,
                "--context-length",
                "8192",
                "--gpu",
                "max",
                "--parallel",
                "1",
                "-y",
            ],
            stdout=log,
            stderr=subprocess.STDOUT,
            check=True,
        )
    try:
        with tempfile.TemporaryDirectory(prefix="brief-lab-lms-") as working:
            project = Path(working)
            (project / "src").mkdir()
            (project / "manifest.json").write_text(
                json.dumps(
                    dict(
                        type="plugin",
                        runner="node",
                        owner="brief-lab",
                        name="paper-evaluation",
                        revision=1,
                    )
                )
            )
            (project / "package.json").write_text(
                json.dumps(
                    {
                        "name": "brief-lab-eval",
                        "version": "1.0.0",
                        "dependencies": {"@lmstudio/sdk": sdk_version},
                    }
                )
            )
            bundled = (
                Path.home() / ".lmstudio/extensions/plugins/lmstudio/js-code-sandbox/node_modules"
            )
            sdk_manifest = bundled / "@lmstudio/sdk/package.json"
            if (
                sdk_manifest.is_file()
                and json.loads(sdk_manifest.read_text())["version"] == sdk_version
            ):
                (project / "node_modules").symlink_to(bundled)
            else:
                subprocess.run(
                    ["npm", "install", "--ignore-scripts", "--no-audit", "--no-fund"],
                    cwd=project,
                    check=True,
                )
            shutil.copy(ROOT / "tools/lmstudio.ts", project / "src/index.ts")
            (project / "src/run-configuration.json").write_text(
                json.dumps(
                    dict(
                        root=str(ROOT),
                        model=model,
                        instance=instance,
                        expectedPath=matches[0]["path"],
                        prefix=prefix,
                        requests=request_file,
                        thinkingOff=thinking_off,
                    )
                )
            )
            error_file = out / (prefix + "run-error.json")
            if error_file.exists():
                error_file.rename(out / f"prior-run-error-{int(time.time())}.json")
            with (out / (prefix + "session.log")).open("a") as log:
                proc = subprocess.Popen(
                    ["lms", "dev", "--no-notify"],
                    cwd=project,
                    stdout=log,
                    stderr=subprocess.STDOUT,
                    start_new_session=True,
                )
                try:
                    last_count, last_progress = -1, time.monotonic()
                    while not (out / (prefix + "completed.json")).exists():
                        if error_file.exists():
                            raise RuntimeError(error_file.read_text())
                        if proc.poll() is not None:
                            raise RuntimeError(f"LM Studio session exited: {proc.returncode}")
                        count = len(list(out.glob("*.json")))
                        if count != last_count:
                            last_count, last_progress = count, time.monotonic()
                        if time.monotonic() - last_progress > 300:
                            raise TimeoutError(
                                f"No LM Studio progress for 300 s; see {out / 'session.log'}"
                            )
                        time.sleep(1)
                finally:
                    if proc.poll() is None:
                        os.killpg(proc.pid, signal.SIGINT)
                        try:
                            proc.wait(timeout=10)
                        except subprocess.TimeoutExpired:
                            os.killpg(proc.pid, signal.SIGTERM)
                            proc.wait(timeout=10)
    finally:
        subprocess.run(["lms", "unload", instance], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    profile = parser.add_mutually_exclusive_group()
    for name in ("layout-budget", "dense-budget", "thinking-off", "text", "timing"):
        profile.add_argument("--" + name, dest="profile", action="store_const", const=name)
    parser.set_defaults(profile="primary")
    parser.add_argument("models", nargs="+", choices=REPOS)
    args = parser.parse_args()
    for selected in args.models:
        run(selected, args.profile)
