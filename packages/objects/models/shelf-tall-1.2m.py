# shelf-tall-1.2m: tall wall shelving for a shop, 1.2 m long, 0.5 m deep, 2.2 m high, with cardboard
# boxes on its top: a plinth, a back, two uprights and six shelves, each with a price strip in
# `accent`. One family with shelf-tall-0.6m, shelf-tall-0.9m and shelf-tall-1.2m: same depth and
# height, so a run reads as one piece. Front (the open side) towards -Y, its back against a Wall.
from _lib import box, finish, goods, start

W, D, H = 1.2, 0.5, 2.2

start('shelf-tall-1.2m')
box(-W / 2 + 0.02, -D / 2 + 0.04, 0, W / 2 - 0.02, D / 2, 0.1, 'dark')  # plinth
box(-W / 2 + 0.02, D / 2 - 0.02, 0.1, W / 2 - 0.02, D / 2, H, 'base')  # back
for x in (-W / 2, W / 2 - 0.02):
    box(x, -D / 2, 0, x + 0.02, D / 2, H, 'dark')  # uprights
for z in (0.1, 0.5, 0.9, 1.3, 1.7, 2.1):
    box(-W / 2 + 0.02, -D / 2 + 0.01, z, W / 2 - 0.02, D / 2 - 0.02, z + 0.025, 'base')  # shelf
    box(-W / 2 + 0.02, -D / 2, z - 0.015, W / 2 - 0.02, -D / 2 + 0.01, z + 0.025, 'accent')  # price strip
# Goods on the five shelves under the top one, in three shades of the Zone's colour.
for z, blocks in (
    (0.125, [(3, 0.31, 'goods'), (3, 0.25, 'goods-light'), (2, 0.29, 'goods-dark')]),
    (0.525, [(2, 0.24, 'goods-dark'), (4, 0.30, 'goods'), (2, 0.21, 'goods-light')]),
    (0.925, [(4, 0.27, 'goods-light'), (2, 0.31, 'goods-dark'), (3, 0.23, 'goods')]),
    (1.325, [(3, 0.22, 'goods'), (2, 0.30, 'goods-light'), (3, 0.26, 'goods-dark')]),
    (1.725, [(2, 0.29, 'goods-dark'), (3, 0.24, 'goods-light'), (3, 0.31, 'goods')]),
):
    goods(-W / 2 + 0.03, W / 2 - 0.03, -D / 2 + 0.04, D / 2 - 0.03, z, blocks)
# Boxes on the top, closed all round: a Wall cut away shows their backs. They end at one height in
# every length of the family.
for x0, x1, front, top in ((-0.55, -0.12, -0.2, 2.5), (-0.09, 0.24, -0.16, 2.4), (0.27, 0.55, -0.2, 2.45)):
    box(x0, front, 2.125, x1, D / 2 - 0.05, top, 'cardboard')
model = finish()
