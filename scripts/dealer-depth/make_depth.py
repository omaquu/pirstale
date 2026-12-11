"""Depth map for the roulette dealer, made exactly as Depth Studio makes one.

Runs the still-image path of Depth Studio's own worker (AI PBR Creator) with the
"Depth · V2 Base" model (depth-anything/Depth-Anything-V2-Base-hf) from the local
Hugging Face cache: transparent pixels are filled with the median colour, depth is
estimated, normalised to the 1st..99th percentile inside the alpha mask, brighter
= nearer, saved as 16-bit grayscale PNG at the source size. Edge softening (on by
default, see soften_edges) removes the spiky rim; --edge-softness 0 gives the raw
map with a black background.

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
    parser.add_argument("--edge-softness", type=float, default=1.0,
                        help="0 = raw Depth Studio map (black background), 1 = Depth Studio default softening")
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
    scene = soften_edges(scene, mask, args.edge_softness) if args.edge_softness > 0 else np.where(mask, scene, 0)
    worker.save_depth(args.output, scene)
    print(f"{args.output} {scene.shape[1]}x{scene.shape[0]} edge_softness={args.edge_softness} model={core.DEPTH_MODEL}")


def soften_edges(depth, mask, softness):
    """Edge softening (Depth Studio "Reunojen pehmennys" = 1 by default).

    A hard step from the figure to a black background turns into spikes and walls
    when the map displaces a mesh or places splats. Instead:
      * inside a band along the silhouette the noisy edge depth is blended toward a
        mask-aware blur, so the rim is smooth;
      * outside the figure the rim depth is carried outward and then eased to 0 over
        a second band, so there is no cliff right at the alpha edge.
    """
    import cv2
    import numpy as np

    h, w = mask.shape
    band = max(2.0, softness * min(h, w) / 40.0)  # ~26 px at 1024 wide
    m = mask.astype(np.float32)

    def masked_blur(values, sigma):
        num = cv2.GaussianBlur(values * m, (0, 0), sigma)
        den = cv2.GaussianBlur(m, (0, 0), sigma)
        return num / np.maximum(den, 1e-6), den

    inside = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5)
    outside = cv2.distanceTransform((~mask).astype(np.uint8), cv2.DIST_L2, 5)

    smooth, _ = masked_blur(depth, band * 0.5)
    t = np.clip(inside / band, 0.0, 1.0)
    rim = t * t * (3 - 2 * t)  # smoothstep: 0 at the silhouette, 1 one band inside
    result = depth * rim + smooth * (1 - rim)

    # Carry the rim depth outward (normalised convolution at growing scales).
    fill = np.zeros_like(depth)
    filled = np.zeros_like(depth)
    for sigma in (band * 0.5, band, band * 2, band * 4, band * 8):
        value, weight = masked_blur(np.where(mask, result, 0).astype(np.float32), sigma)
        take = (weight > 1e-3) & (filled == 0)
        fill[take] = value[take]
        filled[take] = 1
    u = np.clip(outside / (band * 2), 0.0, 1.0)
    fade = 1 - u * u * (3 - 2 * u)
    out = np.where(mask, result, fill * fade)
    return np.clip(out, 0.0, 1.0).astype(np.float32)


if __name__ == "__main__":
    main()
