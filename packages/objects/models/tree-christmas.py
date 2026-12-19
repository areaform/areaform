# tree-christmas: a Christmas tree, about 2 m high and 1.2 m wide, in a pot. Fixed colours (the
# catalogue's `colors`): green tiers in `base`, the pot and trunk brown in `dark`; the star and the
# baubles in `accent`, so they take the place's colour. Front towards -Y (any side serves).
import math

from _lib import finish, gem, lathe, plate, start

start('tree-christmas')
lathe(0, 0, [(0.2, 0), (0.25, 0.3)], sides=6, slots='dark')  # pot
lathe(0, 0, [(0.06, 0.3), (0.06, 0.48)], sides=5, slots='dark')  # trunk
TIERS = [(0.6, 0.45, 1.05), (0.48, 0.8, 1.35), (0.36, 1.1, 1.62), (0.24, 1.4, 1.86)]
for r, z0, z1 in TIERS:
    lathe(0, 0, [(r, z0), (r * 0.55, z0 + (z1 - z0) * 0.4), (0, z1)], sides=8)
# Baubles round the lower edge of each tier, more on the lower tiers, offset tier to tier.
for k, (r, z0, z1) in enumerate(TIERS[:3]):
    count = 4 - k
    for i in range(count):
        a = 2 * math.pi * (i + 0.5 * k) / count - math.pi / 2
        z = z0 + 0.06
        rr = r * (1 - 0.06 / ((z1 - z0) * 0.4) * 0.45) + 0.02
        gem(rr * math.cos(a), rr * math.sin(a), z, 0.05)
# A five-pointed star on top, facing the front.
star = []
for i in range(10):
    a = math.pi / 2 + i * math.pi / 5
    r = 0.11 if i % 2 == 0 else 0.045
    star.append((r * math.cos(a), 1.95 + r * math.sin(a)))
plate(star, -0.02, 0.02, slot='accent')
model = finish()
