# counter-1.6m: a shop's checkout counter, 1.6 x 0.6 m, 1.0 m high. Front (the customer's side)
# towards -Y, its panel in `accent`; the staff side at +Y is open below the top, with a till on it.
from _lib import box, finish, start

W, D, H = 1.6, 0.6, 1.0

start('counter-1.6m')
box(-W / 2, -D / 2, 0, W / 2, -D / 2 + 0.04, H - 0.04, 'accent')  # front panel
for x in (-W / 2, W / 2 - 0.04):
    box(x, -D / 2 + 0.04, 0, x + 0.04, D / 2, H - 0.04, 'base')  # ends
box(-W / 2 + 0.04, -D / 2 + 0.04, 0, W / 2 - 0.04, D / 2 - 0.05, 0.08, 'dark')  # plinth, inside
box(-W / 2 + 0.04, -D / 2 + 0.04, 0.45, W / 2 - 0.04, D / 2 - 0.02, 0.47, 'base')  # staff shelf
box(-W / 2 - 0.02, -D / 2 - 0.02, H - 0.04, W / 2 + 0.02, D / 2, H, 'base')  # top, a little over the front
box(0.25, -0.05, H, 0.6, 0.25, H + 0.08, 'dark')  # till
box(0.33, 0.05, H + 0.08, 0.53, 0.07, H + 0.3, 'dark')  # its screen, facing the staff
model = finish()
