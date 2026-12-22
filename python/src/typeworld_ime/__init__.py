"""Replay a synthetic composition in a Playwright text field."""

from __future__ import annotations

import asyncio
import json
import re
import time
import unicodedata
from collections.abc import Awaitable, Callable, Mapping, Sequence
from importlib.resources import files
from typing import Any

__all__ = [
    "IMEError", "SCENARIOS", "get_scenario", "assert_ime", "assert_ime_async",
    "replay_ime", "replay_ime_async",
]

_DATA = files(__package__)
_SEQUENCE = _DATA.joinpath("_sequence.js").read_text(encoding="utf-8")
_PRESETS = json.loads(_DATA.joinpath("_scenarios.json").read_text(encoding="utf-8"))
SCENARIOS = tuple(_PRESETS)
Case = str | Mapping[str, Any]
Trace = dict[str, Any]


def _nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def _valid_draft(value: Any) -> bool:
    if not isinstance(value, str) or any(c in value for c in "\r\n\x00"):
        return False
    try:
        return 0 < len(value) <= 256 and len(value.encode("utf-16-le")) <= 512
    except UnicodeEncodeError:
        return False


def get_scenario(case: Case) -> dict[str, Any]:
    """Make an independent scenario from a preset ID or builder JSON object."""
    if isinstance(case, str):
        if case not in _PRESETS:
            raise ValueError("Unknown scenario. See SCENARIOS for available IDs.")
        case = _PRESETS[case]
    if not isinstance(case, Mapping):
        raise TypeError("Pass a scenario ID or a mapping.")
    name, updates = case.get("id"), case.get("updates")
    expected, confirm = case.get("expected"), case.get("confirm")
    if not isinstance(name, str) or not re.fullmatch("[a-z][a-z0-9-]{1,47}", name):
        raise ValueError("Invalid scenario ID.")
    if not isinstance(updates, list) or not 1 <= len(updates) <= 100 or not all(map(_valid_draft, updates)):
        raise ValueError("Provide 1 to 100 nonempty, single-line drafts up to 256 UTF-16 units each.")
    if not isinstance(expected, str) or _nfc(expected) != _nfc(updates[-1]):
        raise ValueError("The final draft must match the expected text.")
    if confirm not in ("none", "during", "after"):
        raise ValueError("Choose none, during or after for confirm.")
    data = dict(id=name, updates=updates.copy(), expected=expected, confirm=confirm)
    if "confirmKeyCode" in case:
        code = case["confirmKeyCode"]
        if confirm != "during" or type(code) is not int or code not in (13, 229):
            raise ValueError("Use confirmKeyCode 13 or 229 only during composition.")
        data["confirmKeyCode"] = code
    return data


class IMEError(AssertionError):
    """A failed check. The trace may include draft text, so keep it private."""

    def __init__(self, reason: str, trace: Trace) -> None:
        super().__init__(f"[{trace['id']}] {reason}")
        self.trace = trace


def _snapshot(values: Sequence[str]) -> list[str]:
    if isinstance(values, str) or not isinstance(values, Sequence) or not all(
        isinstance(item, str) for item in values
    ):
        raise TypeError("The message reader must return a sequence of strings.")
    return list(values)


def _before_enter(trace: Trace, draft: str, before: list[str], current: list[str]) -> None:
    if current != before:
        raise IMEError("Message history changed before deliberate Enter", trace)
    if trace["changedAt"]:
        raise IMEError("Text changed during " + trace["changedAt"], trace)
    if _nfc(draft) != _nfc(trace["expected"]):
        raise IMEError("Draft changed before deliberate Enter", trace)


def _after_enter(trace: Trace, before: list[str], after: list[str]) -> None:
    if not after or after[:-1] != before or _nfc(after[-1]) != _nfc(trace["expected"]):
        raise IMEError("Plain Enter must append the expected text exactly once", trace)


def replay_ime(field: Any, case: Case) -> Trace:
    """Simulate composition without the final deliberate Enter."""
    return field.evaluate(_SEQUENCE, get_scenario(case))


async def replay_ime_async(field: Any, case: Case) -> Trace:
    """Async variant of replay_ime."""
    return await field.evaluate(_SEQUENCE, get_scenario(case))


def assert_ime(
    field: Any, case: Case, read_messages: Callable[[], Sequence[str]],
    *, settle: Callable[[], None] | None = None,
) -> Trace:
    """Verify the draft, then press Enter and check one new outgoing message."""
    wait = settle if settle is not None else lambda: time.sleep(0.03)
    sample = get_scenario(case)
    before = _snapshot(read_messages())
    trace = field.evaluate(_SEQUENCE, sample)
    wait()
    _before_enter(trace, field.input_value(), before, _snapshot(read_messages()))
    field.press("Enter")
    wait()
    _after_enter(trace, before, _snapshot(read_messages()))
    return trace


async def assert_ime_async(
    field: Any, case: Case, read_messages: Callable[[], Awaitable[Sequence[str]]],
    *, settle: Callable[[], Awaitable[None]] | None = None,
) -> Trace:
    """Async variant with awaitable reader and optional awaitable settle callback."""
    wait = settle if settle is not None else lambda: asyncio.sleep(0.03)
    sample = get_scenario(case)
    before = _snapshot(await read_messages())
    trace = await field.evaluate(_SEQUENCE, sample)
    await wait()
    _before_enter(trace, await field.input_value(), before, _snapshot(await read_messages()))
    await field.press("Enter")
    await wait()
    _after_enter(trace, before, _snapshot(await read_messages()))
    return trace
