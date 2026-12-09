# stool-bar: a bar stool, 0.4 x 0.4 m, 0.76 m high, for a bar counter. Front towards -Y (it is round).
# Seat in `accent`, post, foot ring and base in `dark`.
from _lib import box, cyl, finish, start

H, R = 0.76, 0.18

start('stool-bar')
cyl(0, 0, 0, 0.03, 0.2, sides=12, slot='dark')  # round base
cyl(0, 0, 0.03, H - 0.06, 0.025, sides=6, slot='dark')  # post
for x0, y0, x1, y1 in ((-0.15, -0.15, 0.15, -0.13), (-0.15, 0.13, 0.15, 0.15), (-0.15, -0.13, -0.13, 0.13), (0.13, -0.13, 0.15, 0.13)):
    box(x0, y0, 0.28, x1, y1, 0.30, 'dark')  # foot ring, square
for x0, y0, x1, y1 in ((-0.13, -0.01, -0.025, 0.01), (0.025, -0.01, 0.13, 0.01)):
    box(x0, y0, 0.28, x1, y1, 0.30, 'dark')  # its spokes to the post
cyl(0, 0, H - 0.06, H, R, sides=12, slot='accent')  # seat
model = finish()
