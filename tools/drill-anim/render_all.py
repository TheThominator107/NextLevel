# python3 render_all.py <shard> <nshards> : renders every drill in en and es (skips finished ones)
import json, os, subprocess, sys
from playwright.sync_api import sync_playwright
shard, n = int(sys.argv[1]), int(sys.argv[2])
ids = [d["id"] for d in json.load(open("./list.json"))]
jobs = [(i, l) for i in ids for l in ("en", "es")][shard::n]
FPS = 30
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto("file://" + os.path.abspath("page2.html")); pg.wait_for_timeout(400)
    for i, lang in jobs:
        out = f"./out/{lang}/{i}.mp4"
        if os.path.exists(out): continue
        dur = pg.evaluate(f"renderAt('{i}', 0, '{lang}')")
        nf = round(dur * FPS); tmp = out + ".tmp.mp4"
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
            "-vf", "scale=960:540:flags=lanczos", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
        for k in range(nf):
            pg.evaluate(f"renderAt('{i}', {k / FPS}, '{lang}')")
            shot = pg.screenshot(type="jpeg", quality=90)
            ff.stdin.write(shot)
            if k == round(nf * 0.3):
                open(f"./out/{lang}/{i}.poster.jpg.tmp", "wb").write(shot)
        ff.stdin.close()
        if ff.wait() == 0:
            os.replace(tmp, out)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"./out/{lang}/{i}.poster.jpg.tmp", "-vf", "scale=640:360", "-q:v", "6", f"./out/{lang}/{i}.jpg"])
            os.remove(f"./out/{lang}/{i}.poster.jpg.tmp")
        print(i, lang, nf, flush=True)
