"""Web copies of the auction emperor's Depth Studio video (colour, depth, mask, poster).

Depth Studio keeps the video with a flat #808080 background and removes it only in its viewer
(photo.json: Background Color #808080, Tolerance 0.043, Softness 0.076). The mask here applies the
same key per frame: max channel distance from the key colour, smoothstep over tolerance..+softness,
then background speckles that do not touch the frame edge are filled.

Usage: python scripts/auction-emperor/make_web_video.py <depth studio photo folder> <output folder>
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

HEIGHT = 720
COMMON = ["-an", "-c:v", "libx264", "-preset", "slow", "-b:v", "2M", "-maxrate", "2.5M", "-bufsize", "4M",
          "-pix_fmt", "yuv420p", "-movflags", "+faststart"]


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def key_mask(frame, color, tolerance, softness):
    rgb = frame[..., ::-1].astype(np.float32) / 255
    key = np.array([int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)
    x = np.clip((np.abs(rgb - key).max(2) - tolerance) / max(softness, 1e-6), 0, 1)
    alpha = x * x * (3 - 2 * x)
    # Background regions not connected to the frame edge are holes in the figure (shiny highlights).
    background = (alpha < 0.5).astype(np.uint8)
    count, labels = cv2.connectedComponents(background)
    edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    holes = (background == 1) & ~np.isin(labels, edge)
    alpha[holes] = 1
    return (alpha * 255).round().astype(np.uint8)


def main():
    source, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    settings = json.loads((source / "photo.json").read_text(encoding="utf-8"))["Background"]
    scale = f"scale=-2:{HEIGHT}:flags=lanczos"

    ffmpeg("-i", str(source / "source.mp4"), "-vf", scale, *COMMON, str(out / "emperor-color.mp4"))
    ffmpeg("-i", str(source / "base" / "depth.webm"), "-vf", f"{scale},format=gray,format=yuv420p",
           *COMMON, str(out / "emperor-depth.mp4"))

    capture = cv2.VideoCapture(str(source / "source.mp4"))
    width, height = int(capture.get(3)), int(capture.get(4))
    fps = capture.get(5)
    pipe = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray",
                             "-s", f"{width}x{height}", "-r", str(fps), "-i", "-",
                             "-vf", f"{scale},format=yuv420p", *COMMON, str(out / "emperor-mask.mp4")],
                            stdin=subprocess.PIPE)
    frames = 0
    while True:
        ok, frame = capture.read()
        if not ok:
            break
        if frames == 0:
            small = cv2.resize(frame, (round(width * HEIGHT / height / 2) * 2, HEIGHT), interpolation=cv2.INTER_AREA)
            cv2.imwrite(str(out / "emperor-poster.png"), small)
        pipe.stdin.write(key_mask(frame, settings["Color"], settings["Tolerance"], settings["Softness"]).tobytes())
        frames += 1
    pipe.stdin.close()
    if pipe.wait():
        raise SystemExit("mask encode failed")
    print(f"{frames} frames, {width}x{height} @ {fps} fps")


if __name__ == "__main__":
    main()
