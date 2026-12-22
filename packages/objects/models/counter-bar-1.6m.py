# counter-bar-1.6m: a bar counter, 1.6 x 0.6 m, 1.05 m high, for bar stools (their seat
# is 0.76 m: 0.29 m below the top, a comfortable reach). Front (the guests'
# side) towards -Y: the top reaches 0.2 m past its panel, in `accent`, for knees, over a foot rail;
# the staff side at +Y is open below the top, with a shelf. It stretches (ADR-0044, 1-4 m): each
# end, the last 0.08 m, keeps its shape; the middle holds only what runs all along.
from _lib import box, finish, start

W, D, H, OVER = 1.6, 0.6, 1.05, 0.2

start('counter-bar-1.6m')
front = -D / 2 + OVER
box(-W / 2 + 0.02, front, 0, W / 2 - 0.02, front + 0.04, H - 0.04, 'accent')  # front panel
for x in (-W / 2 + 0.02, W / 2 - 0.06):
    box(x, front + 0.04, 0, x + 0.04, D / 2, H - 0.04, 'base')  # ends
box(-W / 2 + 0.06, front + 0.04, 0, W / 2 - 0.06, D / 2 - 0.05, 0.08, 'dark')  # plinth, inside
box(-W / 2 + 0.06, front + 0.04, 0.5, W / 2 - 0.06, D / 2 - 0.02, 0.52, 'base')  # staff shelf
box(-W / 2, -D / 2, H - 0.04, W / 2, D / 2, H, 'base')  # top, over the guests' knees
box(-W / 2 + 0.06, -D / 2 + 0.06, 0.2, W / 2 - 0.06, -D / 2 + 0.1, 0.24, 'dark')  # foot rail
for x in (-W / 2 + 0.02, W / 2 - 0.06):
    box(x, -D / 2 + 0.06, 0.18, x + 0.04, front, 0.26, 'dark')  # its brackets, in the ends
model = finish()
