import io, os, re, subprocess

REPO = '/workspace/susrepo/android/app'
SHIELD = io.open(REPO + '/res/drawable/ic_shield.xml', encoding='utf-8').read()
path = re.search(r'android:pathData="([^"]+)"', SHIELD).group(1)
# The path is shield outline + the S as a second subpath; split them.
shield_part, s_part = path.split(' M 54.15,69.61', 1)
s_part = 'M 54.15,69.61' + s_part

BG = '#0E1211'
GREEN = '#3DDC97'

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 108 108">
  <rect x="0" y="0" width="108" height="108" rx="24" ry="24" fill="{bg}"/>
  <g transform="translate(54,54) scale(0.78) translate(-54,-54)">
    <path d="{shield}" fill="{green}"/>
    <path d="{s}" fill="{bg}"/>
  </g>
</svg>
'''.format(bg=BG, green=GREEN, shield=shield_part, s=s_part)

io.open('/workspace/icon.svg', 'w', encoding='utf-8').write(svg)

# full-bleed square version for the adaptive background/preview (no rounded corners)
svg_full = svg.replace('rx="24" ry="24"', 'rx="0" ry="0"')
io.open('/workspace/icon_full.svg', 'w', encoding='utf-8').write(svg_full)

for name, src in (('icon', '/workspace/icon.svg'), ('icon_full', '/workspace/icon_full.svg')):
    r = subprocess.run(['/opt/instinct/media/bin/magick', '-background', 'none', src,
                        '-resize', '512x512', '/workspace/%s.png' % name],
                       capture_output=True, text=True)
    print(name, 'rc', r.returncode, r.stderr.strip()[:200])

# --- legacy mipmaps -------------------------------------------------------
densities = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for d, px in densities.items():
    out_dir = REPO + '/res/mipmap-' + d
    os.makedirs(out_dir, exist_ok=True)
    subprocess.run(['/opt/instinct/media/bin/magick', '/workspace/icon.png',
                    '-resize', '%dx%d' % (px, px), '-strip', out_dir + '/ic_launcher.png'],
                   check=True)
print('mipmaps written')

# --- adaptive icon --------------------------------------------------------
os.makedirs(REPO + '/res/mipmap-anydpi-v26', exist_ok=True)
io.open(REPO + '/res/mipmap-anydpi-v26/ic_launcher.xml', 'w', encoding='utf-8').write(
'''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
''')

def vector(path_data, fill, extra_group=''):
    return '''<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <group android:pivotX="54" android:pivotY="54" android:scaleX="0.72" android:scaleY="0.72">
        <path android:fillColor="{fill}" android:fillType="evenOdd"
            android:pathData="{d}" />
    </group>
</vector>
'''.format(fill=fill, d=path_data)

io.open(REPO + '/res/drawable/ic_launcher_foreground.xml', 'w', encoding='utf-8').write(vector(path, GREEN))
io.open(REPO + '/res/drawable/ic_launcher_monochrome.xml', 'w', encoding='utf-8').write(vector(path, '#FFFFFF'))

vals = REPO + '/res/values/ic_launcher_background.xml'
io.open(vals, 'w', encoding='utf-8').write(
'''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">%s</color>
</resources>
''' % BG)

# --- manifest -------------------------------------------------------------
mf = REPO + '/AndroidManifest.xml'
m = io.open(mf, encoding='utf-8').read()
m2 = m.replace('android:icon="@drawable/ic_launcher"',
               'android:icon="@mipmap/ic_launcher"\n        android:roundIcon="@mipmap/ic_launcher"')
assert m2 != m
io.open(mf, 'w', encoding='utf-8').write(m2)
print('adaptive + monochrome + manifest done')
