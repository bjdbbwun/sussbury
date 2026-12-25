import re, io, subprocess
apk = '/workspace/susrepo/android/build/sussbury-1.1.7-brand.apk'
out = subprocess.run(['/tmp/sdk/build-tools/34.0.0/aapt2', 'dump', 'strings', apk],
                     capture_output=True)
t = out.stdout.decode('utf-8', 'replace')
ai = re.findall('[\u0660-\u0669]', t)
print('arabic-indic digits in built APK:', len(ai))
for l in t.splitlines():
    if 'مكالمة من رقم' in l:
        print('how_body:', l.strip()[:140])
print('latin check:', '1.' in t and '2.' in t and '3.' in t)
