# desk-1.6m: an office desk, 1.6 x 0.8 m, 0.75 m high. Front (knee side) towards -Y.
# It stretches (ADR-0044, 1.2-4.8 m, a bench of desks): its legs stand in its ends, the last 0.1 m;
# a long one gets another pair of legs, the repeated part, about every 1.6 m of its middle.
from _lib import box, finish, repeat, start

W, D, H, T, LEG = 1.6, 0.8, 0.75, 0.025, 0.05

start('desk-1.6m')
box(-W / 2, -D / 2, H - T, W / 2, D / 2, H, 'base')  # top
for x in (-W / 2 + 0.03, W / 2 - 0.03 - LEG):
    for y in (-D / 2 + 0.03, D / 2 - 0.03 - LEG):
        box(x, y, 0, x + LEG, y + LEG, H - T, 'dark')  # legs
box(-W / 2 + 0.08, D / 2 - 0.05, 0.3, W / 2 - 0.08, D / 2 - 0.03, H - T, 'dark')  # modesty panel, at the back
repeat()
for y in (-D / 2 + 0.03, D / 2 - 0.06 - LEG):  # the back one just in front of the modesty panel
    box(-LEG / 2, y, 0, LEG / 2, y + LEG, H - T, 'dark')  # another pair of legs
model = finish()
