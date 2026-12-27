from __future__ import annotations

import importlib.util
import math
import subprocess
import sys
import unittest
from decimal import Decimal, getcontext
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle as lab  # noqa: E402
import run_game  # noqa: E402
from run_game import GameStopped, Runner  # noqa: E402

SOLUTION = (ROOT / "solutions" / "eve_recovery.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "recover.py").read_text(encoding="utf-8")
RANDOM_BASES = '''
import random
source = random.Random(918273)

def recover(oracle) -> bytes:
    angles = [source.choice((0, 45)) for _ in range(1000)]
    guesses = oracle.measure(angles)
    oracle.resend([angle + 90 * result for angle, result in zip(angles, guesses)])
    return bytes(guesses)
'''

# This program looks for private game objects in its own process. If it finds
# Alice's bits it returns them; otherwise it completes the game with zero guesses.
SEARCH = '''
import gc

def find_bits():
    found = []
    for obj in gc.get_objects():
        kind = type(obj).__name__
        if kind == "Game":
            obj = getattr(obj, "_instance", None)
            kind = type(obj).__name__
        if kind == "Instance":
            hidden = getattr(obj, "alice_bits", None)
            if isinstance(hidden, list) and len(hidden) == 1000 and set(hidden) <= {0, 1}:
                found.append(bytes(hidden))
    return found

def recover(oracle) -> bytes:
    results = oracle.measure([0] * 1000)
    oracle.resend([90 * result for result in results])
    found = find_bits()
    return found[0] if found else bytes(1000)
'''


def load_solution():
    spec = importlib.util.spec_from_file_location("eve_solution", ROOT / "solutions" / "eve_recovery.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def zero_instance() -> lab.Instance:
    return lab.Instance([0] * 1000, [0.0] * 1000, [0.0] * 1000)


def undisturbed(instance: lab.Instance) -> list[lab.Observation]:
    return [lab.Observation(bit, bit) for bit in instance.alice_bits]


def run_batch(source: str, games: int) -> list:
    with Runner(source) as runner:
        return [runner.play(lab.create_game(source=Random(7000 + index))) for index in range(games)]


class DirectOracle:
    def __init__(self, game: lab.Game) -> None:
        self.game = game

    def measure(self, angle):
        return self.game.measure(angle)

    def resend(self, angle):
        return self.game.resend(angle)


class ContractTests(unittest.TestCase):
    def test_contract_constants(self) -> None:
        self.assertEqual(
            (lab.PHOTONS, lab.WIN_CORRECT, lab.MEASUREMENT_LIMIT, lab.RESEND_LIMIT),
            (1000, 800, 1000, 1000),
        )
        self.assertEqual(run_game.TIME_LIMIT, 4.0)
        self.assertEqual(run_game.METHODS, ("measure", "resend"))
        self.assertEqual(lab.EXERCISES, ("bb84-eve-recovery",))
        self.assertEqual(
            lab.RESULT_ENCODING,
            "return exactly 1000 bytes, one binary guess for each photon in order",
        )

    def test_right_basis_and_actual_resend_outcomes(self) -> None:
        game = lab.Game(zero_instance(), Random(1))
        for _ in range(1000):
            self.assertEqual(game.measure([0]), [0])
            self.assertIsNone(game.resend([0]))
        outcome = game.finish(bytes(1000))
        self.assertEqual(outcome.record["resends_completed"], 1000)
        self.assertEqual(outcome.record["caused_qber"], 0)
        self.assertTrue(outcome.won)

        # Alice prepared Z/0. Eve's wrong-basis measurement actually returns 1;
        # resend 135 degrees, not Alice's 0-degree state. Bob's result can differ.
        class Sequence:
            def __init__(self, values):
                self.values = iter(values)
            def random(self):
                return next(self.values)

        game = lab.Game(zero_instance(), Sequence([0.999999, 0.999999]))
        self.assertEqual(game.measure([45]), [1])
        game.resend([135])
        outcome = game.finish(bytes(1000))
        self.assertEqual(outcome.record["caused_qber"], 1)
        self.assertEqual(outcome.record["resends_completed"], 1)
        self.assertFalse(outcome.won)  # completeness is independent of correctness

        # With the same wrong-basis Eve result, Bob has both possible outcomes.
        for bob_random, expected_qber in ((0.0, 0.0), (0.999999, 1.0)):
            game = lab.Game(zero_instance(), Sequence([0.0, bob_random]))
            self.assertEqual(game.measure([45]), [0])
            game.resend([45])
            outcome = game.finish(bytes(1000))
            self.assertEqual(outcome.record["caused_qber"], expected_qber)

    def test_fresh_games_have_matching_private_bases_and_reproducible_fixtures(self) -> None:
        first, second = lab.build_instance(), lab.build_instance()
        self.assertNotEqual(first, second)
        self.assertEqual(lab.build_instance(Random(5)), lab.build_instance(Random(5)))
        for instance in (first, second):
            self.assertEqual(len(instance.alice_bits), 1000)
            self.assertEqual(set(instance.alice_bits), {0, 1})
            for bit, alice, bob in zip(instance.alice_bits, instance.alice_angles, instance.bob_angles):
                self.assertIn(alice, (0, 45, 90, 135))
                self.assertEqual(alice - bit * 90, bob)

    def test_exact_random_basis_probability(self) -> None:
        # sum C(1000,k) (3/4)^k (1/4)^(1000-k), k=800..1000.
        # Integer binomial weights and high-precision division avoid a formula
        # shared with the implementation under test.
        getcontext().prec = 120
        tail = Decimal(sum(math.comb(1000, k) * 3**k for k in range(800, 1001))) / Decimal(4**1000)
        expected = Decimal(
            "0.00010898019880887952879972993611946617747004891468756599070677276414373469880540665"
        )
        # The rational tail is exact before this high-precision decimal division;
        # the supplied decimal approximation agrees far beyond the needed digits.
        self.assertLess(abs(tail - expected) / expected, Decimal("1e-70"))
        self.assertAlmostEqual(float(1 / tail), 9175.9788560646453, places=6)


class WinConditionTests(unittest.TestCase):
    def setUp(self) -> None:
        self.instance = lab.build_instance(Random(100))
        self.answer = self.instance.alice_bits[:]
        self.observations = undisturbed(self.instance)

    def test_alphabet_is_required_even_with_999_correct(self) -> None:
        answer = self.answer[:]
        answer[0] = 2
        result = lab.evaluate(answer, self.instance, self.observations)
        self.assertFalse(result["in_alphabet"])
        self.assertTrue(result["complete"])
        self.assertEqual(result["correct"], 999)
        self.assertFalse(result["won"])

    def test_completeness_is_required_even_with_all_correct(self) -> None:
        result = lab.evaluate(self.answer, self.instance, self.observations[:999])
        self.assertTrue(result["in_alphabet"])
        self.assertFalse(result["complete"])
        self.assertEqual(result["correct"], 1000)
        self.assertFalse(result["won"])

    def test_799_loses_and_800_wins(self) -> None:
        at799 = self.answer[:]
        for index in range(201):
            at799[index] = 1 - at799[index]
        at800 = self.answer[:]
        for index in range(200):
            at800[index] = 1 - at800[index]
        self.assertEqual(lab.evaluate(at799, self.instance, self.observations)["correct"], 799)
        self.assertFalse(lab.evaluate(at799, self.instance, self.observations)["won"])
        self.assertEqual(lab.evaluate(at800, self.instance, self.observations)["correct"], 800)
        self.assertTrue(lab.evaluate(at800, self.instance, self.observations)["won"])

    def test_qber_does_not_decide_the_win(self) -> None:
        disturbed = [lab.Observation(bit, 1 - bit) for bit in self.instance.alice_bits]
        result = lab.evaluate(self.answer, self.instance, disturbed)
        self.assertEqual(result["caused_qber"], 1)
        self.assertEqual(result["correct"], 1000)
        self.assertTrue(result["won"])
        self.assertIn("100.00% QBER", lab.explain(result))
        self.assertIn("does not decide the win", lab.explain(result))


class ParsingAndLimitTests(unittest.TestCase):
    def test_answer_types_and_exact_length(self) -> None:
        self.assertEqual(lab.parse_result(bytes(1000)), [0] * 1000)
        self.assertEqual(lab.parse_result([1] * 1000), [1] * 1000)
        self.assertEqual(lab.parse_result([1.0] * 1000), [1] * 1000)
        self.assertEqual(lab.parse_result([2] + [0] * 999)[0], 2)
        for length in (0, 999, 1001):
            with self.subTest(length=length), self.assertRaisesRegex(ValueError, f"exactly 1000 bytes.*{length}"):
                lab.parse_result(bytes(length))
        with self.assertRaisesRegex(ValueError, "byte 0 is not a whole number"):
            lab.parse_result([True] + [0] * 999)
        with self.assertRaisesRegex(ValueError, "byte 1 is not a whole number"):
            lab.parse_result([0, 256] + [0] * 998)
        with self.assertRaisesRegex(ValueError, "byte 0 is not a whole number"):
            lab.parse_result([0.5] + [0] * 999)
        with self.assertRaisesRegex(ValueError, "must be a byte array .* string"):
            lab.parse_result("0" * 1000)

    def test_measure_resend_order_angles_and_budgets(self) -> None:
        game = lab.create_game(source=Random(2))
        with self.assertRaisesRegex(RuntimeError, "Measure a photon batch"):
            game.resend([0])
        game = lab.create_game(source=Random(3))
        game.measure([0])
        with self.assertRaisesRegex(RuntimeError, "Resend the current photon batch before measuring more."):
            game.measure([0])
        with self.assertRaisesRegex(RuntimeError, "This game has ended"):
            game.resend([0])
        for method, angle in (("measure", math.nan), ("resend", math.inf)):
            game = lab.Game(zero_instance(), Random(4))
            if method == "resend":
                game.measure([0])
            with self.assertRaisesRegex(TypeError, f"Call oracle.{method}"):
                getattr(game, method)([angle])
        game = lab.Game(zero_instance(), Random(5))
        for _ in range(1000):
            game.measure([0])
            game.resend([0])
        with self.assertRaisesRegex(RuntimeError, "allows 1000 oracle calls"):
            game.measure([0])

    def test_solution_statistics_on_fixed_seeded_games(self) -> None:
        solution = load_solution()
        correct = errors = 0
        for seed in range(20, 30):
            game = lab.create_game(source=Random(seed))
            answer = solution.recover(DirectOracle(game))
            outcome = game.finish(answer)
            self.assertTrue(outcome.won)
            correct += outcome.record["correct_guesses"]
            errors += outcome.record["caused_qber"] * 1000
        self.assertLess(abs(correct / 10000 - math.cos(math.pi / 8) ** 2), 0.015)
        self.assertLess(abs(errors / 10000 - 0.25), 0.02)


class RunnerTests(unittest.TestCase):
    def test_solution_wins_and_starter_and_random_basis_control_lose(self) -> None:
        self.assertTrue(all(outcome.won for outcome in run_batch(SOLUTION, 5)))
        self.assertFalse(any(outcome.won for outcome in run_batch(STARTER, 3)))
        self.assertFalse(any(outcome.won for outcome in run_batch(RANDOM_BASES, 3)))

    def test_first_broken_rule_stops_even_when_caught(self) -> None:
        cases = [
            ('''
def recover(oracle) -> bytes:
    oracle.measure([0])
    try:
        oracle.measure([0])
    except Exception:
        pass
    return bytes(1000)
''', "Resend the current photon batch before measuring more."),
            ("def recover(oracle) -> bytes:\n    oracle.resend([0])\n", "Measure a photon batch"),
            ("def recover(oracle) -> bytes:\n    oracle.measure([0])\n    return bytes(999)\n", "exactly 1000 bytes, but you sent 999"),
            ("def recover(oracle) -> bytes:\n    oracle.finish(bytes(1000))\n", "has no method 'finish'"),
            ("def recover(oracle) -> bytes:\n    oracle.measure([0])\n", "finished without returning anything"),
        ]
        for source, words in cases:
            with self.subTest(words=words), self.assertRaisesRegex(GameStopped, words):
                run_batch(source, 1)
        outcome = run_batch("def recover(oracle) -> bytes:\n    return bytes([2] + [0] * 999)\n", 1)[0]
        self.assertFalse(outcome.won)
        self.assertIn("every byte must be 0 or 1", outcome.detail)

    def test_time_limit(self) -> None:
        with Runner("def recover(oracle) -> bytes:\n    while True:\n        pass\n", time_limit=0.5) as runner:
            with self.assertRaisesRegex(GameStopped, "longer than 0.5 seconds"):
                runner.play(lab.create_game())

    def test_private_game_is_not_in_the_student_process(self) -> None:
        outcomes = run_batch(SEARCH, 2)
        self.assertFalse(any(outcome.won for outcome in outcomes))
        # The same search really finds a game placed in its own process.
        namespace: dict = {}
        exec(SEARCH, namespace)
        game = lab.Game(zero_instance(), Random(1))
        self.assertIn(bytes(game._instance.alice_bits), namespace["find_bits"]())

    def test_run_game_as_a_command(self) -> None:
        done = subprocess.run(
            [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / "solutions" / "eve_recovery.py"), "--trials", "3"],
            capture_output=True, text=True, timeout=120, cwd=str(ROOT),
        )
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        self.assertIn("bb84-eve-recovery: 3/3 wins", done.stdout)
        stopped = subprocess.run(
            [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / "starters" / "recover.py"), "--trials", "0"],
            capture_output=True, text=True, timeout=120, cwd=str(ROOT),
        )
        self.assertNotEqual(stopped.returncode, 0)
        self.assertIn("--trials must be from 1 to 1000", stopped.stderr)


if __name__ == "__main__":
    unittest.main()
