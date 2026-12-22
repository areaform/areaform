# table-meeting-2.4m: a meeting table for 6-8 people, 2.4 x 1.1 m, 0.75 m high, on two pedestals
# set in from its ends, so chairs fit all round. Symmetric; its front is -Y as for every model.
# It stretches (ADR-0044, 1.6-6 m): each pedestal stands in its end, the last 0.6 m; a long table
# gets another pedestal, the repeated part, about every 1.8 m of its middle.
from _lib import box, finish, repeat, start

W, D, H, T = 2.4, 1.1, 0.75, 0.03

start('table-meeting-2.4m')
box(-W / 2, -D / 2, H - T, W / 2, D / 2, H, 'base')  # top
for x in (-0.75, 0.75):
    box(x - 0.04, -0.3, 0.03, x + 0.04, 0.3, H - T, 'dark')  # pedestal
    box(x - 0.08, -0.38, 0, x + 0.08, 0.38, 0.03, 'dark')  # its foot
repeat()
box(-0.04, -0.3, 0.03, 0.04, 0.3, H - T, 'dark')  # another pedestal
box(-0.08, -0.38, 0, 0.08, 0.38, 0.03, 'dark')  # its foot
model = finish()
