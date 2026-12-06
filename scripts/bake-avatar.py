"""Bake the Kaarna body, articulated arms, and eight modular hairstyles."""

import json
from pathlib import Path
from tempfile import NamedTemporaryFile

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
TAU = np.pi * 2
PART_BOTTOM = 30
PART_HEAD = 32
PART_HAIR = 33
PART_TOP = 35
PART_HAND = 36


def unit(vectors):
    return vectors / np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-8)


def soft(a, b, values):
    t = np.clip((values - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return np.asarray(a) + (np.asarray(b) - a) * t[..., None]


def curve(keyframes, count):
    control = np.asarray(keyframes)
    t = np.linspace(0, len(control) - 1, count)
    i = np.minimum(t.astype(int), len(control) - 2)
    a = control[np.maximum(0, i - 1)]
    b = control[i]
    c = control[i + 1]
    d = control[np.minimum(len(control) - 1, i + 2)]
    u = (t - i).reshape((-1,) + (1,) * (control.ndim - 1))
    return ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2
            + (-a + 3 * b - 3 * c + d) * u ** 3) * .5


def surface_normals(points):
    across = np.gradient(points, axis=1)
    along = np.gradient(points, axis=0)
    return unit(np.cross(across, along))


def garment_color(points, normals, light, dark):
    x, y, z = np.moveaxis(points, -1, 0)
    weave = .022 * np.sin(y * 640 + z * 410) * np.sin(x * 690 - y * 140)
    direction = np.clip(.63 + normals @ [-.29, .26, .21] + weave, 0, 1)
    return lerp(dark, light, direction)


def pack(points, normals, colors, radius, part, mask=None, shape=0):
    points = points.reshape(-1, 3)
    normals = normals.reshape(-1, 3)
    colors = np.broadcast_to(colors, points.shape).reshape(-1, 3)
    if mask is not None:
        selection = mask.ravel()
        points, normals, colors = points[selection], normals[selection], colors[selection]
    assert np.isfinite(points).all() and np.isfinite(normals).all()
    result = np.zeros((len(points), 16), dtype=np.uint8)
    result[:, :6] = np.rint(points * 4096).astype('<i2').view(np.uint8).reshape(-1, 6)
    result[:, 6:9] = np.rint(np.clip(colors, 0, 1) * 255).astype(np.uint8)
    result[:, 9] = part
    result[:, 10:12] = np.array([round(radius * 16384)], dtype='<u2').view(np.uint8)
    result[:, 12] = shape
    result[:, 13:16] = np.rint((np.clip(normals, -1, 1) * .5 + .5) * 255).astype(np.uint8)
    return result


def oval(center, dims, nx=58, ny=32, phase=0):
    a, b = np.meshgrid(np.linspace(-np.pi, np.pi, nx, endpoint=False) + phase,
                       np.linspace(.035, np.pi - .035, ny))
    directions = np.stack((np.sin(a) * np.sin(b), np.cos(b), np.cos(a) * np.sin(b)), axis=-1)
    return directions * dims + center, unit(directions / dims)


def tube(controls, radii, count=48, sectors=36, flatness=1):
    centers = curve(controls, count)
    radius = np.maximum(.00065, curve(radii, count))
    along = unit(np.gradient(centers, axis=0))
    across = unit(np.cross(along, [0, 0, 1]))
    up = unit(np.cross(across, along))
    a = np.linspace(-np.pi, np.pi, sectors, endpoint=False)[None, :]
    radial = across[:, None, :] * np.sin(a)[..., None] + up[:, None, :] * np.cos(a)[..., None] * flatness
    return centers[:, None, :] + radius[:, None, None] * radial, unit(radial), a


def contour(levels, samples=110, sectors=100, wrinkles=0):
    y = np.linspace(levels[0][0], levels[-1][0], samples)
    columns = np.asarray(levels).T
    x_center, z_center, width, depth = [np.interp(y, columns[0], row) for row in columns[1:]]
    a, h = np.meshgrid(np.linspace(-np.pi, np.pi, sectors, endpoint=False), y)
    creases = wrinkles * np.sin(a * 7 + h * 29) * np.cos(a * 4 - h * 270) ** 2
    x = x_center[:, None] + (width[:, None] + creases) * np.sin(a)
    z = z_center[:, None] + (depth[:, None] + creases) * np.cos(a)
    points = np.stack((x, h, z), axis=-1)
    return points, surface_normals(points)


def skin(points, normals, face=False):
    color = garment_color(points, normals, [.88, .68, .53], [.47, .31, .28])
    if not face:
        return color
    x, y, z = np.moveaxis(points, -1, 0)
    forward = soft(.008, .041, z)
    cheek = np.exp(-((abs(x) - .035) / .017) ** 2 - ((y - 1.073) / .015) ** 2)
    color = lerp(color, [.79, .46, .40], cheek * .24 * forward)
    beard = soft(1.070, 1.031, y + .33 * abs(x)) * forward
    chin = soft(.017, .045, abs(x)) * np.exp(-((y - 1.033) / .032) ** 2)
    stubble = .5 + .5 * np.sin(941 * x + 445 * y) * np.cos(482 * x - 602 * y)
    color = lerp(color, [.34, .27, .26], np.minimum(.66, beard * .54 + chin * .22) * (.78 + .22 * stubble))
    return color


def face():
    levels = [
        (.999, 0, .027, .003, .005), (1.010, 0, .022, .026, .027),
        (1.021, 0, .012, .043, .048), (1.035, 0, .005, .051, .059),
        (1.056, 0, .003, .055, .061), (1.079, 0, .000, .060, .064),
        (1.099, 0, -.003, .059, .065), (1.119, 0, -.004, .056, .064),
        (1.144, 0, -.004, .057, .059), (1.162, 0, -.007, .049, .053),
        (1.175, 0, -.009, .030, .034), (1.183, 0, -.008, .002, .003),
    ]
    points, _ = contour(levels, 130, 160)
    x, y, z = np.moveaxis(points, -1, 0)
    front = soft(.009, .058, z)
    sockets = np.exp(-((abs(x) - .023) / .0125) ** 2 - ((y - 1.094) / .011) ** 2)
    brow = np.exp(-((abs(x) - .023) / .022) ** 2 - ((y - 1.110) / .006) ** 2)
    bridge = np.exp(-(x / .0077) ** 2 - ((y - 1.088) / .019) ** 2)
    tip = np.exp(-(x / .010) ** 2 - ((y - 1.071) / .0063) ** 2)
    alae = np.exp(-((abs(x) - .0080) / .004) ** 2 - ((y - 1.067) / .0036) ** 2)
    cheeks = np.exp(-((abs(x) - .037) / .017) ** 2 - ((y - 1.075) / .017) ** 2)
    plane = np.exp(-((y - 1.052) / .047) ** 2) * np.exp(-(x / .039) ** 4)
    z += front * (-.008 * sockets + .0055 * brow + .014 * bridge + .0155 * tip + .008 * alae + .006 * cheeks + .007 * plane)
    normals = surface_normals(points)
    color = skin(points, normals, True)

    eye_x = (abs(x) - .0223) / .013
    eye_y = (y - (1.0945 + .002 * eye_x)) / (.001 + .0052 * np.maximum(0, 1 - abs(eye_x) ** 1.45))
    iris = np.hypot((abs(x) - .0220) / .0054, (y - 1.0946) / .0055)
    amplitude = np.clip(1.3 - abs(eye_y), 0, 1) * (abs(eye_x) < 1)
    visible = soft(.013, .045, z)
    eyes = amplitude * visible
    eye_color = lerp([.84, .81, .74], [.29, .48, .43], 1 - soft(.85, 1.03, iris))
    eye_color = lerp(eye_color, [.065, .069, .064], 1 - soft(.30, .52, iris))
    glint = np.exp(-((abs(x) - .020) / .0018) ** 2 - ((y - 1.0967) / .0018) ** 2)
    eye_color = lerp(eye_color, [.97, .94, .81], glint)
    color = lerp(color, eye_color, np.minimum(1, eyes * 1.8))
    eyeliner = np.exp(-((eye_y - .89) / .31) ** 2) * (abs(eye_x) < 1)
    color = lerp(color, [.27, .17, .15], visible * eyeliner * .84)
    arch = 1.109 + .005 * (1 - np.minimum(1, eye_x ** 2)) - .0015 * eye_x
    brow_hairs = .78 + .22 * np.sin(x * 2160 + y * 70)
    eyebrow = np.exp(-((y - arch) / .0022) ** 2) * np.maximum(0, 1 - abs(eye_x * .77) ** 4)
    color = lerp(color, [.23, .144, .12], visible * eyebrow * brow_hairs)
    nostrils = np.exp(-((abs(x) - .0076) / .0027) ** 2 - ((y - 1.0649) / .00155) ** 2)
    color = lerp(color, [.25, .139, .136], visible * nostrils * .72)

    mx = abs(x) / .018
    smile = 1.0395 + .0013 * np.minimum(1, mx ** 1.8)
    lip_taper = np.maximum(0, 1 - mx ** 1.6)
    lip_y = (y - smile) / (.0005 + lip_taper * .0032)
    lip = np.exp(-np.power(abs(lip_y), 3)) * lip_taper
    color = lerp(color, [.65, .365, .32], visible * lip * .56)
    line = np.exp(-((y - smile) / .0009) ** 2) * (mx < 1)
    color = lerp(color, [.25, .12, .12], visible * line * .73)
    # Dark skin and beard remain separate from selectable hair tint. The eyewear anchor is at y=1.095.
    patches = [pack(points, normals, color.reshape(-1, 3), .00208, PART_HEAD)]
    for sign in (-1, 1):
        ear, ear_n = oval([sign * .057, 1.067, -.0005], [.011, .023, .017], 49, 41)
        center = np.exp(-((ear[..., 1] - 1.069) / .012) ** 2 - ((ear[..., 2] - .008) / .008) ** 2)
        ear_color = lerp(skin(ear, ear_n), [.53, .28, .24], center * .68)
        patches.append(pack(ear, ear_n, ear_color.reshape(-1, 3), .002, PART_HEAD))
    neck, normal = contour([(.896, 0, -.004, .076, .022), (.914, 0, -.002, .069, .026),
                            (.930, 0, .000, .048, .022), (.953, 0, .002, .029, .023),
                            (1.031, 0, -.002, .027, .024)], 60, 110)
    patches.append(pack(neck, normal, skin(neck, normal).reshape(-1, 3), .00295, PART_HEAD))
    return np.concatenate(patches)


def base_clothing():
    points, normal = contour([(.585, 0, 0, .074, .049), (.65, 0, 0, .074, .049),
                              (.715, 0, 0, .073, .047), (.80, 0, 0, .087, .054),
                              (.87, 0, .001, .115, .063), (.902, 0, .001, .116, .044),
                              (.931, 0, .002, .086, .029), (.950, 0, .003, .032, .027)],
                             113, 118, .0015)
    x, y, z = np.moveaxis(points, -1, 0)
    placket = (1 - soft(.002, .006, abs(x))) * soft(.008, .035, z)
    grooves = .58 + .28 * np.cos(y * 270)
    top = garment_color(points, normal, [.42, .405, .365], [.155, .164, .17])
    top = lerp(top, [.15, .16, .174], placket * grooves)
    top = lerp(top, [.19, .22, .23], soft(.929, .948, y) * .77)
    pieces = [pack(points, normal, top.reshape(-1, 3), .0043, PART_TOP)]
    for side in (-1, 1):
        pts, nr = contour([(.055, side * .05, -.014 * side, .027, .029),
                           (.15, side * .049, -.01 * side, .027, .030),
                           (.285, side * .047, -.003 * side, .038, .034),
                           (.40, side * .044, -.001 * side, .041, .042),
                           (.535, side * .042, 0, .046, .044),
                           (.626, side * .036, .001, .044, .049),
                           (.664, side * .036, .001, .039, .048)], 94, 90, .0018)
        texture = garment_color(pts, nr, [.237, .276, .305], [.08, .104, .124])
        pieces.append(pack(pts, nr, texture.reshape(-1, 3), .004, PART_BOTTOM))
        pts, nr = oval([side * .05, .037, .019 - side * .013], [.034, .032, .071], 67, 39)
        texture = garment_color(pts, nr, [.253, .233, .218], [.080, .072, .080])
        pieces.append(pack(pts, nr, texture.reshape(-1, 3), .004, PART_BOTTOM))
    return np.concatenate(pieces)


def arm(side):
    if side == 1:
        route = [[0, .004, 0], [.024, -.114, .014], [.052, -.153, .098]]
        palm = [.056, -.154, .112]
        fingers = [
            [[.043, -.150, .105], [.036, -.138, .118], [.045, -.142, .128]],
            [[.051, -.146, .117], [.049, -.150, .134], [.046, -.159, .143]],
            [[.057, -.151, .119], [.059, -.155, .139], [.054, -.169, .146]],
            [[.063, -.156, .117], [.065, -.163, .134], [.059, -.175, .141]],
            [[.067, -.163, .113], [.068, -.169, .127], [.062, -.179, .133]],
        ]
    else:
        route = [[0, .004, 0], [-.029, -.116, .012], [-.022, -.193, .056]]
        palm = [-.022, -.205, .067]
        fingers = [
            [[-.013, -.196, .064], [-.007, -.209, .075], [-.004, -.220, .083]],
            [[-.012, -.209, .070], [-.011, -.226, .079], [-.010, -.241, .086]],
            [[-.020, -.216, .071], [-.019, -.234, .079], [-.018, -.247, .085]],
            [[-.027, -.215, .069], [-.027, -.233, .077], [-.027, -.244, .082]],
            [[-.034, -.211, .063], [-.034, -.227, .068], [-.033, -.237, .076]],
        ]
    points, normals, _ = tube(route, [.023, .018, .0128], 83, 60, .98)
    records = [pack(points, normals, skin(points, normals).reshape(-1, 3), .003, PART_HAND)]
    points, normals = oval(palm, [.013, .014, .016], 60, 36)
    records.append(pack(points, normals, skin(points, normals).reshape(-1, 3), .0028, PART_HAND))
    for path in fingers:
        points, normals, _ = tube(path, [.0046, .0042, .0029], 30, 30)
        records.append(pack(points, normals, skin(points, normals).reshape(-1, 3), .0019, PART_HAND))
    points, normals = oval([0, .004, 0], [.024, .026, .023], 61, 43)
    records.append(pack(points, normals, skin(points, normals).reshape(-1, 3), .003, PART_HAND))
    return np.concatenate(records)


def hair_tone(points, normal, pattern, accent=0):
    # Gray diffuse hair is tinted in the actor shader. Keep both ridges and troughs in the source.
    y = points[..., 1]
    angle = np.arctan2(points[..., 0], points[..., 2] + .013)
    crest = np.exp(-((y - 1.163 + .006 * np.sin(angle * 2)) / .017) ** 2)
    strand = (.5 + .5 * np.cos(pattern)) ** 4
    light = np.clip(.35 + normal @ [-.13, .29, .15] + crest * .19 + strand * .18 + accent, .15, .97)
    return np.repeat(light[..., None], 3, axis=-1)


def hair_cap(kind):
    # Every cap has a real face opening and a closed crown; no near-coplanar part behind the eyes.
    is_female = kind.startswith('f')
    width = .067 if is_female else .065
    height = .101 if is_female else .094
    depth = .071 if is_female else .073
    center_y = 1.100
    if kind == 'm2':
        width, height, depth = .068, .093, .074
    elif kind in ('m1', 'm3'):
        height += .009
    controls = {
        'f1': [1.124, 1.124, 1.119, 1.084, 1.044, 1.042],
        'f2': [1.153, 1.144, 1.133, 1.078, 1.040, 1.061],
        'f3': [1.140, 1.136, 1.127, 1.109, 1.081, 1.072],
        'f4': [1.143, 1.144, 1.134, 1.107, 1.080, 1.067],
        'm1': [1.156, 1.143, 1.136, 1.108, 1.077, 1.059],
        'm2': [1.151, 1.151, 1.143, 1.125, 1.081, 1.076],
        'm3': [1.151, 1.152, 1.132, 1.092, 1.053, 1.039],
        'm4': [1.146, 1.148, 1.141, 1.115, 1.078, 1.066],
    }
    a, t = np.meshgrid(np.linspace(-np.pi, np.pi, 133, endpoint=False), np.linspace(.025, 1, 55))
    bottom = np.interp(abs(a), [0, .62, .92, 1.43, 2.26, np.pi], controls[kind])
    strand = a * (51 if kind != 'm2' else 133) + np.sin(t * np.pi) * (9 if kind == 'm1' else 3.9)
    bottom += (.0032 if kind in ('f1', 'm3') else .0012) * np.cos(strand)
    b = np.arccos(np.clip((bottom - center_y) / height, -.98, .98)) * t
    bulge = (.0011 if kind != 'm2' else .00065) * np.sin(strand) * np.sin(b)
    z = -.003 + np.cos(a) * np.sin(b) * (depth + bulge)
    x = np.sin(a) * np.sin(b) * (width + bulge)
    y = center_y + np.cos(b) * height
    # Stretch the front plane of the hair near the hairline of the compatible Nyx/Lilith heads.
    z += np.maximum(0, np.cos(a)) * soft(.53, .98, t) * (.012 if is_female or kind == 'm2' else .004)
    shape = np.stack((x, y, z), axis=-1)
    normal = -surface_normals(shape)
    color = hair_tone(shape, normal, strand, -.055 if kind == 'm2' else 0)
    return pack(shape, normal, color.reshape(-1, 3), .0031, PART_HAIR)


def lock(route, widths, variant=0, flatness=.72):
    positions, normals, a = tube(route, widths, 52, 25, flatness)
    knots = np.linspace(0, 1, len(positions))[:, None]
    pattern = a * 11 + knots * 7 * np.sin(a) + variant * .7
    color = hair_tone(positions, normals, pattern)
    return pack(positions, normals, color.reshape(-1, 3), .00308, PART_HAIR)


def braid(route, radii):
    center = curve(route, 137)
    radius = curve(radii, len(center))
    u = np.linspace(0, 1, len(center))
    axis = unit(np.gradient(center, axis=0))
    right = unit(np.cross(axis, [0, 0, 1]))
    forward = unit(np.cross(right, axis))
    chunks = []
    for i in range(3):
        phase = u * TAU * 8 + i * TAU / 3
        path = center + .52 * radius[:, None] * (np.cos(phase)[:, None] * right + np.sin(phase)[:, None] * forward)
        pts, nr, a = tube(path, radius * .57, 147, 17, .86)
        tonal = hair_tone(pts, nr, a * 8 + i)
        chunks.append(pack(pts, nr, tonal.reshape(-1, 3), .00235, PART_HAIR))
    return chunks


def hairstyle(kind):
    sections = [hair_cap(kind)]
    if kind == 'm1':
        for i in range(9):
            step = (i - 4) / 4
            sections.append(lock([[step * .037, 1.196 - .006 * step * step, .002],
                                  [-.013 + step * .038, 1.197 - .014 * step * step, .034],
                                  [-.036 + step * .031, 1.171 - .020 * abs(step), .057],
                                  [-.047 + step * .015, 1.141 - .007 * step, .044]],
                                 [.0118, .013, .0096, .0013], i))
    if kind in ('f1', 'f2', 'm3'):
        for sign in (-1, 1):
            for i in range(6):
                offset = (i - 2.5) * .0038
                if kind == 'f2':
                    route = [[sign * .022, 1.193, .005 - i * .006],
                             [sign * (.063 + offset), 1.142, .044 - .014 * i],
                             [sign * (.067 + offset), 1.071, .054 - .017 * i],
                             [sign * (.083 + offset), .980, .032 - .026 * i],
                             [sign * (.079 + offset * 1.5), .891, .058 - .029 * i],
                             [sign * (.097 + offset * 1.7), .796 + .009 * i, .029 - .022 * i]]
                    widths = [.012, .017, .019, .018, .011, .0008]
                elif kind == 'f1':
                    route = [[sign * (.007 + i * .009), 1.192 - i * .003, .020 - .006 * i],
                             [sign * (.027 + i * .008), 1.163 + i * .003, .056 - .009 * i],
                             [sign * (.044 + i * .005), 1.123 + i * .004, .065 - .011 * i],
                             [sign * (.060 + offset), 1.051 + i * .004, .036 - .014 * i],
                             [sign * (.065 + offset), 1.012 + .004 * i, .019 - .016 * i]]
                    widths = [.012, .014, .013, .012, .0008]
                else:
                    route = [[sign * (.008 + i * .003), 1.198 - i * .002, .028 - .010 * i],
                             [sign * (.031 + i * .006), 1.183 - i * .003, .051 - .011 * i],
                             [sign * (.050 + i * .003), 1.153 - i * .004, .055 - .014 * i],
                             [sign * (.054 + i * .002), 1.106 - i * .004, .033 - .014 * i]]
                    widths = [.010, .013, .012, .0011]
                sections.append(lock(route, widths, i))
        if kind in ('f1', 'f2'):
            for j in range(7):
                xx = (j - 3) * .0205
                end = .797 if kind == 'f2' else 1.025
                sections.append(lock([[xx * .48, 1.176, -.055], [xx * .83, 1.125, -.074],
                                      [xx, (1.07 + end) / 2, -.084],
                                      [xx * .94 + .007 * np.sin(j), end + .003 * abs(j - 3), -.067]],
                                     [.019, .021, .021, .0065 if kind == 'f1' else .0012], j))
    if kind in ('m4', 'f3'):
        size = [.036, .035, .033] if kind == 'm4' else [.025, .023, .028]
        center = [.005, 1.108, -.091] if kind == 'm4' else [.012, 1.150, -.082]
        points, normal = oval(center, size)
        shade = 33 * np.arctan2(points[..., 0] - center[0], points[..., 2] - center[2]) + points[..., 1] * 118
        sections.append(pack(points, normal, hair_tone(points, normal, shade).reshape(-1, 3), .0029, PART_HAIR))
        if kind == 'f3':
            for i in range(8):
                dx = (i - 3.5) * .006
                sections.append(lock([[.010 + dx * .35, 1.157, -.092], [.030 + dx, 1.136, -.125],
                                      [.064 + dx, 1.063, -.119], [.081 + dx, .962, -.105],
                                      [.113 + dx, .834 + i * .005, -.077 + dx]],
                                     [.010, .012, .0125, .012, .0008], i))
    if kind == 'f4':
        sections.extend(braid([[.048, 1.075, .011], [.066, 1.141, .019], [.043, 1.178, .037],
                               [.004, 1.190, .032], [-.046, 1.168, -.002], [-.066, 1.114, -.021],
                               [-.036, 1.054, -.066]], [.010, .011, .011, .011, .010, .009, .004]))
        sections.extend(braid([[-.046, 1.064, -.048], [-.069, 1.016, -.010], [-.081, .978, .022],
                               [-.077, .924, .047], [-.080, .839, .040]], [.012, .015, .014, .011, .004]))
    return np.concatenate(sections)


def main():
    actors = ROOT / 'public/cards/actors'
    actors.mkdir(parents=True, exist_ok=True)
    base = face()
    male = np.concatenate([base, base_clothing()])
    right, left = arm(1), arm(-1)
    parts = {'avatar_m': male, 'avatar_m_dressed': base, 'avatar_m_arm_r': right, 'avatar_m_arm_l': left}
    for profile in ('f', 'm'):
        for style in range(1, 5):
            parts[f'hair_{profile}_{style}'] = hairstyle(profile + str(style))
    manifest = {}
    offset = 0
    for key, vertices in parts.items():
        assert len(vertices) > 0 and vertices.shape[1] == 16
        manifest[key] = [offset, len(vertices)]
        offset += vertices.nbytes
    assert manifest == json.loads((ROOT / 'src/overlay/avatarParts.json').read_text(encoding='utf-8'))
    with NamedTemporaryFile(dir=actors, delete=False) as file:
        temporary = Path(file.name)
        try:
            for vertices in parts.values():
                file.write(vertices.tobytes())
        except BaseException:
            file.close()
            temporary.unlink(missing_ok=True)
            raise
    try:
        temporary.replace(actors / 'gear-avatar.splatbin')
    finally:
        temporary.unlink(missing_ok=True)
    print(f'{len(parts)} rig parts, {offset // 16:,} encoded splats')


if __name__ == '__main__':
    main()
