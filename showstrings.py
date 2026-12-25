import io, re
p = '/workspace/susrepo/android/app/res/values-ar/strings.xml'
t = io.open(p, encoding='utf-8').read()
for name in ('password', 'forgot_password', 'no_account_note'):
    m = re.search(r'<string name="%s">(.*?)</string>' % name, t)
    if m:
        print(name, repr(m.group(1)))
