# stool: a low backless stool, 0.36 x 0.36 m, 0.46 m high, for a small table on a stand or in a café.
# Front towards -Y (it is square). Seat in `accent`, legs and rails in `dark`.
from _lib import box, cyl, finish, start

W, H, LEG = 0.36, 0.46, 0.03

start('stool')
for x in (-W / 2 + 0.05, W / 2 - 0.05 - LEG):
    for y in (-W / 2 + 0.05, W / 2 - 0.05 - LEG):  # inside the round seat
        box(x, y, 0, x + LEG, y + LEG, H - 0.04, 'dark')  # legs
for y in (-W / 2 + 0.055, W / 2 - 0.075):
    box(-W / 2 + 0.08, y, 0.16, W / 2 - 0.08, y + 0.02, 0.19, 'dark')  # rails
cyl(0, 0, H - 0.04, H, W / 2, sides=12, slot='accent')  # round seat
model = finish()
