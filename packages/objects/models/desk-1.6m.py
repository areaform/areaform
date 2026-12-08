# desk-1.6m: an office desk, 1.6 x 0.8 m, 0.75 m high. Front (knee side) towards -Y.
from _lib import box, finish, start

W, D, H, T, LEG = 1.6, 0.8, 0.75, 0.025, 0.05

start('desk-1.6m')
box(-W / 2, -D / 2, H - T, W / 2, D / 2, H, 'base')  # top
for x in (-W / 2 + 0.03, W / 2 - 0.03 - LEG):
    for y in (-D / 2 + 0.03, D / 2 - 0.03 - LEG):
        box(x, y, 0, x + LEG, y + LEG, H - T, 'dark')  # legs
box(-W / 2 + 0.08, D / 2 - 0.05, 0.3, W / 2 - 0.08, D / 2 - 0.03, H - T, 'dark')  # modesty panel, at the back
model = finish()
