#!/usr/bin/env python3
"""Historical Codex quota-window reconstruction for PR #72 trials A-G.

This is a reproduction helper, NOT a billing ledger or a general quota
allocation engine. It uses collector-selected session IDs to read only
token_count.rate_limits fields from LOCAL Codex rollout JSONL files.

The output deliberately omits transcript text, prompts, commands, session
identifiers, and local paths. Review all output before sharing; timestamps
and usage percentages can still disclose an activity pattern.

Usage:
  python3 scripts/codex_pr72_quota_reconstruct.py --experiment-dir /private/path
  python3 scripts/codex_pr72_quota_reconstruct.py  # if ~/.codex-pr72-ab-dir exists

The A-G collector snapshot filenames are intentionally fixed to preserve
the 2026-10-28 experiment's input mapping. They are NOT production defaults.
"""
from __future__ import annotations

import argparse
import json
import os
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

TRIALS = (
    ("A", "00-before.json", "01-after-old.json"),
    ("B", "01-after-old.json", "02-after-new.json"),
    ("C", "03-before-C.json", "04-after-C.json"),
    ("D", "05-before-D.json", "06-after-D.json"),
    ("E", "07-before-E.json", "08-after-E.json"),
    ("F", "09-before-F.json", "10-after-F.json"),
    ("G", "11-before-G.json", "12-after-G.json"),
)
# An observed 3-4 second drift in resets_at must not automatically become a
# "real reset". 60 seconds is a HISTORICAL HEURISTIC, not a Codex API promise.
RESET_TIMESTAMP_DRIFT_SECONDS = 60


def parse_time(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.astimezone(timezone.utc) if parsed.tzinfo else None
    except ValueError:
        return None


def snapshot_time(snapshot_path: Path) -> datetime | None:
    """Return collector snapshot generation time; missing/naive times are not bounds."""
    with snapshot_path.open(encoding="utf-8") as file:
        report = json.load(file)
    return parse_time(report.get("generated_at"))


def session_ids(snapshot_path: Path) -> set[str]:
    with snapshot_path.open(encoding="utf-8") as file:
        report = json.load(file)
    return {
        str(session["id"])
        for session in report.get("codex", {}).get("sessions", [])
        if isinstance(session, dict) and session.get("id")
    }


def inspect_rollout(
    rollout_path: Path, *,
    start_at: datetime | None = None,
    end_at: datetime | None = None,
) -> list[dict]:
    """Extract only rate-limit metadata from JSONL; do not serialize messages.

    Never return an event payload to the caller: even unrelated token_count
    metadata might contain information not intended for a public report.
    """
    readings: list[dict] = []
    try:
        with rollout_path.open(encoding="utf-8", errors="replace") as file:
            for line in file:
                if '"token_count"' not in line or '"rate_limits"' not in line:
                    continue
                try:
                    event = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if event.get("type") != "event_msg":
                    continue
                payload = event.get("payload")
                if not isinstance(payload, dict) or payload.get("type") != "token_count":
                    continue
                observed_at = parse_time(event.get("timestamp"))
                limits = payload.get("rate_limits")
                if observed_at is None or not isinstance(limits, dict):
                    continue
                # Collector Before/After snapshots fix the historical trial
                # window. A resumed conversation must never extend the trial.
                if start_at is not None and observed_at <= start_at:
                    continue
                if end_at is not None and observed_at > end_at:
                    continue
                for slot in ("primary", "secondary"):
                    window = limits.get(slot)
                    if not isinstance(window, dict):
                        continue
                    try:
                        used = float(window["used_percent"])
                        duration = int(window["window_minutes"])
                        reset = int(window["resets_at"])
                    except (KeyError, ValueError, TypeError):
                        continue
                    if not (0 <= used <= 100 and duration > 0 and reset >= 0):
                        continue
                    readings.append({
                        "at": observed_at.isoformat(timespec="seconds"),
                        "window_minutes": duration,
                        "slot": slot,
                        "used_percent": used,
                        "reset_at_unix": reset,
                    })
    except OSError:
        return []
    return readings


def summarize_window(readings: list[dict]) -> dict:
    """Report observed first/last; detect apparent resets conservatively.

    Multiple sessions may report account-wide snapshots in a different
    order. A negative jump or a scheduled-reset crossing is an ambiguity,
    not authorization to subtract across a reset.
    """
    readings = sorted(readings, key=lambda item: item["at"])
    first, last = readings[0], readings[-1]
    resets = [item["reset_at_unix"] for item in readings]
    start = parse_time(first["at"])
    end = parse_time(last["at"])
    crossed = start is None or end is None or any(
        start.timestamp() <= reset <= end.timestamp() for reset in resets
    )
    material_drop = any(
        current["used_percent"] < previous["used_percent"] - 0.5
        for previous, current in zip(readings, readings[1:])
    )
    reset_drift = max(resets) - min(resets)
    no_reset_detected = (
        not crossed
        and not material_drop
        and reset_drift <= RESET_TIMESTAMP_DRIFT_SECONDS
    )
    return {
        "samples": len(readings),
        "first_at_utc": first["at"],
        "last_at_utc": last["at"],
        "first_used_percent": first["used_percent"],
        "last_used_percent": last["used_percent"],
        "first_reset_at_unix": first["reset_at_unix"],
        "last_reset_at_unix": last["reset_at_unix"],
        "reset_drift_seconds": reset_drift,
        "possible_reset_or_ambiguity": not no_reset_detected,
        "observed_change_pp": (
            round(last["used_percent"] - first["used_percent"], 4)
            if no_reset_detected else None
        ),
    }


def reconstruct(experiment_dir: Path, codex_home: Path) -> dict:
    """Return sanitized, account-level observations for the fixed A-G set."""
    selected: dict[str, str] = {}
    bounds: dict[str, tuple[datetime, datetime]] = {}
    trials: dict[str, dict] = {}
    warnings: list[str] = []
    for name, before, after in TRIALS:
        previous = experiment_dir / before
        current = experiment_dir / after
        if not previous.is_file() or not current.is_file():
            warnings.append(f"{name}: missing collector snapshot")
            continue
        start_at = snapshot_time(previous)
        end_at = snapshot_time(current)
        if start_at is None or end_at is None or start_at >= end_at:
            warnings.append(f"{name}: missing or invalid collector time window; trial skipped")
            continue
        new_ids = session_ids(current) - session_ids(previous)
        bounds[name] = (start_at, end_at)
        trials[name] = {
            "collector_session_count": len(new_ids),
            "window_start_utc": start_at.isoformat(timespec="seconds"),
            "window_end_utc": end_at.isoformat(timespec="seconds"),
            "windows": {},
        }
        if not new_ids:
            warnings.append(f"{name}: no new collector-selected sessions")
        for sid in new_ids:
            if sid in selected:
                warnings.append(f"{name}: session appears in multiple trials")
            selected[sid] = name

    directory = codex_home / "sessions"
    if not directory.is_dir():
        raise ValueError("Codex sessions directory not found")
    # Filename matching is exact UUID suffix, not substring in JSONL text.
    by_trial: dict[str, list[dict]] = defaultdict(list)
    found = {sid: 0 for sid in selected}
    for rollout in directory.rglob("rollout-*.jsonl"):
        sid = next((item for item in selected if rollout.stem.endswith(item)), None)
        if sid is None:
            continue
        found[sid] += 1
        trial_name = selected[sid]
        start_at, end_at = bounds[trial_name]
        by_trial[trial_name].extend(inspect_rollout(
            rollout, start_at=start_at, end_at=end_at
        ))
    if any(count == 0 for count in found.values()):
        warnings.append("Some collector-selected sessions lacked local rollout logs")

    for name, trial in trials.items():
        readings = by_trial[name]
        trial["rate_limit_samples"] = len(readings)
        windows: dict[str, list[dict]] = defaultdict(list)
        for reading in readings:
            # Group by duration, not by primary/secondary assumed meanings.
            windows[f'{reading["window_minutes"]}m'].append(reading)
        trial["windows"] = {
            window: summarize_window(values)
            for window, values in sorted(windows.items())
        }
        if not readings:
            warnings.append(f"{name}: no rate-limit samples available")
    return {
        "purpose": "PR #72 A-G historical quota observations; not account billing",
        "method": "Collector-selected sessions and snapshot generated_at trial bounds; token_count.rate_limits only",
        "caveats": [
            "Trial window is (before.generated_at, after.generated_at]; events outside are excluded.",
            "Missing/invalid snapshot timestamps skip the trial; no unbounded fallback.",
            "First usage sample can be later than work start; this is not an exact pre-execution baseline.",
            "used_percent is account-level and may include other activity.",
            "Integer percent readings hide sub-1pp changes and may be rounded.",
            "Reset detection uses a 60-second drift heuristic, NOT a product contract.",
            "A change flagged as ambiguous requires timeline/manual verification.",
            "Current helper scans sessions/, not archived_sessions/; missing logs warn.",
            "Do not publish raw Codex JSONL or collector snapshots.",
        ],
        "trials": trials,
        "warnings": warnings,
    }


def render_markdown(report: dict) -> str:
    lines = [
        "# PR #72 A-G: Codex quota observation (sanitized)",
        "",
        "Account-wide readings from LOCAL session metadata, **not exact trial cost**.",
        "",
        "| Trial | Window | Samples | First used | Last used | Change (pp) | Flag |",
        "|---|---|---:|---:|---:|---:|---|",
    ]
    for trial_name in (row[0] for row in TRIALS):
        trial = report["trials"].get(trial_name)
        if trial is None:
            lines.append(f"| {trial_name} | missing snapshot | — | — | — | — | — |")
            continue
        for window, record in trial["windows"].items():
            diff = record["observed_change_pp"]
            value = f"{diff:+.2f}" if diff is not None else "—"
            flag = "review reset/ordering" if record["possible_reset_or_ambiguity"] else "none detected"
            lines.append(
                f'| {trial_name} | {window} | {record["samples"]} | '
                f'{record["first_used_percent"]:.2f}% | '
                f'{record["last_used_percent"]:.2f}% | {value} | {flag} |'
            )
    lines.extend([
        "",
        "### Important limits",
        "",
        "- Events outside the Before/After collector snapshot window are excluded.",
        "- Initial usage before the first event can be missing.",
        "- No reset detected is not a product-level guarantee.",
        "- Concurrent account usage must be checked independently.",
        "- Raw logs, IDs, paths, and authentication material were not exported.",
        "",
    ])
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--experiment-dir", type=Path)
    parser.add_argument("--codex-home", type=Path, default=Path(
        os.environ.get("CODEX_HOME", str(Path.home() / ".codex"))
    ))
    args = parser.parse_args()
    experiment_dir = args.experiment_dir
    if experiment_dir is None:
        marker = Path.home() / ".codex-pr72-ab-dir"
        if not marker.is_file():
            parser.error("Use --experiment-dir (or create a local experiment marker)")
        experiment_dir = Path(marker.read_text(encoding="utf-8").strip())
    experiment_dir = experiment_dir.expanduser().resolve()
    codex_home = args.codex_home.expanduser().resolve()
    try:
        report = reconstruct(experiment_dir, codex_home)
    except (ValueError, OSError, json.JSONDecodeError) as exc:
        parser.error(f"Could not reconstruct quota data: {type(exc).__name__}")
    json_path = experiment_dir / "quota-A-G-reconstructed.json"
    md_path = experiment_dir / "quota-A-G-reconstructed.md"
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(render_markdown(report), encoding="utf-8")
    print("Created sanitized output (review locally before sharing):")
    print(json_path)
    print(md_path)
    if report["warnings"]:
        print("Warnings:", "; ".join(report["warnings"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
