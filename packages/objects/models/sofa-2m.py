# sofa-2m: a three-seat sofa for lounges and receptions, 2.0 x 0.85 m, 0.8 m high, seat at 0.42 m.
# Front (where you sit) towards -Y, its back at +Y. Cushions in `accent`.
from _lib import box, finish, start

W, D = 2.0, 0.85

start('sofa-2m')
for x in (-W / 2 + 0.05, W / 2 - 0.1):
    for y in (-D / 2 + 0.05, D / 2 - 0.1):
        box(x, y, 0, x + 0.05, y + 0.05, 0.1, 'dark')  # feet
box(-W / 2, -D / 2, 0.1, W / 2, D / 2, 0.3, 'base')  # frame
box(-W / 2, D / 2 - 0.2, 0.3, W / 2, D / 2, 0.8, 'base')  # back
for x0 in (-W / 2, W / 2 - 0.16):
    box(x0, -D / 2, 0.3, x0 + 0.16, D / 2 - 0.2, 0.6, 'base')  # arms
for i in range(3):
    x0 = -W / 2 + 0.16 + i * (W - 0.32) / 3
    box(x0 + 0.01, -D / 2 + 0.02, 0.3, x0 + (W - 0.32) / 3 - 0.01, D / 2 - 0.2, 0.42, 'accent')  # seat cushions
model = finish()
