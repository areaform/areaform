# cabinet-0.8m: a low office cabinet with two doors, 0.8 x 0.45 m, 0.75 m high (desk height).
# Front (its doors) towards -Y, so its back goes against a Wall.
from _lib import box, finish, start

W, D, H = 0.8, 0.45, 0.75

start('cabinet-0.8m')
box(-W / 2 + 0.02, -D / 2 + 0.03, 0, W / 2 - 0.02, D / 2 - 0.02, 0.06, 'dark')  # plinth, set back
box(-W / 2, -D / 2 + 0.01, 0.06, W / 2, D / 2, H, 'base')  # body
for x0, x1 in ((-W / 2 + 0.01, -0.005), (0.005, W / 2 - 0.01)):
    box(x0, -D / 2, 0.07, x1, -D / 2 + 0.01, H - 0.01, 'base')  # doors, a hair proud of the body
for x in (-0.05, 0.03):
    box(x, -D / 2 - 0.015, 0.5, x + 0.02, -D / 2, 0.66, 'dark')  # handles by the middle
model = finish()
