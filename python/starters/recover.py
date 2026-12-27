def recover(oracle) -> bytes:
    # Each game contains 1,000 photons for which Alice and Bob chose the same basis.
    # Supply one angle per photon as aligned lists. measure(angles) returns only
    # Eve's 0/1 results; resend(angles) returns None. Batching keeps the game
    # within the shared runtime's message limit without changing any physics.
    results = oracle.measure([0] * 1000)   # TODO: choose every measurement angle.
    oracle.resend([90 * result for result in results])

    # TODO: recover Alice's bits instead of returning 1,000 zero guesses.
    # At least 800 guesses must be correct to win.
    return bytes(1000)
