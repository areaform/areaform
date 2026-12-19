# plant-tall: a tall floor plant (a fiddle-leaf fig), 1.8 m high, for a lobby, a reception or a big
# room's corner. Natural colours: the leaves in `base`, the pot and stem in `dark`, no `accent`. Its
# footprint is the pot, 0.5 m across; the leaves reach past it. Front towards -Y, as for every model.
from _lib import ball, cyl, finish, lathe, start

start('plant-tall', plant=True)
lathe(0, 0, [(0.2, 0), (0.25, 0.5)], sides=8, slots='dark')  # pot, wider at the top
cyl(0, 0, 0.5, 0.75, 0.03, sides=5, slot='dark')  # stem
ball(0.03, -0.02, 0.92, 0.32, 0.3, 0.3)  # leaves, overlapping clumps up the stem
ball(-0.1, 0.06, 1.18, 0.27, 0.26, 0.28)
ball(0.09, 0.02, 1.38, 0.25, 0.24, 0.26)
ball(-0.03, -0.03, 1.6, 0.19, 0.18, 0.2)
model = finish()
