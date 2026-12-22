# display-column: a stand's display column (a "totem" at exhibitions), 0.6 x 0.4 m, 2.2 m high
# (ADR-0043): a dark foot, a light column, a screen on its front and a band in `accent` round the
# top where an exhibitor's name would go (no text: the plan never writes on a model). Front (the
# screen) towards -Y.
from _lib import box, finish, start

W, D, H = 0.6, 0.4, 2.2
C = 0.5  # the column's width; the foot is the full footprint

start('display-column')
box(-W / 2, -D / 2, 0, W / 2, D / 2, 0.05, 'dark')  # foot
box(-C / 2, -D / 2 + 0.06, 0.05, C / 2, D / 2 - 0.04, H, 'base')  # column
box(-C / 2 + 0.04, -D / 2 + 0.04, 0.95, C / 2 - 0.04, -D / 2 + 0.06, 1.75, 'dark')  # screen
box(-C / 2 - 0.01, -D / 2 + 0.05, 1.86, C / 2 + 0.01, D / 2 - 0.03, 2.14, 'accent')  # band, round
model = finish()
