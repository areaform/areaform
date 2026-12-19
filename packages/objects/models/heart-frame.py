# heart-frame: a standing heart, about 1.9 m high, for people to take photos in, on a low plinth.
# Fixed colour: the heart red in `base`; the plinth in `dark`. It faces -Y.
from _lib import box, finish, heart, inset, plate, start

start('heart-frame')
box(-0.5, -0.25, 0, 0.5, 0.25, 0.12, 'dark')  # plinth
outer = heart(0, 0.1, 2.0)
inner = inset(outer, 0.16)
plate(outer, -0.06, 0.06, slot='base', hole=inner)
model = finish()
