# plant-pot: a pot plant (a small ficus) for offices, shops and receptions, 1.3 m high. Natural
# colours: the leaves in `base`, the pot and trunk in `dark`, no `accent`. Its footprint is the
# pot, 0.4 m across; the leaves reach past it. Symmetric enough; its front is -Y as for every model.
from _lib import ball, cyl, finish, start

start('plant-pot', plant=True)
cyl(0, 0, 0, 0.42, 0.16, sides=8, slot='dark', r_top=0.2)  # pot, wider at the top
cyl(0, 0, 0.42, 0.75, 0.03, sides=5, slot='dark')  # trunk
ball(0, 0, 0.88, 0.3, 0.28, 0.24)  # crown, low
ball(0.1, -0.06, 1.08, 0.22, 0.2, 0.2)  # crown, right
ball(-0.09, 0.07, 1.14, 0.2, 0.19, 0.17)  # crown, top
model = finish()
