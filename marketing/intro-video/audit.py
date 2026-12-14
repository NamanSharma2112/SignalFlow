"""Checks an exported MP4 against the brief and flags frames worth inspecting.

python audit.py file.mp4 --size 1920x1080 --fps 60 --seconds 10 --audio yes

It decodes every frame to a small grayscale image, reports isolated spikes in
frame-to-frame difference and near-black frames. It cannot judge type, claims
or whether the sound fits the picture.
"""
import json, subprocess, sys
import numpy as np


def arg(k, d=None):
    return sys.argv[sys.argv.index("--" + k) + 1] if "--" + k in sys.argv else d


path = sys.argv[1]
probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-count_frames", "-of", "json", path], capture_output=True, text=True, check=True).stdout)
v = next(s for s in probe["streams"] if s["codec_type"] == "video")
a = [s for s in probe["streams"] if s["codec_type"] == "audio"]
num, den = map(int, v["r_frame_rate"].split("/"))
fps = num / den
frames = int(v["nb_read_frames"])
dur = float(probe["format"]["duration"])
ok = True


def check(name, cond, detail):
    global ok
    ok &= cond
    print(f"{'PASS' if cond else 'FAIL'}  {name}: {detail}")


print(f"{path}\n  {v['codec_name']} {v['width']}x{v['height']} {v['pix_fmt']} {v.get('color_space','?')} {fps:g} fps, {frames} frames, {dur:.3f}s, audio: {', '.join(s['codec_name'] + ' ' + s['sample_rate'] + ' Hz ' + str(s['channels']) + 'ch' for s in a) or 'none'}")
if arg("size"):
    w, h = map(int, arg("size").split("x")); check("size", (v["width"], v["height"]) == (w, h), f"{v['width']}x{v['height']}")
if arg("fps"):
    check("frame rate", abs(fps - float(arg("fps"))) < 1e-6, f"{fps:g}")
if arg("seconds") and arg("fps"):
    want = round(float(arg("seconds")) * float(arg("fps"))); check("frame count", frames == want, f"{frames} (want {want})")
    check("duration", abs(dur - float(arg("seconds"))) < 0.05, f"{dur:.3f}s")
if arg("audio"):
    want = arg("audio") == "yes"; check("audio present", bool(a) == want, "yes" if a else "no")
check("pixel format", v["pix_fmt"] == "yuv420p", v["pix_fmt"])

W, H = 64, 36
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
img = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
diff = np.abs(np.diff(img, axis=0)).mean(axis=(1, 2))
med = np.median(diff) + 1e-6
spikes = [i + 1 for i in range(len(diff)) if diff[i] > 8 * med and diff[i] > 6 and (i == 0 or diff[i] > 2.5 * diff[i - 1]) and (i + 1 >= len(diff) or diff[i] > 2.5 * diff[i + 1])]
dark = [i for i, m in enumerate(img.mean(axis=(1, 2))) if m < 12]
print(f"INFO  isolated difference spikes at frames: {spikes or 'none'} (a cut or flash can be legitimate; inspect neighbours)")
print(f"INFO  near-black frames: {len(dark)}" + (f" ({dark[0]}..{dark[-1]})" if dark else ""))
print("OK" if ok else "CHECK FAILED")
sys.exit(0 if ok else 1)
