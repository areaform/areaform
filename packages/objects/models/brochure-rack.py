# brochure-rack: a zig-zag rack of leaflets, 0.4 x 0.4 m, 1.5 m high (ADR-0043): a dark foot and
# post, and four pockets stepping left and right up it, each with leaflets in `accent` standing
# in it. Front (the leaflets) towards -Y.
from _lib import box, finish, start

W, D, H = 0.4, 0.4, 1.5
P = 0.24  # a pocket's width
T = 0.025  # the post's square and the pockets' sides

start('brochure-rack')
box(-W / 2, -D / 2, 0, W / 2, D / 2, 0.03, 'dark')  # foot
box(-T / 2, -T / 2, 0.03, T / 2, T / 2, H, 'dark')  # post
for k, z in enumerate((0.45, 0.7, 0.95, 1.2)):
    x0 = -W / 2 if k % 2 == 0 else W / 2 - P
    y0, y1 = -D / 2 + 0.06, -T / 2  # in front of the post
    box(x0, y0, z, x0 + P, y1, z + 0.02, 'dark')  # pocket floor
    box(x0, y0, z, x0 + P, y0 + 0.01, z + 0.12, 'dark')  # its low front lip
    box(x0 + 0.02, y0 + 0.02, z + 0.02, x0 + P - 0.02, y0 + 0.05, z + 0.26, 'accent')  # leaflets
model = finish()
