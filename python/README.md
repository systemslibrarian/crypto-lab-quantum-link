# Quantum Link Python kit

Run only your own or trusted Python files. The native runner executes the selected file in a
separate Python process with your local account’s permissions, including access to files and the
network available to that account. The separate process is not a sandbox: it does not protect your
computer from the program.

This is the same Eve recovery game as the Challenge on the page. You need Python 3.10 or newer and
nothing else.

## Start here

Write your attack in `starters/recover.py`, then run it:

```sh
python3 run_game.py starters/recover.py
python3 run_game.py starters/recover.py --trials 20
```

`solutions/eve_recovery.py` is the worked 22.5-degree solution. Read it after you try.

## The game

Each game freshly samples 1,000 BB84 photons for which Alice and Bob chose matching bases. Alice’s
bits and bases, Bob’s bases and all measurement randomness stay in the parent process. Your program
is `def recover(oracle) -> bytes:` and runs in a separate Python process with only these methods:

```python
results = oracle.measure(measurement_angles)  # aligned list of 0/1 results
oracle.resend(resend_angles)                  # one angle per result; returns None
```

Each nonempty batch contains 1 to 1,000 angles. Measure and resend batches alternate, and each resend
list must have exactly one angle per result. A single pair of 1,000-entry lists is the worked pattern;
batching stays within the shared browser runtime’s 1,024-message limit without changing the physics.
Angles are finite numbers in degrees. Z preparation and measurement use 0° and 90°; X uses 45° and
135°. A measurement at 22.5° is halfway between the two bases. The oracle never returns Alice’s bit
or basis.

Return exactly 1,000 bytes, one binary guess per photon in order. A list of 1,000 whole numbers from
0 to 255 is accepted too, as on the page, but only 0 and 1 are valid guesses.

## How to win

All three conditions are required:

1. the answer contains exactly 1,000 bytes, all 0 or 1;
2. all 1,000 measurement/resend pairs are complete;
3. at least 800 guesses equal Alice’s bits.

The outcome also reports the QBER caused by Eve’s resends. QBER does not decide the win.

Randomly choosing Z or X gives 75% expected accuracy. Its exact chance of at least 800 correct is
`P(Binomial(1000, 0.75) >= 800) = 0.0001089801988088795…`, about one game in 9,176. Measuring at
22.5° gives `cos²(22.5°) = 85.355%` expected accuracy. Resending the state corresponding to Eve’s
actual result gives 25% expected QBER for either strategy.

## Rules

An exception, invalid angle, second measurement before resend, extra oracle call, wrong answer type
or length, or more than 4 seconds in one game ends the game as an error, never as a win, and stops
the batch, even when your program catches the error. A complete but losing answer is an ordinary
loss, not an error.

## What is in the kit

- `run_game.py`: runs your program in a child process and counts fresh-game wins.
- `oracle.py`: the parent-owned private game and independent Python version of the shipped physics.
- `starters/recover.py`: the starting point, with two TODO choices.
- `solutions/eve_recovery.py`: the worked attack.
- `labkit/helpers.py`: the same optional byte helpers available in the browser editor.
- `tests/test_kit.py`: contract, probability, process-isolation and runner tests.

Run the kit tests with:

```sh
python3 -B -m unittest discover -s tests -v
```

This is an idealized intercept-resend teaching model, not production cryptography or a physical QKD
security evaluation.
