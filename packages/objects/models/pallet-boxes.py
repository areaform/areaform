# pallet-boxes: a wooden pallet, 1.2 x 0.8 m, with cardboard boxes stacked to about 1 m, for the
# front of a shop or a warehouse floor. Wood in `base` (the catalogue fixes its colour).
from _lib import box, finish, start

W, D = 1.2, 0.8

start('pallet-boxes')
for y in (-D / 2, -0.05, D / 2 - 0.1):
    box(-W / 2, y, 0, W / 2, y + 0.1, 0.11, 'base')  # runners
box(-W / 2, -D / 2, 0.11, W / 2, D / 2, 0.145, 'base')  # deck
# Two layers of boxes and part of a third, none quite in line.
for x0, y0, z0, x1, y1, z1 in (
    (-0.57, -0.38, 0.145, -0.01, -0.01, 0.45),
    (0.01, -0.37, 0.145, 0.58, -0.01, 0.45),
    (-0.58, 0.01, 0.145, -0.01, 0.38, 0.45),
    (0.01, 0.01, 0.145, 0.57, 0.37, 0.45),
    (-0.56, -0.37, 0.45, -0.2, 0.36, 0.75),
    (-0.18, -0.38, 0.45, 0.56, -0.01, 0.75),
    (-0.18, 0.01, 0.45, 0.57, 0.36, 0.75),
    (-0.54, -0.33, 0.75, -0.02, 0.02, 1.0),
    (0.04, -0.3, 0.75, 0.5, 0.3, 0.97),
):
    box(x0, y0, z0, x1, y1, z1, 'cardboard')
model = finish()
