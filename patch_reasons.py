import io

J = '/workspace/susrepo/android/app/java/app/sussbury/guard/'
R = '/workspace/susrepo/android/app/res/'

# ---- Words: the reason tables are keyed by ISO code, the verdict tables by name
p = J + 'Words.java'
t = io.open(p, encoding='utf-8').read()
old = '''        String lang = languageName(c);'''
new = '''        // reasons.json is keyed by ISO code (ar, en, fr...), while the verdict
        // table is keyed by name. Looking a reason up by "Arabic" always missed,
        // so every warning fell back to "no known danger" instead of its reason.
        String lang = reasonsKey(languageName(c));'''
assert old in t
t = t.replace(old, new, 1)

old = '''    private static String template(String lang, String code) {'''
new = '''    private static String reasonsKey(String name) {
        if ("Arabic".equals(name)) return "ar";
        if ("French".equals(name)) return "fr";
        if ("Spanish".equals(name)) return "es";
        if ("German".equals(name)) return "de";
        if ("Dutch".equals(name)) return "nl";
        return "en";
    }

    private static String template(String lang, String code) {'''
assert old in t
t = t.replace(old, new, 1)
t = t.replace('''            if (line == null) line = template("English", s.optString("code", ""));''',
              '''            if (line == null) line = template("en", s.optString("code", ""));''', 1)
io.open(p, 'w', encoding='utf-8').write(t)

# ---- The copy has to say what the rule now is: confirmed blocks, candidate warns
p = R + 'values-ar/strings.xml'
t = io.open(p, encoding='utf-8').read()
old = '1. مكالمة من رقم في اللائحة بخطورة 3 أو 5 تُحجب قبل أن ترن.'
new = '1. مكالمة من رقم مؤكَّد في اللائحة تُحجب قبل أن ترن. المؤكَّد هو ما رصده ثلاثة أجهزة مختلفة أو عشرة تقارير. الباقي يَرِن مع تحذير.'
assert old in t, 'how_body'
t = t.replace(old, new, 1)
io.open(p, 'w', encoding='utf-8').write(t)
print('words + copy patched')
