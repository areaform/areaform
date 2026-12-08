# chair-office: a swivel office chair, about 0.6 x 0.6 m, 0.95 m high. Front (the seat's open side)
# towards -Y, its back at +Y. Seat and back in `accent`, so chairs take the colour of their Zone.
from _lib import box, cyl, finish, start

start('chair-office')
cyl(0, 0, 0, 0.05, 0.3, sides=5, slot='dark')  # five-point base, as a low pentagon
cyl(0, 0, 0.05, 0.40, 0.03, sides=6, slot='dark')  # gas post
box(-0.24, -0.23, 0.40, 0.24, 0.23, 0.48, 'accent')  # seat
box(-0.04, 0.18, 0.48, 0.04, 0.24, 0.58, 'dark')  # back support
box(-0.22, 0.20, 0.58, 0.22, 0.26, 0.95, 'accent')  # back
model = finish()
