# shelf-1.2m: wall shelving for a shop, 1.2 m long, 0.4 m deep, 1.8 m high: a plinth, a back,
# two uprights and five shelves, each with a price strip in `accent` along its front. One family
# with shelf-0.6m, shelf-0.9m and shelf-1.2m: same depth and height, so a run reads as one piece.
# Front (the open side) towards -Y, its back against a Wall.
from _lib import box, finish, start

W, D, H = 1.2, 0.4, 1.8

start('shelf-1.2m')
box(-W / 2 + 0.02, -D / 2 + 0.04, 0, W / 2 - 0.02, D / 2, 0.1, 'dark')  # plinth
box(-W / 2 + 0.02, D / 2 - 0.02, 0.1, W / 2 - 0.02, D / 2, H, 'base')  # back
for x in (-W / 2, W / 2 - 0.02):
    box(x, -D / 2, 0, x + 0.02, D / 2, H, 'dark')  # uprights
for z in (0.1, 0.5, 0.9, 1.3, 1.7):
    box(-W / 2 + 0.02, -D / 2 + 0.01, z, W / 2 - 0.02, D / 2 - 0.02, z + 0.025, 'base')  # shelf
    box(-W / 2 + 0.02, -D / 2, z - 0.015, W / 2 - 0.02, -D / 2 + 0.01, z + 0.025, 'accent')  # price strip
model = finish()
