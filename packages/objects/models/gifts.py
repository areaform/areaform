# gifts: a pile of three wrapped presents, to set under a tree or by an entrance. Fixed colours: red
# paper in `base`, green paper in `dark`; the ribbons and bows in `accent`. Front towards -Y.
from _lib import box, finish, gem, start

start('gifts')


def present(x0, y0, z0, x1, y1, z1, paper):
    box(x0, y0, z0, x1, y1, z1, paper)
    cx, cy, e, w = (x0 + x1) / 2, (y0 + y1) / 2, 0.006, 0.025
    box(cx - w, y0 - e, z0, cx + w, y1 + e, z1 + e, 'accent')  # ribbon, front to back
    box(x0 - e, cy - w, z0, x1 + e, cy + w, z1 + e, 'accent')  # ribbon, side to side
    gem(cx - 0.04, cy, z1 + 0.03, 0.04)  # bow
    gem(cx + 0.04, cy, z1 + 0.03, 0.04)


present(-0.4, -0.22, 0, 0.04, 0.22, 0.34, 'base')
present(0.1, -0.2, 0, 0.4, 0.12, 0.24, 'dark')
present(-0.3, -0.14, 0.34, -0.06, 0.1, 0.52, 'dark')
model = finish()
