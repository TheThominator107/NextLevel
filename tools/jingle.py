"""NextPass intro music: an original sports-promo track synthesised from scratch (no samples, no loops from anywhere).
Driving and modern rather than cute: D minor, 120 BPM, four-on-the-floor kick, sidechain-pumped supersaw chords,
a rolling bass, a filtered arpeggio, an anthemic lead in the second half, risers and impacts on the big moments.
Timed to the intro video (intro.js): a build under the logo, the drop as the tour starts, a lift for Tactics,
a breath and a build under Highlights, the full lead for Recruiting, and a big final chord on the end card.
Writes audio/intro-jingle.mp3 (and /tmp/intro-jingle.wav for video editing).
Run: python3 tools/jingle.py   (needs numpy, scipy and ffmpeg)"""
import numpy as np, wave, os, subprocess
from scipy.signal import lfilter, fftconvolve

SR = 44100
# scene starts in intro.js: intro, review, home, parents, tactics, session, highlights, recruit, end
SCENES = [0, 4.6, 11.4, 18.2, 24.6, 32.0, 38.6, 44.6, 50.6]   # Tactics, Highlights, Recruiting and the end land on a bar
DUR = 55.4                                   # INTRO_DURATION in intro.js
DROP, TACTICS, HIGHLIGHTS, RECRUIT, END = SCENES[1], SCENES[4], SCENES[6], SCENES[7], SCENES[8]
BPM = 120; BEAT = 60 / BPM; BAR = BEAT * 4
N = int(SR * DUR)
rng = np.random.default_rng(11)
T = np.arange(N) / SR

def bus(): return np.zeros((N, 2))
drums, bass, music, fx, send = bus(), bus(), bus(), bus(), bus()

def hz(n): return 440.0 * 2 ** ((n - 69) / 12)
def lp(x, fc, poles=2):
    a = np.exp(-2 * np.pi * fc / SR)
    for _ in range(poles): x = lfilter([1 - a], [1, -a], x)
    return x
def hp(x, fc): return x - lp(x, fc, 1)
def adsr(m, a=.005, d=.1, s=.7, r=.1):
    t = np.arange(m) / SR; L = m / SR
    e = np.where(t < a, t / a, np.where(t < a + d, 1 - (1 - s) * (t - a) / d, s))
    return e * np.clip((L - t) / r, 0, 1)
def put(b, sig, at, pan=0.0, gain=1.0):
    i = int(round(at * SR))
    if i >= N or i + len(sig) <= 0: return
    if i < 0: sig, i = sig[-i:], 0
    sig = sig[: N - i] * gain
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        b[i:i + len(sig), 0] += sig * l * 1.41; b[i:i + len(sig), 1] += sig * r * 1.41
    else: b[i:i + len(sig)] += sig

def saw(f, t, ph=0.0): return 2 * ((t * f + ph) % 1) - 1
def supersaw(n, length, voices=7, detune=.18, fc=3200, stereo=True):
    m = int(SR * length); t = np.arange(m) / SR; f = hz(n)
    out = np.zeros((m, 2))
    for v in range(voices):
        d = (v - (voices - 1) / 2) / ((voices - 1) / 2) * detune   # semitones
        x = saw(f * 2 ** (d / 12), t, rng.random())
        pan = (v / (voices - 1)) * 2 - 1 if stereo else 0
        out[:, 0] += x * np.cos((pan + 1) * np.pi / 4); out[:, 1] += x * np.sin((pan + 1) * np.pi / 4)
    out /= voices * .6
    return np.stack([lp(out[:, 0], fc), lp(out[:, 1], fc)], 1)

# ---------- drums ----------
def kick():
    m = int(SR * .42); t = np.arange(m) / SR
    f = 46 + 150 * np.exp(-t * 32)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.5)
    click = hp(rng.standard_normal(m), 3000) * np.exp(-t * 300) * .35
    return np.tanh((body + click) * 1.8) * .9
def clap():
    m = int(SR * .35); t = np.arange(m) / SR
    n = hp(lp(rng.standard_normal(m), 5000), 900)
    e = sum(np.exp(-np.maximum(t - o, 0) * 160) * (t >= o) for o in (0, .011, .022)) * .6 + np.exp(-np.maximum(t - .03, 0) * 18) * (t >= .03) * .55
    return n * e * .9
def hat(open_=False):
    m = int(SR * (.24 if open_ else .06)); t = np.arange(m) / SR
    n = hp(rng.standard_normal(m), 7500)
    return n * np.exp(-t * (11 if open_ else 75)) * (.5 if open_ else .4)
def crash(length=2.4):
    m = int(SR * length); t = np.arange(m) / SR
    n = np.stack([hp(rng.standard_normal(m), 4500), hp(rng.standard_normal(m), 4500)], 1)
    return n * (np.exp(-t * 2.2) * np.minimum(t / .004, 1))[:, None] * .5
def impact():
    m = int(SR * 2.2); t = np.arange(m) / SR
    boom = np.sin(2 * np.pi * np.cumsum(40 + 70 * np.exp(-t * 9)) / SR) * np.exp(-t * 2.4)
    thud = lp(rng.standard_normal(m), 400) * np.exp(-t * 7) * .6
    return np.tanh((boom + thud) * 1.5)
def riser(length):
    """noise swelling up through the spectrum, with a rising tone: builds into the next part"""
    m = int(SR * length); t = np.arange(m) / SR; p = t / length
    n = rng.standard_normal(m)
    lo, hi = lp(hp(n, 300), 1500), hp(n, 2500)
    x = lo * (1 - p) + hi * p
    tone_ = np.sin(2 * np.pi * np.cumsum(220 * 2 ** (p * 2.3)) / SR) * .25
    return (x * .5 + tone_) * p ** 2.2
def whoosh(length=.7):
    """a quick swell into a new part of the tour"""
    m = int(SR * length); t = np.arange(m) / SR; p = t / length
    n = hp(rng.standard_normal(m), 600)
    x = lp(n, 1200) * (1 - p) + lp(n, 7000) * p      # opening up as it swells
    return x * p ** 3 * .6

# ---------- harmony: Dm - Bb - F - C (i - VI - III - VII) ----------
CH = [(62, 65, 69, 74), (58, 62, 65, 70), (60, 65, 69, 72), (60, 64, 67, 72)]
ROOT = [38, 34, 41, 36]
# an original, anthemic lead over four bars: (beat, MIDI note, beats)
LEAD = [(0, 74, .75), (.75, 74, .75), (1.5, 77, .5), (2, 76, .5), (2.5, 74, 1.5),
        (4, 74, .75), (4.75, 72, .75), (5.5, 70, .5), (6, 72, 2),
        (8, 72, .75), (8.75, 72, .75), (9.5, 74, .5), (10, 77, .5), (10.5, 81, 1.5),
        (12, 79, .75), (12.75, 77, .75), (13.5, 76, .5), (14, 74, 2)]

def bars_from(t0, t1):
    k = 0
    while DROP + k * BAR < t1 - 1e-6:
        s = DROP + k * BAR
        if s + BAR > t0 + 1e-6: yield k, s
        k += 1

# ---------- 1) the opening, under the logo: a filtered chord swelling, an arpeggio fading in, a build ----------
put(fx, impact() * .55, .18)
pad = supersaw(62 - 12, DROP + .2, fc=900) + supersaw(65 - 12, DROP + .2, fc=900) + supersaw(69 - 12, DROP + .2, fc=900) + supersaw(74 - 12, DROP + .2, fc=900)
open_ = pad * (np.clip(np.arange(len(pad)) / SR / (DROP - .4), 0, 1) ** 1.5)[:, None]
put(music, open_ * .5, 0)
for i in range(int(DROP / (BEAT / 4))):            # 16th arp, brightening as it builds
    at = i * BEAT / 4; ch = CH[0]
    n = [ch[0], ch[2], ch[3], ch[1] + 12][i % 4] + 12
    m = int(SR * .2); t = np.arange(m) / SR
    p = at / DROP
    x = lp(saw(hz(n), t), 600 + 3400 * p ** 2) * np.exp(-t * 14)
    put(music, x, at, pan=(-.35 if i % 2 else .35), gain=.05 + .12 * p)
put(fx, riser(2.4), DROP - 2.4, gain=.55)
for i in range(16):                                # clap build in the last two beats... 8ths, then 16ths
    at = DROP - 2 * BEAT + (i * BEAT / 8)
    if at < DROP: put(drums, clap(), at, gain=.12 + .3 * (i / 16))

# ---------- 2) the tour: the drop and a driving groove ----------
put(fx, crash(), DROP, gain=.5); put(fx, impact(), DROP, gain=.7)
kicks = []
for k, s in bars_from(DROP, END):
    ch, root = CH[k % 4], ROOT[k % 4]
    breath = HIGHLIGHTS <= s < HIGHLIGHTS + 2 * BAR          # a two-bar breath at Highlights, then a build
    lift = s >= TACTICS                                     # second half: brighter chords and the lead
    for b in range(4):
        at = s + b * BEAT
        if at >= END - .05: break
        if not breath or b == 0:
            put(drums, kick(), at, gain=.68); kicks.append(at)
        if b in (1, 3) and not breath: put(drums, clap(), at, pan=.05, gain=.42)
        put(drums, hat(True), at + BEAT / 2, pan=.25, gain=.42 if not breath else .2)
        for q in range(4):
            if not breath: put(drums, hat(), at + q * BEAT / 4, pan=-.2, gain=(.34 if q % 2 else .18))
        # rolling bass on the 16ths between the kicks
        for q in (1, 2, 3):
            bt = at + q * BEAT / 4
            if bt >= END - .05 or breath: continue
            m = int(SR * BEAT / 4 * .9); t = np.arange(m) / SR
            nn = root + (12 if (q == 3 and b == 3) else 0)
            x = np.sin(2 * np.pi * hz(nn) * t) + .5 * lp(saw(hz(nn), t), 700)
            put(bass, np.tanh(x * 1.6) * adsr(m, .003, .05, .7, .02), bt, gain=.25)
    # chords: wide supersaws, pumped by the kick
    length = min(BAR, END - s)
    fc = 3000 if not lift else 5200
    if breath: fc = 1200
    stack = sum(supersaw(n, length + .05, fc=fc) for n in ch) * (.3 if not lift else .36)
    stack *= adsr(len(stack), .01, .2, .85, .05)[:, None]
    put(music, stack, s); put(send, stack * .35, s)
    # the arp keeps running, brighter in the second half
    for i in range(16):
        at = s + i * BEAT / 4
        if at >= END - .05: break
        n = [ch[0], ch[2], ch[3], ch[1] + 12][i % 4] + 12
        m = int(SR * .2); t = np.arange(m) / SR
        x = lp(saw(hz(n), t), (3800 if lift else 2600) if not breath else 1400) * np.exp(-t * 16)
        put(music, x, at, pan=(-.4 if i % 2 else .4), gain=.15); put(send, np.stack([x, x], 1) * .04, at)
    # the lead: Tactics and Training, then again (an octave up as well) for Recruiting
    if (TACTICS <= s < HIGHLIGHTS) or (RECRUIT <= s < END):
        ph = int(round((s - DROP) / BAR)) % 4
        for ob, n, ln in LEAD:
            tm = s + ob * BEAT - ph * BAR
            if s <= tm < s + BAR and tm < END - .1:
                ld = supersaw(n, ln * BEAT + .08, voices=5, detune=.12, fc=5200) * adsr(int(SR * (ln * BEAT + .08)), .012, .25, .75, .08)[:, None]
                g = .3 if s < HIGHLIGHTS else .34
                put(music, ld, tm, gain=g); put(send, ld * .5, tm, gain=g)
                if s >= RECRUIT: put(music, supersaw(n + 12, ln * BEAT + .08, voices=3, detune=.08, fc=6000) * adsr(int(SR * (ln * BEAT + .08)), .012, .25, .6, .08)[:, None], tm, gain=.12)

# the build out of the Highlights breath, into Recruiting
put(fx, riser(RECRUIT - (HIGHLIGHTS + 2 * BAR)), HIGHLIGHTS + 2 * BAR, gain=.5)
put(fx, crash(), RECRUIT, gain=.45); put(fx, impact(), RECRUIT, gain=.45)
put(fx, crash(1.6), TACTICS, gain=.35)
# a quick swell into each other part of the tour
for s0 in SCENES[2:-1]:
    if s0 not in (RECRUIT, TACTICS): put(fx, whoosh(), s0 - .7, pan=.2, gain=.35)

# ---------- 3) the end card: a big final chord and a long tail ----------
put(fx, impact(), END, gain=.8); put(fx, crash(3.5), END, gain=.5)
final = sum(supersaw(n, DUR - END, fc=3600) for n in (62, 65, 69, 74, 77)) * .3
final *= (np.exp(-np.arange(len(final)) / SR * .55) * np.minimum(np.arange(len(final)) / SR / .01, 1))[:, None]
put(music, final, END); put(send, final * .6, END)
m = int(SR * (DUR - END)); t = np.arange(m) / SR
put(bass, np.sin(2 * np.pi * hz(38) * t) * np.exp(-t * .9) * .7, END)

# ---------- mix: sidechain pump, reverb, glue ----------
sc = np.ones(N)
for k in kicks:
    i = int(k * SR); m = int(SR * .32)
    if i >= N: continue
    t = np.arange(min(m, N - i)) / SR
    sc[i:i + len(t)] = np.minimum(sc[i:i + len(t)], 1 - .62 * np.exp(-t / .09) * np.minimum(t / .004 + .3, 1))
music *= sc[:, None]; bass *= (.35 + .65 * sc)[:, None]; send *= sc[:, None]
L = int(SR * 2.2); t = np.arange(L) / SR
ir = np.stack([lp(rng.standard_normal(L), 6000), lp(rng.standard_normal(L), 6000)], 1) * np.exp(-t * 2.6)[:, None]
ir /= np.sqrt((ir ** 2).sum(0))
verb = np.stack([fftconvolve(send[:, c], ir[:, c])[:N] for c in range(2)], 1) * .6
mixed = drums * .9 + bass + music + fx + verb
mixed = np.stack([hp(mixed[:, c], 30) for c in range(2)], 1)
mixed /= np.max(np.abs(mixed))
mixed = np.tanh(mixed * 1.25) / np.tanh(1.25)            # glue
fade = np.clip((DUR - T) / 2.2, 0, 1); fadein = np.clip(T / .05, 0, 1)
mixed *= (fade * fadein)[:, None]
mixed *= 10 ** (-2 / 20) / np.max(np.abs(mixed))
out = os.path.join(os.path.dirname(__file__), "..", "audio")
os.makedirs(out, exist_ok=True)
wav = "/tmp/intro-jingle.wav"
with wave.open(wav, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mixed * 32767).astype("<i2").tobytes())
mp3 = os.path.normpath(os.path.join(out, "intro-jingle.mp3"))
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "160k", mp3], check=True)
print("wrote", mp3, f"{DUR}s (and {wav} for video editing)")
