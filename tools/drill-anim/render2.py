# python3 render2.py <shard> <nshards> [ids...] : 60 fps; clips whose end doesn't match their start blend into the start so they loop smoothly
import io, json, os, subprocess, sys
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
shard, n = int(sys.argv[1]), int(sys.argv[2])
only = sys.argv[3:]
ids = only or [d["id"] for d in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "list.json")))]
jobs = [(i, l) for i in ids for l in ("en", "es")][shard::n]
FPS, X = 60, 0.4
smooth = lambda x: x * x * (3 - 2 * x)
OUT = os.environ.get("OUT", "out2")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto("file://" + os.path.abspath("page2.html")); pg.wait_for_timeout(400)
    shot = lambda i, lang, t, m="all": (pg.evaluate(f"renderAt('{i}', {t}, '{lang}', '{m}')"), pg.screenshot(type="jpeg", quality=92) if m != "over" else pg.screenshot(type="png", omit_background=True))[1]
    img = lambda b_: Image.open(io.BytesIO(b_)).convert("RGB")
    for i, lang in jobs:
        os.makedirs(f"{OUT}/{lang}", exist_ok=True)
        out = f"{OUT}/{lang}/{i}.mp4"
        if os.path.exists(out) and not only: continue
        L = pg.evaluate(f"renderAt('{i}', 0, '{lang}')")
        a, z = img(shot(i, lang, 0)).resize((320, 180)), img(shot(i, lang, L - 1e-3)).resize((320, 180))
        diff = sum(ImageStat.Stat(ImageChops.difference(a, z)).mean) / 3
        blend = diff > 2.5
        Lv = L - X if blend else L
        nf = round(Lv * FPS); tmp = out + ".tmp.mp4"
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
            "-vf", "scale=960:540:flags=lanczos", "-c:v", "libx264", "-preset", "veryfast", "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
        poster = None
        for k in range(nf):
            t = k / FPS
            fr = shot(i, lang, t)
            if blend and t < X:
                w = smooth(t / X)
                mix = Image.blend(img(shot(i, lang, t + L - X, "bare")), img(shot(i, lang, t, "bare")), w)
                ov = Image.open(io.BytesIO(shot(i, lang, t, "over"))).convert("RGBA"); mix = mix.convert("RGBA"); mix.alpha_composite(ov)
                bio = io.BytesIO(); mix.convert("RGB").save(bio, "JPEG", quality=92); fr = bio.getvalue()
            ff.stdin.write(fr)
            if k == round(nf * 0.3): poster = fr
        ff.stdin.close()
        if ff.wait() == 0:
            os.replace(tmp, out)
            img(poster).resize((640, 360), Image.LANCZOS).save(f"{OUT}/{lang}/{i}.jpg", "JPEG", quality=78)
        print(i, lang, nf, "blend" if blend else "loop", round(diff, 1), flush=True)
