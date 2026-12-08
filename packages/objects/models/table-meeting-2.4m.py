# table-meeting-2.4m: a meeting table for 6-8 people, 2.4 x 1.1 m, 0.75 m high, on two pedestals
# set in from its ends, so chairs fit all round. Symmetric; its front is -Y as for every model.
from _lib import box, finish, start

W, D, H, T = 2.4, 1.1, 0.75, 0.03

start('table-meeting-2.4m')
box(-W / 2, -D / 2, H - T, W / 2, D / 2, H, 'base')  # top
for x in (-0.75, 0.75):
    box(x - 0.04, -0.3, 0.03, x + 0.04, 0.3, H - T, 'dark')  # pedestal
    box(x - 0.08, -0.38, 0, x + 0.08, 0.38, 0.03, 'dark')  # its foot
model = finish()
