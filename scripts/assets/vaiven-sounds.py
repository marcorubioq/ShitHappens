"""Synthesises El vaivén's own sounds (no downloads, no licences).

    python scripts/assets/vaiven-sounds.py apps/client/public/sound
"""

import sys
import wave
from pathlib import Path

import numpy as np

RATE = 44100
out = Path(sys.argv[1])
rng = np.random.default_rng(7)


def span(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def fade(t, attack, release):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def tuba(note, seconds, wobble=0.0):
    """A fat cartoon horn: harmonics that open up as the note grows."""
    t = span(seconds)
    bend = note * (1 - 0.06 * np.exp(-t * 28)) * (1 + wobble * np.sin(t * 190))
    phase = 2 * np.pi * np.cumsum(bend) / RATE
    bright = 1.5 + 2.5 * np.minimum(1, t / 0.07)
    tone = sum(np.sin(phase * k) / k ** (4.2 / bright) for k in range(1, 12))
    return tone * fade(t, 0.012, 0.09)


def bell(note, seconds):
    t = span(seconds)
    return sum(
        level * np.sin(2 * np.pi * note * ratio * t) * np.exp(-t * decay)
        for ratio, level, decay in ((1, 1, 5), (2.76, 0.45, 9), (5.4, 0.2, 16))
    ) * fade(t, 0.002, 0.05)


def noise(seconds, smooth):
    raw = rng.standard_normal(int(RATE * seconds))
    return np.convolve(raw, np.ones(smooth) / smooth, "same") * smooth**0.5


def mix(seconds, *parts):
    total = np.zeros(int(RATE * seconds))
    for start, level, sound in parts:
        i = int(RATE * start)
        sound = sound[: len(total) - i]
        total[i : i + len(sound)] += sound * level
    return total


def save(name, sound, peak=0.85):
    sound = np.tanh(sound / np.max(np.abs(sound)) * 1.4)
    sound = sound / np.max(np.abs(sound)) * peak
    with wave.open(str(out / f"{name}.wav"), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes((sound * 32767).astype("<i2").tobytes())


# The open end: A climbs, B comes down, so they can be told apart by ear.
for name, notes in (("zone_a", (196, 262, 392)), ("zone_b", (392, 262, 196))):
    save(name, mix(
        1.35,
        (0.0, 1, tuba(notes[0], 0.17)),
        (0.17, 1, tuba(notes[1], 0.17)),
        (0.34, 1.15, tuba(notes[2], 0.55, 0.012)),
        (0.34, 1.2, bell(notes[2] * 4, 0.95)),
    ))
# One tick per second while the change is coming.
save("zone_warn", mix(
    0.3, (0, 1, bell(880, 0.14)), (0.11, 0.8, bell(660, 0.18)),
))
# A pipe spitting: low thump, air and a wet tail.
t = span(0.6)
thump = np.sin(2 * np.pi * np.cumsum(50 + 130 * np.exp(-t * 22)) / RATE)
save("cannon", mix(
    0.6,
    (0, 1.3, thump * np.exp(-t * 9)),
    (0, 0.5, noise(0.35, 14) * np.exp(-span(0.35) * 14)),
    (0.08, 0.35, noise(0.5, 50) * np.exp(-span(0.5) * 8)
     * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * span(0.5)))),
))
# The lift: a winch with a clunk at the start.
t = span(1.3)
whirr = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.25 * np.minimum(1, t / 0.4))) / RATE) / (k + 1)
            for k, f in enumerate((88, 177, 264, 441)))
save("lift", mix(
    1.3,
    (0, 0.8, whirr * (0.75 + 0.25 * np.sign(np.sin(2 * np.pi * 13 * t)))
     * fade(t, 0.12, 0.35)),
    (0, 1.1, noise(0.09, 20) * np.exp(-span(0.09) * 45)),
), 0.7)
