# table-cafe-0.7m: a square café table, 0.7 x 0.7 m, 0.75 m high, on one post. Front towards -Y
# (any side serves). Top in `base`, post and foot in `dark`.
from _lib import box, cyl, finish, start

W, H, T = 0.7, 0.75, 0.03

start('table-cafe-0.7m')
box(-W / 2, -W / 2, H - T, W / 2, W / 2, H, 'base')  # top
box(-0.09, -0.09, H - T - 0.02, 0.09, 0.09, H - T, 'dark')  # top plate
cyl(0, 0, 0.03, H - T - 0.02, 0.035, sides=8, slot='dark')  # post
box(-0.24, -0.03, 0, 0.24, 0.03, 0.03, 'dark')  # foot, a cross
box(-0.03, -0.24, 0, 0.03, 0.24, 0.03, 'dark')
model = finish()
