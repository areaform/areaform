# heart-stand: a small red heart on a post, 1.3 m high, for a counter-side, a table or a path.
# Fixed colour: the heart red in `base`; the post and its foot in `dark`. It faces -Y.
from _lib import cyl, finish, heart, lathe, plate, start

start('heart-stand')
lathe(0, 0, [(0.18, 0), (0.18, 0.03)], sides=10, slots='dark')  # foot
cyl(0, 0, 0.03, 0.9, 0.025, sides=6, slot='dark')  # post
plate(heart(0, 0.86, 0.5, n=20), -0.04, 0.04, slot='base')
model = finish()
