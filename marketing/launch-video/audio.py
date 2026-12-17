"""Builds the contact-sound mix from timeline.json. python audio.py [--out out/mix.wav]"""
import json, sys, wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent
SR = 48000
tl = json.loads((HERE / "timeline.json").read_text())
N = int(round(tl["seconds"] * SR))
rng = np.random.default_rng(11)


def env(n, decay, attack=0.0005):
    t = np.arange(n) / SR
    a = np.clip(t / max(attack, 1e-6), 0, 1)
    return a * np.exp(-t / decay)


def noise(n):
    return rng.standard_normal(n)


def hp(x):  # first-difference high-pass: brightens noise into a dry contact
    return np.diff(x, prepend=0.0)


def lp(x, k):  # one-pole low-pass
    y = np.empty_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc += k * (v - acc); y[i] = acc
    return y


def sine(n, f0, f1=None):
    f1 = f0 if f1 is None else f1
    f = np.geomspace(f0, f1, n) if f0 != f1 else np.full(n, f0)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def snd(kind):
    if kind == "tick":
        n = int(0.03 * SR); return hp(noise(n)) * env(n, 0.0025) * 0.5 + sine(n, 3200) * env(n, 0.004) * 0.25
    if kind == "roll":
        n = int(0.02 * SR); return hp(noise(n)) * env(n, 0.0018) * 0.45
    if kind == "drip":
        n = int(0.09 * SR); return sine(n, 1500, 700) * env(n, 0.018, 0.001) * 0.6
    if kind == "tap":
        n = int(0.08 * SR); return sine(n, 1180) * env(n, 0.02) * 0.5 + sine(n, 2360) * env(n, 0.008) * 0.2 + hp(noise(n)) * env(n, 0.0015) * 0.35
    if kind == "click":
        n = int(0.06 * SR); return hp(hp(noise(n))) * env(n, 0.0012) * 0.35 + sine(n, 2900) * env(n, 0.006) * 0.4 + sine(n, 900) * env(n, 0.012) * 0.25
    if kind == "latch":
        n = int(0.12 * SR); a = sine(n, 620) * env(n, 0.014) * 0.55 + hp(noise(n)) * env(n, 0.002) * 0.4
        b = np.zeros(n); o = int(0.018 * SR); b[o:] = (sine(n - o, 980) * env(n - o, 0.01) * 0.35 + hp(noise(n - o)) * env(n - o, 0.0015) * 0.25)
        return a + b
    if kind == "whump":
        n = int(0.4 * SR); return sine(n, 150, 55) * env(n, 0.11, 0.004) * 0.9 + lp(noise(n), 0.05) * env(n, 0.05, 0.003) * 0.5
    if kind == "stamp":
        n = int(0.7 * SR)
        return (sine(n, 110, 42) * env(n, 0.17, 0.0015) * 1.0
                + lp(noise(n), 0.12) * env(n, 0.06, 0.0008) * 0.9
                + hp(noise(n)) * env(n, 0.003) * 0.5
                + sine(n, 1900) * env(n, 0.03) * 0.12)
    if kind == "land":
        n = int(0.35 * SR); return sine(n, 95, 60) * env(n, 0.09, 0.006) * 0.8 + lp(noise(n), 0.04) * env(n, 0.04, 0.004) * 0.3
    raise ValueError(kind)


mix = np.zeros((N, 2))
for e in tl["events"]:
    s = snd(e["kind"]) * e["gain"]
    # Trim leading silence so the transient sits on the event sample.
    nz = np.flatnonzero(np.abs(s) > 1e-4 * np.abs(s).max())
    s = s[nz[0]:] if len(nz) else s
    at = int(round(e["t"] * SR))
    pan = e.get("pan", 0.0)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    end = min(N, at + len(s))
    mix[at:end, 0] += s[: end - at] * l * 1.414 * 0.7
    mix[at:end, 1] += s[: end - at] * r * 1.414 * 0.7

# A very quiet air bed that narrows before the stamp and returns with it.
bed = lp(noise(N), 0.02); bed2 = lp(noise(N), 0.02)
g = np.full(N, 0.018)
d0, d1 = (int(tl["duck"]["from"] * SR), int(tl["duck"]["to"] * SR))
g[d0:d1] = np.linspace(0.018, 0.002, d1 - d0)
g[d1:] = 0.022
fade_in = int(0.3 * SR); g[:fade_in] *= np.linspace(0, 1, fade_in)
fade_out = int(1.2 * SR); g[-fade_out:] *= np.linspace(1, 0, fade_out) ** 2
mix[:, 0] += bed * g * 6; mix[:, 1] += bed2 * g * 6

peak = np.abs(mix).max()
mix *= 10 ** (-3 / 20) / peak  # sample peak at -3 dBFS leaves room for AAC overshoot
out = HERE / (sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "out/mix.wav")
out.parent.mkdir(exist_ok=True)
with wave.open(str(out), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
print(out, f"{N / SR:.3f}s")
