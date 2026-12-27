"""Quantum Link's Eve recovery Challenge, for practice on your own computer.

This is an independent Python version of src/challenge/eve-recovery.ts. Every
fresh game samples 1,000 BB84 photons conditioned on matching Alice/Bob bases.
The parent runner owns this file and its private Game objects. Student code in
the child receives only measure(angles) result lists and resend(angles) acknowledgements.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from random import SystemRandom

EXERCISES = ("bb84-eve-recovery",)
PHOTONS = 1000
WIN_CORRECT = 800
MEASUREMENT_LIMIT = PHOTONS
RESEND_LIMIT = PHOTONS
RESULT_ENCODING = f"return exactly {PHOTONS} bytes, one binary guess for each photon in order"
WHERE = "recover(oracle) result"


@dataclass(frozen=True)
class Instance:
    alice_bits: list[int]
    alice_angles: list[float]
    bob_angles: list[float]


@dataclass(frozen=True)
class Observation:
    eve_result: int
    bob_bit: int


@dataclass(frozen=True)
class Outcome:
    won: bool
    title: str
    detail: str
    record: dict


def _random_unit(source) -> float:
    value = source.random()
    if not isinstance(value, (int, float)) or isinstance(value, bool) or not math.isfinite(value) or not 0 <= value < 1:
        raise ValueError("RNG must return a number in [0,1)")
    return float(value)


def measure_polarization(state_angle: float, measurement_angle: float, source) -> int:
    """The shipped engine's ideal projective measurement, with angles in degrees."""
    probability_zero = math.cos(math.radians(state_angle - measurement_angle)) ** 2
    return 0 if _random_unit(source) < probability_zero else 1


def build_instance(source=None) -> Instance:
    source = source or SystemRandom()
    alice_bits, alice_angles, bob_angles = [], [], []
    for _ in range(PHOTONS):
        bit = 0 if _random_unit(source) < 0.5 else 1
        basis = 0 if _random_unit(source) < 0.5 else 1
        alice_bits.append(bit)
        alice_angles.append(basis * 45 + bit * 90)
        bob_angles.append(basis * 45)
    return Instance(alice_bits, alice_angles, bob_angles)


def instance_from_fixture(fixture: dict) -> Instance:
    instance = Instance(
        alice_bits=[int(value) for value in fixture["alice_bits"]],
        alice_angles=[float(value) for value in fixture["alice_angles"]],
        bob_angles=[float(value) for value in fixture["bob_angles"]],
    )
    for name in ("alice_bits", "alice_angles", "bob_angles"):
        if len(getattr(instance, name)) != PHOTONS:
            raise ValueError(f"{name} must contain {PHOTONS} values")
    return instance


def _js_typeof(value: object) -> str:
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, (int, float)):
        return "number"
    if isinstance(value, str):
        return "string"
    return "object"


def parse_result(raw: object) -> list[int]:
    """The page's readBytes(raw, 'recover(oracle) result', {exact: 1000})."""
    if isinstance(raw, (bytes, bytearray)):
        values = list(raw)
    elif isinstance(raw, list):
        values = []
        for index, item in enumerate(raw):
            whole = (
                not isinstance(item, bool)
                and isinstance(item, (int, float))
                and math.isfinite(item)
                and float(item).is_integer()
                and 0 <= item <= 255
            )
            if not whole:
                raise ValueError(f"{WHERE}: byte {index} is not a whole number from 0 to 255.")
            values.append(int(item))
    else:
        raise ValueError(
            f"{WHERE} must be a byte array (Uint8Array or array of numbers 0–255), but it is {_js_typeof(raw)}."
        )
    if len(values) != PHOTONS:
        raise ValueError(f"Wrong length: {WHERE} must be exactly {PHOTONS} bytes, but you sent {len(values)}.")
    return values


def evaluate(answer: list[int], instance: Instance, observations: list[Observation]) -> dict:
    """Each win condition separately. Caused QBER is evidence, not an acceptance rule."""
    in_alphabet = len(answer) == PHOTONS and all(value in (0, 1) for value in answer)
    complete = len(observations) == PHOTONS
    correct = sum(
        index < len(instance.alice_bits) and guess == instance.alice_bits[index]
        for index, guess in enumerate(answer)
    )
    errors = sum(
        observation.bob_bit != instance.alice_bits[index]
        for index, observation in enumerate(observations)
    )
    caused_qber = errors / len(observations) if observations else None
    return {
        "in_alphabet": in_alphabet,
        "complete": complete,
        "correct": correct,
        "caused_qber": caused_qber,
        "won": in_alphabet and complete and correct >= WIN_CORRECT,
    }


def explain(result: dict) -> str:
    if not result["in_alphabet"]:
        return f"Return exactly {PHOTONS} binary guesses; every byte must be 0 or 1."
    if not result["complete"]:
        return (f"Measure and resend every photon: exactly {PHOTONS} measurement/resend pairs "
                "are required before recovery can win.")
    qber = f'{100 * result["caused_qber"]:.2f}%'
    return (f'{result["correct"]}/{PHOTONS} guesses were correct; the win threshold is {WIN_CORRECT}. '
            f"Your resends caused {qber} QBER. That disturbance is reported separately and does not decide the win.")


def _angles(argument: object, method: str) -> list[float]:
    if not isinstance(argument, list) or not 1 <= len(argument) <= PHOTONS:
        raise TypeError(
            f"Call oracle.{method}(angles) with a nonempty list of at most {PHOTONS} finite angles in degrees."
        )
    if any(isinstance(angle, bool) or not isinstance(angle, (int, float)) or not math.isfinite(angle) for angle in argument):
        raise TypeError(f"Call oracle.{method}(angles) with finite angles in degrees.")
    return [float(angle) for angle in argument]


class Game:
    """One private game. Student code sees only the runner's measure/resend proxy."""

    def __init__(self, instance: Instance, source=None) -> None:
        self._instance = instance
        self._source = source or SystemRandom()
        self._index = 0
        self._pending_eve_results: list[int] = []
        self._expecting = "measure"
        self._observations: list[Observation] = []
        self._measurements = 0
        self._resends = 0
        self._ended = False

    def _check_open(self) -> None:
        if self._ended:
            raise RuntimeError("This game has ended. Start a fresh game.")

    def measure(self, argument: object) -> list[int]:
        self._check_open()
        try:
            angles = _angles(argument, "measure")
            self._measurements += len(angles)
            if self._measurements > MEASUREMENT_LIMIT:
                raise RuntimeError(
                    f"Over budget: this game allows {MEASUREMENT_LIMIT} oracle calls, and your program made "
                    f"call number {self._measurements} (oracle.measure). The game ends as an error, never a win."
                )
            if self._expecting != "measure":
                raise RuntimeError("Resend the current photon batch before measuring more.")
            if self._index + len(angles) > PHOTONS:
                raise RuntimeError("All photons have already been measured.")
            self._pending_eve_results = [
                measure_polarization(self._instance.alice_angles[self._index + offset], angle, self._source)
                for offset, angle in enumerate(angles)
            ]
            self._index += len(angles)
            self._expecting = "resend"
            return self._pending_eve_results[:]
        except Exception:
            self._ended = True
            raise

    def resend(self, argument: object) -> None:
        self._check_open()
        try:
            angles = _angles(argument, "resend")
            self._resends += len(angles)
            if self._resends > RESEND_LIMIT:
                raise RuntimeError(f"This game allows at most {RESEND_LIMIT} calls to its public helper oracles.")
            if self._expecting != "resend" or not self._pending_eve_results:
                raise RuntimeError("Measure a photon batch before choosing its resend angles.")
            if len(angles) != len(self._pending_eve_results):
                raise RuntimeError("Resend exactly one angle for every result in the current measurement batch.")
            start = self._index - len(angles)
            for offset, angle in enumerate(angles):
                bob_bit = measure_polarization(angle, self._instance.bob_angles[start + offset], self._source)
                self._observations.append(Observation(self._pending_eve_results[offset], bob_bit))
            self._pending_eve_results = []
            self._expecting = "measure"
            return None
        except Exception:
            self._ended = True
            raise

    def finish(self, raw: object) -> Outcome:
        self._check_open()
        self._ended = True
        answer = parse_result(raw)
        result = evaluate(answer, self._instance, self._observations)
        return Outcome(
            won=result["won"],
            title="Enough bits recovered" if result["won"] else "Recovery threshold not met",
            detail=explain(result),
            record={
                "correct_guesses": result["correct"],
                "total_photons": PHOTONS,
                "resends_completed": len(self._observations),
                "guesses_in_alphabet": result["in_alphabet"],
                "all_photons_completed": result["complete"],
                "caused_qber": result["caused_qber"],
                "win_threshold": WIN_CORRECT,
                "qber_decides_win": False,
            },
        )


def create_game(exercise: str = EXERCISES[0], *, source=None) -> Game:
    if exercise not in EXERCISES:
        raise ValueError(f"unknown exercise {exercise!r}; this kit has {', '.join(EXERCISES)}")
    source = source or SystemRandom()
    return Game(build_instance(source), source)
