import io, re, sys

base = '/workspace/susrepo/android/app/'

# 1) Java palette: the real colours of the UI live here, not in colors.xml
p = base + 'java/app/sussbury/guard/MainActivity.java'
t = io.open(p, encoding='utf-8').read()
pairs = [
    ('0xFF0B1422', '0xFF0E1211'),  # BG
    ('0xFF172638', '0xFF202423'),  # SURFACE
    ('0xFF22334A', '0xFF2B2E2D'),  # LINE
    ('0xFFF4F7FA', '0xFFF2F5F3'),  # INK
    ('0xFFA8B4C2', '0xFFAEB7B3'),  # MUTED
    ('0xFF8FD0FF', '0xFF3DDC97'),  # ACCENT
    ('0xFF061422', '0xFF0E1211'),  # ON_ACCENT
    ('0xFFEF5350', '0xFFFF7A6B'),  # DANGER
    ('0xFF0E1B2C', '0xFF262A29'),  # card gradient top
    ('0xFF2A3F5C', '0xFF2B2E2D'),  # card stroke
    ('0xFF9BD8FF', '0xFF6FE8B4'),  # cta gradient start
    ('0xFF5AA9E6', '0xFF2FBF85'),  # cta gradient end
]
for a, b in pairs:
    t = t.replace(a, b)
io.open(p, 'w', encoding='utf-8').write(t)

# 2) Notification colours
p = base + 'java/app/sussbury/guard/Notify.java'
t = io.open(p, encoding='utf-8').read()
for a, b in [('0xFF22C78A', '0xFF4FDDA0'), ('0xFFF2B84B', '0xFFF0B24A'),
             ('0xFFEF5350', '0xFFFF7A6B'), ('0xFFA8B4C2', '0xFFAEB7B3')]:
    t = t.replace(a, b)
io.open(p, 'w', encoding='utf-8').write(t)

# 3) The S inside the shield was placed too high: fix translateY
for f in ('res/drawable/ic_shield.xml', 'res/drawable/ic_launcher.xml'):
    p = base + f
    t = io.open(p, encoding='utf-8').read()
    t = t.replace('android:translateY="39.93"', 'android:translateY="69.07"')
    io.open(p, 'w', encoding='utf-8').write(t)

print('patched')
for f in ('java/app/sussbury/guard/MainActivity.java', 'java/app/sussbury/guard/Notify.java'):
    left = re.findall(r'0xFF[0-9A-F]{6}', io.open(base + f, encoding='utf-8').read())
    print(f, sorted(set(left)))
