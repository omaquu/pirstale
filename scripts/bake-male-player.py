"""Sample a mathematical Perusasu male body at the raid rig's rest pose, in metres."""

import numpy as np

from perusasu_codec import OUTPUT, write_part


rng = np.random.default_rng(4337)
samples = []
skin_color = np.array([.72, .515, .419])
shirt_color = np.array([.31, .285, .35])
shorts_color = np.array([.21, .225, .264])
shoe_color = np.array([.145, .143, .173])


def unit(vectors):
    return vectors / np.maximum(1e-8, np.linalg.norm(vectors, axis=-1, keepdims=True))


def quaternion(tangent, bitangent, normal):
    # Rotate the splat's thin local Z axis to the surface normal, then align its X axis.
    half = np.sqrt(np.maximum(0, (1 + normal[:, 2]) * .5))
    safe = half > 1e-5
    first = np.zeros((len(normal), 3))
    first[safe, 0] = -normal[safe, 1] / (2 * half[safe])
    first[safe, 1] = normal[safe, 0] / (2 * half[safe])
    first[~safe, 0] = 1
    axis = np.tile([1., 0, 0], (len(normal), 1))
    cross = np.cross(first, axis)
    rotated = axis + 2 * np.cross(first, cross) + 2 * half[:, None] * cross
    roll = .5 * np.arctan2(-(rotated * bitangent).sum(axis=1), (rotated * tangent).sum(axis=1))
    c, s = np.cos(roll), np.sin(roll)
    return np.column_stack((first[:, 0]*c + first[:, 1]*s, first[:, 1]*c - first[:, 0]*s, half*s, half*c))


def surface(profile, paint, spacing=.0055, front_power=1.):
    # Each horizontal section is [height, x centre, z centre, half width, half depth].
    levels, *channels = np.asarray(profile).T
    heights = np.linspace(levels[0], levels[-1], int(np.ceil(np.ptp(levels)/spacing))+1)
    ys, angles = [], []
    for row, y in enumerate(heights):
        rx, rz = (np.interp(y, levels, value) for value in channels[-2:])
        count = max(8, int(np.ceil(np.pi*(3*(rx+rz)-np.sqrt((3*rx+rz)*(rx+3*rz)))/spacing)))
        ys.extend(np.full(count, y))
        angles.extend((np.arange(count)+(row%2)*.5)*2*np.pi/count)
    y = np.asarray(ys)
    a = np.asarray(angles)

    def at(y, a):
        cx, cz, rx, rz = (np.interp(y, levels, values) for values in channels)
        cosine = np.cos(a)
        depth = np.sign(cosine) * np.abs(cosine)**front_power
        return np.column_stack((cx + rx*np.sin(a), y, cz + rz*depth))

    xyz = at(y, a)
    tangent = unit(at(y, a+.003) - at(y, a-.003))
    along = at(y+.0006, a) - at(y-.0006, a)
    normal = unit(np.cross(tangent, along))
    quat = quaternion(tangent, np.cross(normal, tangent), normal)
    rgb, is_skin = paint(y, a, xyz)
    light = .81 + .16*np.maximum(0, normal @ np.array([-.45, .57, .68])) + .05*np.maximum(0,-normal[:, 0])
    light += rng.uniform(-.027, .027, len(y))
    scales = np.broadcast_to([spacing*.87, spacing*.88, spacing*.30], xyz.shape)
    samples.append((xyz, scales, rgb*light[:, None], np.full(len(y), .98), quat, np.where(is_skin, 4, 0)))


def torso_paint(y, a, xyz):
    x = abs(xyz[:, 0])
    # Armholes and curved collar leave shoulders and neck visible.
    neckline = 1.407 - .073*np.maximum(0, np.cos(a))**3 + .32*x
    armhole = .155 - .040*np.exp(-((y-1.337)/.057)**2)
    shirt = (y >= .991) & (y < neckline) & ((y < 1.23) | (x < armhole))
    short = y < .991
    textile = np.where(short[:, None], shorts_color, shirt_color)
    weave = .95 + .045*np.cos(a*39+233*y)
    seam = shirt & ((abs(y-neckline)<.006) | ((y>1.24)&(abs(x-armhole)<.005)) | (y<1.005))
    waist = short & (y>.963)
    rgb = np.where((shirt|short)[:, None],textile*weave[:, None], skin_color)
    rgb[seam | waist] *= .73
    # Sewn vertical panels and a raised chest fold are readable at raid scale.
    panel = shirt & (np.cos(a)>.5) & (x>.076) & (x<.094)
    rgb[panel] *= 1.24
    return rgb, ~(shirt|short)


surface([
    (.839,0,-.027,.007,.010), (.866,0,-.032,.104,.065), (.899,0,-.036,.143,.090),
    (.944,0,-.034,.145,.096), (.990,0,-.033,.132,.093), (1.049,0,-.032,.111,.080),
    (1.106,0,-.029,.111,.080), (1.176,0,-.032,.132,.091), (1.240,0,-.034,.147,.102),
    (1.292,0,-.036,.162,.113), (1.335,0,-.045,.174,.095), (1.367,0,-.056,.171,.075),
    (1.392,0,-.055,.141,.064), (1.415,0,-.049,.089,.059), (1.447,.003,-.046,.050,.045),
    (1.486,.003,-.043,.045,.045), (1.518,.003,-.039,.044,.043), (1.535,.003,-.032,.026,.027),
    (1.546,.003,-.025,.002,.003),
], torso_paint, front_power=.84)


def arm_paint(y, a, xyz):
    return np.broadcast_to(skin_color, xyz.shape), np.ones(len(y),dtype=bool)


def leg_paint(y, a, xyz):
    shoe = y < .114
    shorts = y > .743 + .006*np.cos(a)
    rgb = np.where(shoe[:, None], shoe_color, np.where(shorts[:, None], shorts_color, skin_color))
    rgb[shoe & (y<.030)] *= .60
    rgb[shoe & (y>.096)] *= 1.28
    rgb[shorts & (y<.758)] *= 1.27
    rgb[shorts & (abs(np.sin(a))>.95)] *= 1.17
    return rgb, ~(shoe|shorts)


for side in (-1, 1):
    surface([(y,side*x,z,rx,rz) for y,x,z,rx,rz in [
        (.001,.118,.020,.030,.055), (.013,.118,.027,.049,.097), (.033,.118,.027,.054,.099),
        (.053,.118,.015,.050,.086), (.073,.116,-.005,.046,.069), (.094,.115,-.019,.043,.053),
        (.120,.113,-.022,.038,.045), (.175,.111,-.024,.034,.039), (.237,.110,-.035,.040,.048),
        (.311,.107,-.039,.054,.058), (.394,.101,-.029,.051,.056), (.467,.099,-.022,.043,.050),
        (.519,.098,-.015,.046,.052), (.587,.096,-.019,.055,.064), (.669,.093,-.024,.062,.073),
        (.747,.090,-.023,.068,.078), (.800,.087,-.029,.069,.084), (.851,.084,-.033,.067,.083),
        (.907,.080,-.031,.057,.073), (.942,.076,-.023,.014,.025),
    ]], leg_paint)

    # Match the animated shoulder, elbow, wrist and palm anchors.
    surface([(y,side*x,z,rx,rz) for y,x,z,rx,rz in [
        (.859,.345,.051,.010,.012), (.883,.337,.050,.030,.019), (.916,.331,.040,.033,.024),
        (.946,.322,.032,.030,.025), (.980,.315,.024,.022,.023), (1.009,.307,.017,.024,.027),
        (1.051,.286,.002,.033,.033), (1.099,.261,-.010,.041,.039), (1.153,.230,-.026,.038,.042),
        (1.202,.211,-.037,.041,.044), (1.250,.194,-.047,.048,.052), (1.307,.176,-.057,.050,.053),
        (1.354,.162,-.057,.048,.050), (1.384,.151,-.057,.036,.038), (1.405,.137,-.057,.014,.015),
    ]], arm_paint, spacing=.0047)
    for finger in range(4):
        x = .319 + finger*.013
        tip = .807 + [ .008,0,.005,.017 ][finger]
        surface([(y,side*(x+dx),z,rx,rz) for y,dx,z,rx,rz in [
            (tip,.027,.065,.002,.002), (tip+.010,.023,.067,.008,.009),
            (.850,.016,.063,.008,.009), (.874,.010,.051,.009,.010), (.902,0,.046,.004,.006),
        ]], arm_paint, spacing=.0031)
    surface([(y,side*x,z,rx,rz) for y,x,z,rx,rz in [
        (.868,.295,.073,.003,.003), (.881,.295,.068,.010,.010),
        (.908,.304,.062,.011,.013), (.941,.310,.043,.009,.011),
    ]], arm_paint, spacing=.0031)

OUTPUT.mkdir(parents=True, exist_ok=True)
write_part('player-male', *(np.concatenate(parts) for parts in zip(*samples)))
