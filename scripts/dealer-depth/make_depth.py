"""Depth map for the roulette dealer, made exactly as Depth Studio makes one.

Runs the still-image path of Depth Studio's own worker (AI PBR Creator) with the
"Depth · V2 Base" model (depth-anything/Depth-Anything-V2-Base-hf) from the local
Hugging Face cache: transparent pixels are filled with the median colour, depth is
estimated, normalised to the 1st..99th percentile inside the alpha mask, brighter
= nearer, background 0, saved as 16-bit grayscale PNG at the source size.

Usage:
    python scripts/dealer-depth/make_depth.py [--worker DIR] [--source PNG] [--output PNG]
"""
import argparse
import os
import sys
from pathlib import Path

os.environ.setdefault("HF_HUB_OFFLINE", "1")  # use the cached model only, never download

HERE = Path(__file__).resolve().parent
DEFAULT_WORKER = Path(os.environ.get("LOCALAPPDATA", "")) / "AI PBR Creator" / "Depth Studio" / "worker"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--worker", type=Path, default=DEFAULT_WORKER)
    parser.add_argument("--source", type=Path, default=HERE / "source.png")
    parser.add_argument("--output", type=Path, default=HERE / "depth.png")
    args = parser.parse_args()

    sys.path.insert(0, str(args.worker))
    import numpy as np
    import depth_worker as worker
    core = worker.core

    core.DEPTH_MODEL = worker.fetch_model(worker.MODEL_IDS["base"])
    rgba = core.read_rgba(str(args.source))
    rgb, alpha = rgba[..., :3], rgba[..., 3]
    mask = alpha > 24
    if not mask.any():
        raise ValueError("source is fully transparent")
    model_rgb = rgb.copy()
    model_rgb[~mask] = np.median(rgb[mask], axis=0)
    depth = worker.estimate_depth(model_rgb, False)
    scene = core._normalize(depth, mask)
    scene[~mask] = 0
    worker.save_depth(args.output, scene)
    print(f"{args.output} {scene.shape[1]}x{scene.shape[0]} model={core.DEPTH_MODEL}")


if __name__ == "__main__":
    main()
