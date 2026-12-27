def recover(oracle) -> bytes:
    """Measure halfway between Z and X, and resend the state actually observed."""
    guesses = oracle.measure([22.5] * 1000)
    oracle.resend([22.5 + 90 * result for result in guesses])
    return bytes(guesses)
