# rack-clothes-1.2m: a clothes rail for a fashion shop, 1.2 x 0.5 m, 1.6 m high, with garments
# hanging from it in `accent`. Symmetric; its front is -Y as for every model.
from _lib import box, finish, start

W, D, H = 1.2, 0.5, 1.6

start('rack-clothes-1.2m')
for x in (-W / 2, W / 2 - 0.03):
    box(x - 0.03, -D / 2, 0, x + 0.06, D / 2, 0.03, 'dark')  # foot
    box(x, -0.015, 0.03, x + 0.03, 0.015, H, 'dark')  # post
box(-W / 2, -0.015, H - 0.03, W / 2, 0.015, H, 'dark')  # rail
for i in range(6):
    x = -W / 2 + 0.12 + i * 0.17
    box(x, -0.22, 0.65, x + 0.1, 0.22, H - 0.06, 'accent')  # garment, side on
model = finish()
