# shelf-island-1.2m: a double-sided shop gondola for the middle of a floor, 1.2 x 0.9 m, 1.4 m
# high, so a shopper sees over it. Shelves on both long sides, each with a price strip in `accent`.
from _lib import box, finish, goods, start

W, D, H = 1.2, 0.9, 1.4

start('shelf-island-1.2m')
box(-W / 2 + 0.02, -D / 2 + 0.04, 0, W / 2 - 0.02, D / 2 - 0.04, 0.1, 'dark')  # plinth
box(-W / 2 + 0.02, -0.02, 0.1, W / 2 - 0.02, 0.02, H, 'base')  # spine
for x in (-W / 2, W / 2 - 0.02):
    box(x, -D / 2, 0, x + 0.02, D / 2, H, 'dark')  # end uprights
for z in (0.1, 0.5, 0.9, 1.3):
    for y0, y1, s0, s1 in ((-D / 2 + 0.01, -0.02, -D / 2, -D / 2 + 0.01), (0.02, D / 2 - 0.01, D / 2 - 0.01, D / 2)):
        box(-W / 2 + 0.02, y0, z, W / 2 - 0.02, y1, z + 0.025, 'base')  # shelf
        box(-W / 2 + 0.02, s0, z - 0.015, W / 2 - 0.02, s1, z + 0.025, 'accent')  # price strip
# Goods on the three shelves under the top one, on both sides, in three shades of the Zone's colour.
for z, blocks in (
    (0.125, [(3, 0.30, 'goods'), (2, 0.24, 'goods-light'), (3, 0.28, 'goods-dark')]),
    (0.525, [(2, 0.22, 'goods-light'), (4, 0.27, 'goods-dark'), (2, 0.31, 'goods')]),
    (0.925, [(3, 0.26, 'goods-dark'), (3, 0.31, 'goods'), (2, 0.20, 'goods-light')]),
):
    goods(-W / 2 + 0.03, W / 2 - 0.03, -D / 2 + 0.04, -0.03, z, blocks)
    goods(-W / 2 + 0.03, W / 2 - 0.03, D / 2 - 0.04, 0.03, z, blocks[::-1])
model = finish()
