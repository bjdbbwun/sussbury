import io
p = '/workspace/susrepo/android/app/java/app/sussbury/guard/Words.java'
t = io.open(p, encoding='utf-8').read()

# verdict(): the verdicts table is keyed by language NAME ("Arabic")
old_v = '''        // reasons.json is keyed by ISO code (ar, en, fr...), while the verdict
        // table is keyed by name. Looking a reason up by "Arabic" always missed,
        // so every warning fell back to "no known danger" instead of its reason.
        String lang = reasonsKey(languageName(c));
        String w = word(lang, key);'''
new_v = '''        // The verdict table is keyed by language name ("Arabic"), the reason
        // table by ISO code ("ar"). Mixing the two made every warning fall back
        // to English, or to "no known danger", on a phone that was not Arabic.
        String lang = languageName(c);
        String w = word(lang, key);'''
assert old_v in t
t = t.replace(old_v, new_v, 1)

# reasons(): the reasons table is keyed by ISO code
old_r = '''        String lang = languageName(c);
        for (int i = 0; i < signals.length() && out.size() < max; i++) {'''
new_r = '''        String lang = reasonsKey(languageName(c));
        for (int i = 0; i < signals.length() && out.size() < max; i++) {'''
assert old_r in t
t = t.replace(old_r, new_r, 1)
io.open(p, 'w', encoding='utf-8').write(t)
print('verdict/reasons keys fixed')
