# egg-easter: a decorative Easter egg on a stand, about 1.2 m high, for a lobby or a mall. Fixed
# colour: the egg pale yellow in `base`; its stripes in `accent`, the stand in `dark`. Front -Y.
from _lib import finish, lathe, start

start('egg-easter')
lathe(0, 0, [(0.3, 0), (0.3, 0.05), (0.12, 0.1), (0.1, 0.16)], sides=10, slots='dark')  # stand
EGG = [(0.06, 0.15), (0.22, 0.21), (0.33, 0.33), (0.38, 0.5), (0.37, 0.62), (0.32, 0.8), (0.24, 0.95),
       (0.13, 1.08), (0, 1.16)]
lathe(0, 0, EGG, sides=12, slots=['base', 'base', 'accent', 'base', 'accent', 'base', 'base', 'base'])
model = finish()
