"""Encode a rig-space Gaussian splat part for the Perusasu loader."""

import gzip
from pathlib import Path
import struct

import numpy as np


OUTPUT = Path(__file__).resolve().parents[1] / 'public/cards/actors/perusasu'


def write_part(name, centers, scales, colors, alpha, quaternions, tags):
    count = len(centers)
    assert count == len(scales) == len(colors) == len(tags)
    scale = np.broadcast_to(scales, (count, 3))
    quat = quaternions * np.where(quaternions[:, 3:4] < 0, -1, 1)
    data = b''.join((
        struct.pack('<I', count), np.rint(centers.T*8192).astype('<i2').tobytes(),
        np.rint(scale.T*3800).clip(1,255).astype('u1').tobytes(),
        np.rint(colors.T*255).clip(0,255).astype('u1').tobytes(),
        np.rint(alpha*255).clip(1,255).astype('u1').tobytes(),
        np.rint(quat[:,:3].T*127).clip(-127,127).astype('i1').tobytes(), tags.astype('u1').tobytes()))
    assert len(data) == 4 + 17*count and np.isfinite(centers).all()
    (OUTPUT / (name+'.splat.gz')).write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
    print(name, count)
