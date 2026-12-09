# chair-cafe: a café chair, 0.44 x 0.48 m, 0.84 m high, seat at 0.46 m. Front (the seat's open side)
# towards -Y, its back at +Y. Seat and back rail in `accent`, metal frame in `dark`.
from _lib import box, cyl, finish, start

W, D, SEAT = 0.44, 0.48, 0.46

start('chair-cafe')
for x in (-W / 2 + 0.03, W / 2 - 0.03):
    for y in (-D / 2 + 0.03, D / 2 - 0.03):
        top = 0.84 if y > 0 else SEAT - 0.03
        cyl(x, y, 0, top, 0.014, sides=6, slot='dark')  # legs; the back ones rise into the back posts
box(-W / 2, -D / 2, SEAT - 0.03, W / 2, D / 2 - 0.02, SEAT, 'accent')  # seat
box(-W / 2 + 0.02, D / 2 - 0.05, 0.62, W / 2 - 0.02, D / 2 - 0.01, 0.80, 'accent')  # back rail
model = finish()
