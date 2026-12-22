import json
import unittest

from typeworld_ime import SCENARIOS, IMEError, assert_ime, get_scenario, replay_ime


class Field:
    def __init__(self, behavior="ok"):
        self.messages = ["previous"]
        self.value = ""
        self.behavior = behavior
        self.enters = 0

    def evaluate(self, source, case):
        self.value = case["updates"][-1]
        if self.behavior == "early":
            self.messages.append(self.value)
        return {**case, "actual": self.value, "changedAt": None}

    def input_value(self):
        return self.value

    def press(self, key):
        self.enters += 1
        if self.behavior == "replace":
            self.messages.clear()
        if self.behavior != "block":
            self.messages.append(self.value)
        if self.behavior == "duplicate":
            self.messages.append(self.value)


class TestCore(unittest.TestCase):
    def test_each_preset_including_decomposed_accents(self):
        for name in SCENARIOS:
            with self.subTest(name=name):
                field = Field()
                sample = json.loads(json.dumps(get_scenario(name)))
                trace = assert_ime(field, sample, lambda: field.messages, settle=lambda: None)
                self.assertEqual(field.enters, 1)
                self.assertEqual(trace["id"], name)
                self.assertEqual(field.messages, ["previous", sample["updates"][-1]])

    def test_copies_and_non_submitting_replay(self):
        field = Field()
        get_scenario("ja-webkit")["updates"].clear()
        self.assertEqual(replay_ime(field, "ja-webkit")["actual"], "日本")
        self.assertEqual(field.enters, 0)

    def test_reject_invalid_cases(self):
        case = get_scenario("ja-webkit")
        for change in [{"confirmKeyCode": 13}, {"expected": "other"}, {"id": "../a"},
                       {"updates": ["😀" * 129, "日本"]}, {"updates": ["a\nb", "日本"]},
                       {"updates": ["", "日本"]}, {"updates": ["日本"] * 101}]:
            with self.assertRaises(ValueError):
                get_scenario({**case, **change})
        with self.assertRaises(ValueError):
            get_scenario("unknown")

    def test_early_send_stops_before_final_enter_and_keeps_history_snapshot(self):
        field = Field("early")
        with self.assertRaises(IMEError) as caught:
            assert_ime(field, "ja-webkit", lambda: field.messages, settle=lambda: None)
        self.assertEqual(field.enters, 0)
        self.assertNotIn("日本", str(caught.exception))
        self.assertEqual(caught.exception.trace["actual"], "日本")

    def test_detect_damaged_history_duplicate_and_blocked_send(self):
        for behavior in ["replace", "duplicate", "block"]:
            with self.subTest(behavior=behavior), self.assertRaisesRegex(IMEError, "exactly once"):
                field = Field(behavior)
                assert_ime(field, "vi-telex", lambda: field.messages, settle=lambda: None)

    def test_change_at_settle_boundary(self):
        field = Field()
        with self.assertRaisesRegex(IMEError, "Draft changed"):
            assert_ime(field, "vi-vni", lambda: field.messages,
                       settle=lambda: setattr(field, "value", "wrong"))
        self.assertEqual(field.enters, 0)

    def test_reader_must_return_strings(self):
        for value in ("oops", [None], 42):
            with self.assertRaises(TypeError):
                assert_ime(Field(), "vi-vni", lambda: value)
