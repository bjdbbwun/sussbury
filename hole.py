import io, re

p = '/workspace/susrepo/android/app/res/drawable/ic_shield.xml'
shield = 'M54,16 L86,29 V54 C86,73 71,86 54,92 C37,86 22,73 22,54 V29 Z'
t = io.open(p, encoding='utf-8').read()
s = re.search(r'fillColor="#0E1211" android:pathData="([^"]+)"', t).group(1)

# One path, two subpaths, evenOdd: the S is a hole in the shield, so a colour
# filter over the whole drawable cannot flatten it.
combined = shield + ' ' + s
out = '''<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#3DDC97" android:fillType="evenOdd"
        android:pathData="%s" />
</vector>
''' % combined
io.open(p, 'w', encoding='utf-8').write(out)

out2 = '''<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#0E1211" android:pathData="M0,0h108v108h-108z" />
    <path android:fillColor="#3DDC97" android:fillType="evenOdd"
        android:pathData="%s" />
</vector>
''' % combined
io.open('/workspace/susrepo/android/app/res/drawable/ic_launcher.xml', 'w', encoding='utf-8').write(out2)
print('ok', len(combined))
