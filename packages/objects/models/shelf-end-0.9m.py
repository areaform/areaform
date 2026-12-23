# shelf-end-0.9m: the end cap of a row of island shelves, 0.9 x 0.45 m, 1.4 m high: as wide as
# shelf-island-1.2m is deep and as high, its back against the row's end. Front towards -Y.
from _lib import box, finish, goods, start

W, D, H = 0.9, 0.45, 1.4

start('shelf-end-0.9m')
box(-W / 2 + 0.02, -D / 2 + 0.04, 0, W / 2 - 0.02, D / 2, 0.1, 'dark')  # plinth
box(-W / 2 + 0.02, D / 2 - 0.02, 0.1, W / 2 - 0.02, D / 2, H, 'base')  # back
for x in (-W / 2, W / 2 - 0.02):
    box(x, -D / 2, 0, x + 0.02, D / 2, H, 'dark')  # uprights
for z in (0.1, 0.5, 0.9, 1.3):
    box(-W / 2 + 0.02, -D / 2 + 0.01, z, W / 2 - 0.02, D / 2 - 0.02, z + 0.025, 'base')  # shelf
    box(-W / 2 + 0.02, -D / 2, z - 0.015, W / 2 - 0.02, -D / 2 + 0.01, z + 0.025, 'accent')  # price strip
# One kind of goods to a shelf, as an end cap shows what is on offer.
for z, blocks in (
    (0.125, [(1, 0.30, 'goods-dark'), (1, 0.30, 'goods-dark'), (1, 0.30, 'goods-dark')]),
    (0.525, [(1, 0.28, 'goods'), (1, 0.28, 'goods'), (1, 0.28, 'goods')]),
    (0.925, [(1, 0.25, 'goods-light'), (1, 0.25, 'goods-light'), (1, 0.25, 'goods-light')]),
):
    goods(-W / 2 + 0.03, W / 2 - 0.03, -D / 2 + 0.04, D / 2 - 0.03, z, blocks)
model = finish()
