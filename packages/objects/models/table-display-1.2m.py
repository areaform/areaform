# table-display-1.2m: a low table of goods for the front of a shop, 1.2 x 0.8 m, its top at 0.6 m,
# seen from every side. An `accent` strip along both long edges. Front towards -Y.
from _lib import box, finish, start

W, D, H = 1.2, 0.8, 0.6

start('table-display-1.2m')
for x in (-W / 2 + 0.03, W / 2 - 0.08):
    for y in (-D / 2 + 0.03, D / 2 - 0.08):
        box(x, y, 0, x + 0.05, y + 0.05, H - 0.05, 'dark')  # legs
box(-W / 2 + 0.03, -D / 2 + 0.03, 0.14, W / 2 - 0.03, D / 2 - 0.03, 0.165, 'base')  # lower shelf
box(-W / 2, -D / 2 + 0.01, H - 0.05, W / 2, D / 2 - 0.01, H, 'base')  # top
box(-W / 2, -D / 2, H - 0.05, W / 2, -D / 2 + 0.01, H, 'accent')  # front edge
box(-W / 2, D / 2 - 0.01, H - 0.05, W / 2, D / 2, H, 'accent')  # back edge
# Goods in low stacks on the top, and two boxes of them below.
for x0, y0, x1, y1, top, slot in (
    (-0.53, -0.33, -0.2, -0.03, 0.74, 'goods'),
    (-0.53, 0.03, -0.2, 0.33, 0.82, 'goods-dark'),
    (-0.15, -0.33, 0.15, 0.33, 0.7, 'goods-light'),
    (0.2, -0.33, 0.53, -0.03, 0.78, 'goods-dark'),
    (0.2, 0.03, 0.53, 0.33, 0.72, 'goods'),
):
    box(x0, y0, H, x1, y1, top, slot)
box(-0.48, -0.3, 0.165, -0.04, 0.3, 0.42, 'goods')
box(0.04, -0.3, 0.165, 0.48, 0.3, 0.38, 'goods-dark')
model = finish()
