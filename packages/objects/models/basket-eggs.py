# basket-eggs: a wicker basket of painted eggs, 0.5 m across, for a counter-side or a table-top
# display. Fixed colours: the basket in `dark` (wicker brown), eggs pale in `base` and in `accent`.
from _lib import box, finish, lathe, start

start('basket-eggs')
lathe(0, 0, [(0.17, 0), (0.25, 0.18), (0.25, 0.2)], sides=10, slots='dark')  # basket, full to the brim
box(-0.25, -0.012, 0.18, -0.22, 0.012, 0.5, 'dark')  # handle: two posts and a bar
box(0.22, -0.012, 0.18, 0.25, 0.012, 0.5, 'dark')
box(-0.25, -0.012, 0.47, 0.25, 0.012, 0.5, 'dark')
for i, (x, y) in enumerate([(-0.1, -0.08), (0.08, -0.1), (-0.06, 0.1), (0.12, 0.07)]):
    z = 0.2
    lathe(x, y, [(0.03, z), (0.065, z + 0.06), (0.045, z + 0.11), (0, z + 0.14)],
          sides=6, slots='accent' if i % 2 else 'base')
model = finish()
