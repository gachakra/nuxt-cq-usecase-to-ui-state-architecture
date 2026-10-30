#!/usr/bin/env python3
"""A-G document-reference audit (v2, local only; best effort, not proof of comprehension).

Usage:
  python3 codex_pr72_document_read_trace.py \
    --snapshots 00-12_a-g.zip --output a-g-document-read-trace-v2.json

Reads local ~/.codex/sessions and archived_sessions. Output does not contain
prompt text, response text, commands, session IDs, credentials, or local paths.
Document paths and event times remain, so inspect the report before sharing.
"""
from __future__ import annotations

import argparse
import json
import re
import zipfile
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

TRIALS = (
    ('A', '00-before.json', '01-after-old.json'),
    ('B', '01-after-old.json', '02-after-new.json'),
    ('C', '03-before-C.json', '04-after-C.json'),
    ('D', '05-before-D.json', '06-after-D.json'),
    ('E', '07-before-E.json', '08-after-E.json'),
    ('F', '09-before-F.json', '10-after-F.json'),
    ('G', '11-before-G.json', '12-after-G.json'),
)
DOCUMENT = re.compile(
    r'(?<![A-Za-z0-9_.-])(?:docs/[\w./-]+\.(?:md|txt)'
    r'|\.codex/agents/[\w.-]+\.toml|(?:AGENTS|DESIGN|README)\.md)(?![\w.-])', re.I
)
READ_OP = re.compile(r'\b(?:cat|sed|head|tail|awk|bat|less|Get-Content|read_file|fetch_file|open_file)\b', re.I)
SEARCH_OP = re.compile(r'\b(?:rg|grep|find|ls|git\s+grep|search|glob)\b', re.I)
RANGE = re.compile(r'\bsed\s+-n\s+[\'\"]?(\d{1,6})(?:,|\s*[-:]\s*)(\d{1,6})p?', re.I)
TRUNCATED = re.compile(r'(?:output truncated|warning: truncated|original token count|tokens truncated)', re.I)
FAIL = re.compile(r'(?:process exited with code [1-9]\d*|exit code [1-9]\d*|permission denied|file not found|no such file|tool error)', re.I)


def parse_time(value: object) -> datetime | None:
    """Require an offset-aware timestamp for immutable trial-window filtering."""
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        return parsed.astimezone(timezone.utc) if parsed.tzinfo else None
    except ValueError:
        return None


def trial_windows(z: zipfile.ZipFile) -> dict[str, tuple[datetime, datetime] | None]:
    """Use collector capture times, never token-event times, to bound a trial."""
    result = {}
    for trial, before, after in TRIALS:
        try:
            before_at = parse_time(json.loads(z.read(before)).get('generated_at'))
            after_at = parse_time(json.loads(z.read(after)).get('generated_at'))
        except (KeyError, ValueError, TypeError):
            before_at = after_at = None
        result[trial] = (
            (before_at, after_at)
            if before_at is not None and after_at is not None and before_at < after_at
            else None
        )
    return result


def get_trials(z: zipfile.ZipFile) -> dict[str, list[dict]]:
    result = {}
    for trial, before, after in TRIALS:
        prev = {s.get('id') for s in json.loads(z.read(before))['codex']['sessions']}
        selected = [s for s in json.loads(z.read(after))['codex']['sessions']
                    if s.get('id') and s['id'] not in prev]
        selected.sort(key=lambda s: (s.get('kind') != 'root', s.get('first_usage_at') or ''))
        result[trial] = selected
    return result


def command_text(payload: dict) -> str:
    raw = payload.get('arguments', payload.get('input', ''))
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except (ValueError, TypeError):
            return raw
    if isinstance(raw, dict):
        for key in ('cmd', 'command', 'script', 'source', 'code', 'input'):
            val = raw.get(key)
            if isinstance(val, str):
                return val
            if isinstance(val, list):
                return ' '.join(str(x) for x in val)
    return raw if isinstance(raw, str) else ''


def result_text(data: object, depth: int = 0) -> str:
    """Parse common text-bearing output envelopes without serializing arbitrary metadata."""
    if depth > 6:
        return ''
    if isinstance(data, str):
        return data
    if isinstance(data, list):
        return '\n'.join(x for item in data if (x := result_text(item, depth+1)))
    if isinstance(data, dict):
        pieces = []
        for k in ('output', 'content', 'text', 'stdout', 'stderr', 'combined_output',
                  'aggregated_output', 'message', 'result'):
            if k in data:
                text = result_text(data[k], depth+1)
                if text:
                    pieces.append(text)
        return '\n'.join(pieces)
    return ''


def fingerprint(e: dict) -> tuple:
    return (tuple(e['documents']), e['classification'], e.get('requested_range_hint'))


def read_trace(
    file: Path, trial: str, label: str, *,
    start_at: datetime | None = None,
    end_at: datetime | None = None,
) -> tuple[list[dict], int]:
    events = []
    calls = {}
    invalid = 0
    history_start = None
    with file.open(encoding='utf-8', errors='replace') as stream:
        for line_number, line in enumerate(stream, 1):
            if not line.strip():
                continue
            try:
                obj = json.loads(line)
            except (ValueError, TypeError):
                invalid += 1
                continue
            payload = obj.get('payload') or {}
            if not isinstance(payload, dict):
                continue
            if obj.get('type') == 'session_meta' and history_start is None:
                index = payload.get('subagent_history_start_ordinal')
                if isinstance(index, int) and index >= 0:
                    history_start = index
            typ = payload.get('type')
            if obj.get('type') == 'response_item' and (start_at is not None or end_at is not None):
                at = parse_time(obj.get('timestamp'))
                # Undated events cannot be proved within the trial; skip them.
                # This also excludes late tool results from resumed sessions.
                if at is None or (start_at is not None and at <= start_at) or (
                    end_at is not None and at > end_at
                ):
                    continue
            if obj.get('type') == 'response_item' and typ in ('function_call', 'custom_tool_call'):
                cmd = command_text(payload)
                docs = sorted(set(x.group().strip('\"\'`),;') for x in DOCUMENT.finditer(cmd)))
                if not docs:
                    continue
                tool = str(payload.get('name') or 'unknown')
                if READ_OP.search(cmd) or any(t in tool for t in ('read','fetch_file','open')):
                    cls = 'possible-read'
                elif SEARCH_OP.search(cmd) or any(t in tool for t in ('search','find','grep')):
                    cls = 'search/partial'
                else:
                    cls = 'path-mentioned; unverified'
                ev = dict(trial=trial,session=label,timestamp=str(obj.get('timestamp') or ''),
                          event_line=line_number,tool=tool,documents=docs,classification=cls,
                          result_observed=False,result_text_available=False,
                          result_character_count=None,result_truncated=None,
                          result_error_possible=None)
                ordinal = obj.get('ordinal')
                if isinstance(ordinal, int) and history_start is not None:
                    ev['inherited_by_ordinal'] = ordinal < history_start
                rng = RANGE.search(cmd)
                if rng:
                    ev['requested_range_hint'] = f'{rng.group(1)}-{rng.group(2)}'
                events.append(ev)
                if isinstance(payload.get('call_id'), str):
                    calls[payload['call_id']] = ev
            elif obj.get('type') == 'response_item' and typ in ('function_call_output', 'custom_tool_call_output'):
                call_id = payload.get('call_id')
                if not isinstance(call_id, str) or call_id not in calls:
                    continue
                ev = calls.pop(call_id)
                output = payload.get('output', payload.get('content', ''))
                content = result_text(output)
                ev['result_observed'] = True
                ev['result_text_available'] = bool(content)
                ev['result_character_count'] = len(content)
                # These are only heuristic indicators, not verified command exit status.
                ev['result_truncated'] = bool(TRUNCATED.search(content)) if content else None
                ev['result_error_possible'] = bool(FAIL.search(content)) if content else None
    return events, invalid


def main() -> None:
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--snapshots', type=Path, required=True)
    cli.add_argument('--codex-home', type=Path, default=Path.home()/'.codex')
    cli.add_argument('--output', type=Path, required=True)
    args = cli.parse_args()
    with zipfile.ZipFile(args.snapshots) as z:
        trials = get_trials(z)
        windows = trial_windows(z)
    warnings = [f'{trial}: missing/invalid snapshot time window; trial skipped'
                for trial, bounds in windows.items() if bounds is None]
    # No unbounded fallback: missing boundaries make the trial unreportable.
    eligible = {trial: sessions for trial, sessions in trials.items()
                if windows[trial] is not None}
    wanted = {s['id']: (t, f'{t}-root' if s.get('kind') == 'root' else f'{t}-child{i}')
              for t, ss in eligible.items() for i, s in enumerate(ss)}
    found = {}
    for folder in ('sessions','archived_sessions'):
        root = args.codex_home / folder
        if not root.is_dir():
            continue
        for file in root.rglob('rollout-*.jsonl'):
            for sid in wanted:
                if file.stem.endswith('-'+sid) or file.stem == 'rollout-'+sid:
                    found.setdefault(sid,file)
                    break
    events = []
    counts = {}
    missing = Counter()
    invalid = 0
    for trial, ss in trials.items():
        bounds = windows[trial]
        counts[trial] = dict(selected_sessions=len(ss),found_logs=0,candidate_events=0,
                             probable_inherited_prefix_events=0,
                             window_valid=bounds is not None)
        if bounds is None:
            continue
        start_at, end_at = bounds
        for session in ss:
            sid=session['id']
            if sid not in found:
                missing[trial] += 1
                continue
            counts[trial]['found_logs']+=1
            rows,bad=read_trace(
                found[sid],trial,wanted[sid][1],
                start_at=start_at,end_at=end_at
            )
            invalid += bad
            counts[trial]['candidate_events']+=len(rows)
            events.extend(rows)
        root_events=[e for e in events if e['trial']==trial and e['session']==trial+'-root']
        for session in ss:
            sid=session['id']
            label=wanted[sid][1]
            if label == trial+'-root':
                continue
            child=[e for e in events if e['trial']==trial and e['session']==label]
            for x,y in zip(root_events,child):
                if fingerprint(x)==fingerprint(y) and x['timestamp'] < y['timestamp']:
                    y['probable_inherited_prefix'] = True
                    counts[trial]['probable_inherited_prefix_events'] += 1
                else:
                    break
    events.sort(key=lambda e:(e['trial'],e['timestamp'],e['session'],e['event_line']))
    report={
        'purpose':'A-G document access candidates; no reading/comprehension guarantee',
        'scope':'Local read-only parsing of known trial sessions',
        'limitations':[
            'Tool call paths are candidates. Results prove neither full delivery nor comprehension.',
            'Non-string output envelopes are supported, but future schemas and tool types may be missed.',
            'Command line range hints are not per-file in multi-file commands.',
            'Probable inherited prefixes are heuristic; ordinal-based inherited markers are stronger if present.',
            'No commands, result texts, prompts, raw session IDs, or absolute local paths are emitted.',
            'Events across concurrently running sessions do not establish a causal order.',
            'Root initial instruction injection needs independent evidence.',
            'Result text can contain truncation banners; no lack of banner proves complete reception.',
            'Trial events are bounded by (before.generated_at, after.generated_at].',
            'Undated tool events and invalid collector windows are excluded, not counted.',
            'Logs resumed after the capture window cannot extend historical results.',
        ],
        'trials':counts,'missing_sessions_by_trial':dict(missing),
        'invalid_jsonl_lines':invalid,'warnings':warnings,'events':events,
    }
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    try:
        args.output.chmod(0o600)
    except OSError:
        pass
    print('Selected sessions:',sum(len(v) for v in trials.values()))
    if warnings:
        print('Warnings:', '; '.join(warnings))
    print('Found:',len(found),'Missing:',sum(missing.values()))
    print('Document candidates:',len(events))
    print('Result text available:',sum(e['result_text_available'] for e in events))
    print('Probable inherited-prefix events:',sum(v['probable_inherited_prefix_events'] for v in counts.values()))
    print('Saved:',args.output)

if __name__=='__main__':
    main()