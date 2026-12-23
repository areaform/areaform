# shelf-tall-alt-1.2m: shelf-tall-1.2m with other goods and boxes on it, so that a run of the two
# together does not repeat every 1.2 m. The same shelf otherwise: change both alike.
from _lib import box, finish, goods, start

W, D, H = 1.2, 0.5, 2.2

start('shelf-tall-alt-1.2m')
box(-W / 2 + 0.02, -D / 2 + 0.04, 0, W / 2 - 0.02, D / 2, 0.1, 'dark')  # plinth
box(-W / 2 + 0.02, D / 2 - 0.02, 0.1, W / 2 - 0.02, D / 2, H, 'base')  # back
for x in (-W / 2, W / 2 - 0.02):
    box(x, -D / 2, 0, x + 0.02, D / 2, H, 'dark')  # uprights
for z in (0.1, 0.5, 0.9, 1.3, 1.7, 2.1):
    box(-W / 2 + 0.02, -D / 2 + 0.01, z, W / 2 - 0.02, D / 2 - 0.02, z + 0.025, 'base')  # shelf
    box(-W / 2 + 0.02, -D / 2, z - 0.015, W / 2 - 0.02, -D / 2 + 0.01, z + 0.025, 'accent')  # price strip
# Goods on the five shelves under the top one, in three shades of the Zone's colour.
for z, blocks in (
    (0.125, [(4, 0.33, 'goods-dark'), (4, 0.33, 'goods-dark')]),
    (0.525, [(2, 0.26, 'goods-light'), (2, 0.26, 'goods-light'), (2, 0.26, 'goods-light'), (2, 0.18, 'goods')]),
    (0.925, [(5, 0.24, 'goods'), (3, 0.32, 'goods-light')]),
    (1.325, [(2, 0.31, 'goods-dark'), (4, 0.20, 'goods-light'), (2, 0.31, 'goods')]),
    (1.725, [(3, 0.28, 'goods'), (5, 0.22, 'goods-dark')]),
):
    goods(-W / 2 + 0.03, W / 2 - 0.03, -D / 2 + 0.04, D / 2 - 0.03, z, blocks)
# Boxes on the top, closed all round: a Wall cut away shows their backs. They end at one height in
# every length of the family.
for x0, x1, front, top in ((-0.5, -0.2, -0.14, 2.36), (-0.14, 0.32, -0.2, 2.5), (0.35, 0.56, -0.16, 2.32)):
    box(x0, front, 2.125, x1, D / 2 - 0.05, top, 'cardboard')
model = finish()
