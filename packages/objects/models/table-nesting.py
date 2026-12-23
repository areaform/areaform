# table-nesting: two display tables for a clothes shop, the lower pulled out from under the higher,
# 1.4 x 0.9 m together, with folded clothes in piles. Front (the lower table) towards -Y.
from _lib import box, finish, start

start('table-nesting')


def table(x0, y0, x1, y1, height):
    for x in (x0, x1 - 0.04):
        for y in (y0, y1 - 0.04):
            box(x, y, 0, x + 0.04, y + 0.04, height - 0.04, 'dark')  # legs
    box(x0, y0 + 0.01, height - 0.04, x1, y1, height, 'base')  # top
    box(x0, y0, height - 0.04, x1, y0 + 0.01, height, 'accent')  # front edge


table(-0.7, -0.1, 0.7, 0.45, 0.75)
table(-0.55, -0.45, 0.55, 0.05, 0.5)
# Piles of folded clothes: four on the higher table, three on the lower one's open part.
for x, top, slot in ((-0.5, 0.9, 'goods'), (-0.17, 0.85, 'goods-light'), (0.17, 0.92, 'goods-dark'), (0.5, 0.83, 'goods')):
    box(x - 0.13, 0.0, 0.75, x + 0.13, 0.35, top, slot)
for x, top, slot in ((-0.36, 0.6, 'goods-dark'), (0.0, 0.65, 'goods'), (0.36, 0.58, 'goods-light')):
    box(x - 0.13, -0.41, 0.5, x + 0.13, -0.14, top, slot)
model = finish()
