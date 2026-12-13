"""Import verified Hermes ImageGen PNGs using the 466x304 card aperture. Requires Pillow."""
from pathlib import Path
import hashlib
import json
import sys
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'public/cards/boss-art'


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def prepare(source, ids):
    TARGET.mkdir(parents=True, exist_ok=True)
    art = {}
    for key in ids:
        image = source / f'{key}.png'
        meta = json.loads(image.with_suffix('.json').read_text(encoding='utf-8'))
        if meta['provider'] != 'openai-codex' or meta['sha256'] != digest(image):
            raise ValueError(f'Unverified generation: {key}')
        target = TARGET / f'{key}.webp'
        with Image.open(image) as im:
            if im.format != 'PNG' or im.width < 932 or im.height < 608:
                raise ValueError(f'Unexpected source: {key} {im.size}')
            im.load()
            if 'A' in im.getbands() and im.getchannel('A').getextrema()[0] != 255:
                raise ValueError(f'Expected an opaque illustration: {key}')
            normalized = ImageOps.fit(im.convert('RGB'), (932,608), method=Image.Resampling.LANCZOS, centering=(.5, 0 if key == 'muumipappa' else .4))
            normalized.save(target, format='WEBP', quality=91, method=6)
            art[key] = {'source': image.name, 'size': list(im.size), 'sha256': meta['sha256'],
                        'provider': meta['provider'], 'requested_tier': meta['model'],
                        'prompt': meta['prompt'], 'runtime': target.relative_to(ROOT).as_posix(),
                        'webp_sha256': digest(target), **({'input_image_count':meta['input_image_count']} if meta.get('input_image_count') else {})}
        print(key, target.stat().st_size)
    if len({v['sha256'] for v in art.values()}) != len(ids):
        raise ValueError('Duplicate artwork')
    return art


if __name__ == '__main__':
    source = Path(sys.argv[1])
    expected = sorted(f.stem for f in (ROOT / 'public/cards/boss-seals').glob('*.svg'))
    ids = sys.argv[2:] or expected
    if not ids or not set(ids) <= set(expected):
        raise ValueError('Unknown boss id')
    records = prepare(source, ids)
    if sorted(ids) == expected:
        (ROOT / 'docs/boss-art.json').write_text(json.dumps(records, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
