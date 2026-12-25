package app.sussbury.guard;

import android.content.Context;
import android.content.res.Configuration;
import android.os.Build;

import java.util.Locale;

/**
 * The app's language, chosen by the person and remembered.
 *
 * Arabic is the default: the app is Arabic first, and a phone set to a language
 * the app does not speak must not decide that. The six languages are the ones
 * the product speaks, and the choice is applied to the context so every string
 * and the layout direction follow it.
 */
public final class Lang {

    public static final String[] TAGS = {"ar", "en", "fr", "es", "de", "nl"};
    public static final String[] NAMES = {"العربية", "English", "Français", "Español", "Deutsch", "Nederlands"};

    private Lang() {
    }

    public static String current(Context c) {
        String tag = Prefs.language(c);
        for (String t : TAGS) if (t.equals(tag)) return tag;
        return "ar";
    }

    public static void set(Context c, String tag) {
        Prefs.setLanguage(c, tag);
    }

    /** Arabic reads right to left; the other five read left to right. */
    public static boolean isRtl(Context c) {
        return "ar".equals(current(c));
    }

    public static Context wrap(Context base) {
        String tag = current(base);
        Locale locale = new Locale(tag);
        Locale.setDefault(locale);
        Configuration config = new Configuration(base.getResources().getConfiguration());
        if (Build.VERSION.SDK_INT >= 24) {
            config.setLocale(locale);
            config.setLayoutDirection(locale);
            return base.createConfigurationContext(config);
        }
        config.locale = locale;
        config.setLayoutDirection(locale);
        return base.createConfigurationContext(config);
    }

    /** The language name as the person sees it in their own language. */
    public static String label(int index) {
        return NAMES[index];
    }
}
