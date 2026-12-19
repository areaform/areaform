# pumpkin-lantern: a carved Halloween pumpkin, about 0.6 m high and wide, for an entrance or a counter.
# Fixed colours: orange in `base`, the stem and the carved face near-black in `dark`. The face is
# its front, towards -Y.
from _lib import cyl, finish, lathe, plate, start

PROFILE = [(0.1, 0), (0.25, 0.07), (0.3, 0.24), (0.28, 0.42), (0.17, 0.56), (0.05, 0.58)]

start('pumpkin-lantern')
lathe(0, 0, PROFILE, sides=16, ribs=0.1)
cyl(0, 0, 0.56, 0.68, 0.04, sides=5, slot='dark', r_top=0.03)  # stem


def front(x, z):
    """How far forward (towards -Y) the pumpkin's skin is at x, z, a little inside its ribs."""
    for (r0, z0), (r1, z1) in zip(PROFILE, PROFILE[1:]):
        if z0 <= z <= z1:
            r = (r0 + (r1 - r0) * (z - z0) / (z1 - z0)) * 0.93
            return -(max(r * r - x * x, 0.0)) ** 0.5
    return 0.0


def tri(a, b, c):
    """A carved hole, drawn as a dark piece set just in front of the skin where it is."""
    y = min(front(px, pz) for px, pz in (a, b, c))
    plate([a, b, c], y - 0.012, y + 0.08, slot='dark')


tri((-0.13, 0.3), (-0.03, 0.3), (-0.08, 0.39))  # eyes
tri((0.03, 0.3), (0.13, 0.3), (0.08, 0.39))
for x in (-0.09, -0.03, 0.03, 0.09):  # a toothy grin: four teeth pointing down
    tri((x - 0.03, 0.24), (x, 0.17), (x + 0.03, 0.24))
model = finish()
