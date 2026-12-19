# pumpkins: a pile of three pumpkins of different sizes, for an entrance, a counter or a corner.
# Fixed colours: orange in `base`, stems in `dark`. Front towards -Y.
from _lib import cyl, finish, lathe, start

start('pumpkins')


def pumpkin(x, y, r):
    h = r * 1.4
    lathe(x, y, [(0.4 * r, 0), (r, 0.35 * h), (0.85 * r, 0.8 * h), (0.3 * r, h)], sides=10, ribs=0.1)
    cyl(x, y, h - 0.01, h + 0.08, 0.025, sides=5, slot='dark', r_top=0.018)


pumpkin(-0.16, 0.08, 0.3)
pumpkin(0.3, 0.02, 0.22)
pumpkin(0.06, -0.3, 0.16)
model = finish()
