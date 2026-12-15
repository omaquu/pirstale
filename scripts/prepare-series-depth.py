"""Produce aligned L8 parallax maps from the final runtime WebPs, locally and offline."""
import argparse
import os
from pathlib import Path
import sys
import tempfile


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source', type=Path)
    p.add_argument('--ids', nargs='+', required=True)
    p.add_argument('--weights', type=Path, default=Path('C:/AI PBR Creator/depthanythingv3large.safetensors'))
    local = Path(os.environ.get('LOCALAPPDATA', '.'))
    p.add_argument('--packages', type=Path, default=local/'AI PBR Creator/Reconstruction/da3/Lib/site-packages')
    p.add_argument('--overwrite', action='store_true')
    opts = p.parse_args()
    sources = {f.stem: f for f in opts.source.glob('*.webp')}
    if not set(opts.ids) <= sources.keys():
        p.error('Unknown artwork: ' + str(set(opts.ids) - sources.keys()))
    dest = opts.source/'depth'
    jobs = [(sources[k], dest/(k+'.png')) for k in sorted(set(opts.ids))]
    if not opts.overwrite and any(path.exists() for _, path in jobs):
        p.error('Depth exists; pass --overwrite to replace')
    os.environ.update(HF_HUB_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1', TRANSFORMERS_OFFLINE='1')
    sys.path.append(str(opts.packages))
    import numpy as np
    from PIL import Image
    import torch
    from safetensors.torch import load_file
    from depth_anything_3.cfg import create_object, load_config
    from depth_anything_3.registry import MODEL_REGISTRY
    from depth_anything_3.utils.io.input_processor import InputProcessor
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    torch.set_num_threads(min(8, os.cpu_count() or 1))
    model = create_object(load_config(MODEL_REGISTRY['da3mono-large']))
    weights = {k.removeprefix('model.'): v for k, v in load_file(str(opts.weights), device='cpu').items()}
    model.load_state_dict(weights, strict=True)
    print('DA3MONO-LARGE', len(weights), 'tensors', torch.cuda.get_device_name() if device=='cuda' else device)
    del weights
    model.eval().to(device)
    processor = InputProcessor()
    dest.mkdir(exist_ok=True)
    with torch.inference_mode(), tempfile.TemporaryDirectory(dir=dest) as tmp:
        for src, dst in jobs:
            torch.manual_seed(42)
            with Image.open(src) as im:
                rgb = im.convert('RGB')
            pixels, _, _ = processor([rgb], process_res=924, process_res_method='upper_bound_resize', num_workers=1)
            z = model(pixels[None].to(device))['depth'].float().squeeze()
            if z.ndim != 2 or not torch.isfinite(z).all() or z.min() <= 0:
                raise ValueError(f'Invalid depth: {src}')
            disparity = torch.nn.functional.interpolate(z.reciprocal()[None,None], size=(rgb.height,rgb.width), mode='bilinear', align_corners=False)[0,0].cpu().numpy()
            lo, hi = np.percentile(disparity, [0.5,99.5])
            if not hi > lo:
                raise ValueError(f'Flat depth: {src}')
            gray = np.rint(255*np.clip((disparity-lo)/(hi-lo),0,1)).astype(np.uint8)
            file = Path(tmp)/dst.name
            Image.fromarray(gray).save(file)
            with Image.open(file) as check:
                if check.mode != 'L' or check.size != rgb.size or not np.array_equal(np.asarray(check),gray):
                    raise ValueError(f'Invalid PNG: {src}')
            print(src.name, rgb.size, 'L8 white near', flush=True)
        for _, dst in jobs:
            (Path(tmp)/dst.name).replace(dst)


if __name__ == '__main__':
    main()
