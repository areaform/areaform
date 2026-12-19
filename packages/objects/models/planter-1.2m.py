# planter-1.2m: a long planter, 1.2 x 0.4 m, its greenery about 0.85 m high, to divide an open
# space, a café or a terrace. Natural colours, as a plant: the greenery in `base`, the trough in
# `dark`, no `accent`. Its footprint is the trough. Front towards -Y (either long side serves).
from _lib import ball, box, finish, start

L, D, H = 1.2, 0.4, 0.45

start('planter-1.2m', plant=True)
box(-L / 2, -D / 2, 0, L / 2, D / 2, H, 'dark')  # trough
for x in (-0.37, 0, 0.37):  # a hedge of three clumps, inside the trough's width
    ball(x, 0, H + 0.14, 0.23, 0.19, 0.26)
model = finish()
