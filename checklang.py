import re, subprocess
apk = '/downloads/sussbury-1.2.0-design.apk'
out = subprocess.run(['/tmp/sdk/build-tools/34.0.0/aapt2', 'dump', 'strings', apk],
                     capture_output=True)
t = out.stdout.decode('utf-8', 'replace')
ar = [l for l in t.splitlines() if re.search('[\u0600-\u06FF]', l)]
print('arabic strings:', len(ar))
darija = ['دابا', 'ديال', 'واخا', 'بزاف', 'شنو', 'كيفاش', 'دير', 'كتير', 'حيت', 'مزيان', 'غادي', 'كيدير', 'ديرو']
hits = []
for w in darija:
    for l in ar:
        if w in l:
            hits.append((w, l.strip()[:100]))
print('darija hits:', len(hits))
for h in hits[:10]:
    print(' ', h)
lat = re.findall('[\u0660-\u0669]', t)
print('arabic-indic digits:', len(lat))
eng = [l for l in t.splitlines() if re.search(r'[A-Za-z]{4,}', l) and 'sussbury.vercel.app' not in l]
print('latin-script strings:', len(eng))
for l in eng[:6]:
    print('  ', l.strip()[:90])
