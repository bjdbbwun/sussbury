import re, io

# Bake the transform into the S glyph's coordinates: no <group>, no surprises.
S_PATH = ("M289 -12Q205 -12 144.5 20.5Q84 53 42 110L104 162Q141 113 186.0 87.5"
          "Q231 62 292 62Q367 62 406.5 98.0Q446 134 446 194Q446 227 433.0 250.0"
          "Q420 273 391.5 288.5Q363 304 317 314L260 327Q197 342 153.0 366.0"
          "Q109 390 86.0 428.0Q63 466 63 519Q63 581 92.0 623.5Q121 666 173.5 688.0"
          "Q226 710 294 710Q373 710 429.5 681.0Q486 652 525 596L462 550"
          "Q434 590 392.5 613.0Q351 636 290 636Q223 636 184.5 607.0Q146 578 146 522"
          "Q146 489 160.5 467.0Q175 445 204.0 430.5Q233 416 277 406L334 393"
          "Q402 378 445.0 352.0Q488 326 508.5 288.0Q529 250 529 198Q529 134 500.0 87.0"
          "Q471 40 417.5 14.0Q364 -12 289 -12Z")

SX, SY, TX, TY = 0.04517, -0.04517, 41.10, 69.07

tokens = re.findall(r'[MLQCZmlqcz]|-?\d+(?:\.\d+)?', S_PATH)
out = []
x = y = 0.0
cmd = None
nums = []
def flush(cmd, nums):
    if not nums:
        return
    res = []
    for i in range(0, len(nums), 2):
        px, py = float(nums[i]), float(nums[i+1])
        res.append('%.2f,%.2f' % (px * SX + TX, py * SY + TY))
    out.append(cmd + ' ' + ' '.join(res))

for tok in tokens:
    if tok.isalpha():
        flush(cmd, nums)
        cmd = tok
        nums = []
    else:
        nums.append(tok)
flush(cmd, nums)

baked = ' '.join(out)
print(baked[:160])

vector = '''<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#3DDC97" android:pathData="M54,16 L86,29 V54 C86,73 71,86 54,92 C37,86 22,73 22,54 V29 Z" />
    <path android:fillColor="#0E1211" android:pathData="%s" />
</vector>
''' % baked
io.open('/workspace/susrepo/android/app/res/drawable/ic_shield.xml', 'w', encoding='utf-8').write(vector)

launcher = '''<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#0E1211" android:pathData="M0,0h108v108h-108z" />
    <path android:fillColor="#3DDC97" android:pathData="M54,16 L86,29 V54 C86,73 71,86 54,92 C37,86 22,73 22,54 V29 Z" />
    <path android:fillColor="#0E1211" android:pathData="%s" />
</vector>
''' % baked
io.open('/workspace/susrepo/android/app/res/drawable/ic_launcher.xml', 'w', encoding='utf-8').write(launcher)
print('written')
