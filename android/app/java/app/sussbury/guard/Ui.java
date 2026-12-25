package app.sussbury.guard;

import android.content.Context;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * The design system, in one place: the colours, the spacing scale, the type
 * scale, the Material Symbols Rounded icon font and the handful of shapes every
 * screen is made of. Screens compose these; nothing here knows about data.
 *
 * Rules kept here so a screen cannot drift from them:
 *  - spacing comes only from the SP steps (4/8/12/16/20/24)
 *  - text sizes come only from the TYPE steps
 *  - green is an action colour, never decoration
 */
public final class Ui {

    // ------------------------------------------------------------- colours
    public static final int BG = 0xFF0A0B0B;
    public static final int CARD = 0xFF141516;
    public static final int TILE = 0xFF1B1C1E;
    public static final int STROKE = 0xFF26282A;
    public static final int INK = 0xFFF2F5F3;
    public static final int MUTED = 0xFF8B9491;
    public static final int ACCENT = 0xFF3DDC97;
    public static final int ON_ACCENT = 0xFF06231A;
    public static final int DANGER = 0xFFFF6B5E;
    public static final int WARN = 0xFFE8A33D;

    // ------------------------------------------------------------- spacing
    public static final int S1 = 4, S2 = 8, S3 = 12, S4 = 16, S5 = 20, S6 = 24;

    // ---------------------------------------------------------------- type
    public static final float T_BADGE = 11f, T_SUB = 12.5f, T_CHIP = 13f, T_LINE = 15f,
            T_BODY = 17f, T_HEAD = 20f, T_TITLE = 22f, T_CALLER = 29f;

    private static Typeface iconTypeface;

    private Ui() {
    }

    public static int dp(Context c, float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v,
                c.getResources().getDisplayMetrics()));
    }

    // ---------------------------------------------------------------- icons
    /** Material Symbols Rounded, drawn as a ligature in the shipped font. */
    public static TextView icon(Context c, String name, int sizeDp, int color) {
        if (iconTypeface == null) {
            AssetManager am = c.getAssets();
            iconTypeface = Typeface.createFromAsset(am, "material-symbols-rounded.ttf");
        }
        TextView t = new TextView(c);
        t.setText(name);
        t.setTypeface(iconTypeface);
        t.setTextSize(TypedValue.COMPLEX_UNIT_DIP, sizeDp);
        t.setTextColor(color);
        t.setIncludeFontPadding(false);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine(true);
        return t;
    }

    // ----------------------------------------------------------- primitives
    public static GradientDrawable shape(int fill, int strokeColor, int strokeDp, Context c, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.RECTANGLE);
        d.setColor(fill);
        d.setCornerRadius(dp(c, radiusDp));
        if (strokeDp > 0) d.setStroke(dp(c, strokeDp), strokeColor);
        return d;
    }

    public static TextView label(Context c, String text, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(text);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setTypeface(bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        t.setIncludeFontPadding(false);
        t.setLineSpacing(dp(c, 3), 1f);
        return t;
    }

    public static View spacer(Context c, int hDp) {
        View v = new View(c);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(c, hDp)));
        return v;
    }

    public static LinearLayout column(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return l;
    }

    public static LinearLayout row(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        l.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return l;
    }

    /** A screen body: 20dp side padding, scrolls, sits above the bottom bar. */
    public static LinearLayout page(Context c) {
        LinearLayout l = column(c);
        l.setPadding(dp(c, S5), dp(c, S2), dp(c, S5), dp(c, S6));
        return l;
    }

    // --------------------------------------------------------------- pieces
    /** 44dp rounded square holding a 24dp icon, the anchor of every list row. */
    public static TextView iconTile(Context c, String name, int color) {
        TextView t = icon(c, name, 24, color);
        t.setLayoutParams(new LinearLayout.LayoutParams(dp(c, 44), dp(c, 44)));
        t.setBackground(shape(TILE, 0, 0, c, 14));
        return t;
    }

    /** 40dp square outline button used in the top bar. */
    public static TextView iconButton(Context c, String name, int color, View.OnClickListener click) {
        TextView t = icon(c, name, 24, color);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(c, 40), dp(c, 40));
        t.setLayoutParams(lp);
        t.setBackground(shape(Color.TRANSPARENT, STROKE, 1, c, 12));
        t.setOnClickListener(click);
        t.setClickable(click != null);
        return t;
    }

    /** The verdict badge: pill at the far edge of a row. */
    public static TextView pill(Context c, String text, int color) {
        TextView t = label(c, text, T_CHIP, color, false);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine(true);
        int h = dp(c, 24);
        t.setPadding(dp(c, 10), 0, dp(c, 10), 0);
        t.setMinHeight(h);
        t.setBackground(shape(soft(color), color, 0, c, 999));
        return t;
    }

    /** A tint of a verdict colour, for the pill and the verdict card. */
    public static int soft(int color) {
        return Color.argb(46, Color.red(color), Color.green(color), Color.blue(color));
    }

    /**
     * One list row: icon tile, two lines of text, one badge at the edge, no
     * divider. Height 68dp, image 44dp, gap 14dp.
     */
    public static LinearLayout listRow(Context c, String iconName, int iconColor, String title,
                                       String sub, int subColor, TextView badge,
                                       View.OnClickListener click) {
        LinearLayout r = row(c);
        r.setMinimumHeight(dp(c, 68));
        r.setPadding(0, dp(c, 8), 0, dp(c, 8));
        if (click != null) {
            r.setClickable(true);
            r.setOnClickListener(click);
            r.setBackground(ripple(c, Color.TRANSPARENT, 16));
        }

        r.addView(iconTile(c, iconName, iconColor));

        LinearLayout words = column(c);
        LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        wlp.leftMargin = dp(c, 14);
        wlp.rightMargin = dp(c, 14);
        words.setLayoutParams(wlp);
        words.setGravity(Gravity.CENTER_VERTICAL);
        TextView t = label(c, title, T_LINE, INK, true);
        t.setMaxLines(1);
        t.setEllipsize(TextUtils.TruncateAt.END);
        words.addView(t);
        if (sub != null && !sub.isEmpty()) {
            TextView s = label(c, sub, T_SUB, subColor, false);
            s.setMaxLines(1);
            s.setEllipsize(TextUtils.TruncateAt.END);
            LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            slp.topMargin = dp(c, 3);
            s.setLayoutParams(slp);
            words.addView(s);
        }
        r.addView(words);
        if (badge != null) r.addView(badge);
        return r;
    }

    /** Full width 52dp action button. Green means "this does something". */
    public static TextView button(Context c, String text, boolean primary, View.OnClickListener click) {
        TextView t = label(c, text, T_BODY, primary ? ON_ACCENT : INK, true);
        t.setGravity(Gravity.CENTER);
        t.setMinHeight(dp(c, 52));
        t.setBackground(primary
                ? ripple(c, ACCENT, 16)
                : shape(Color.TRANSPARENT, STROKE, 1, c, 16));
        t.setClickable(true);
        t.setOnClickListener(click);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        t.setLayoutParams(lp);
        return t;
    }

    public static RippleDrawable ripple(Context c, int fill, int radiusDp) {
        return new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF),
                shape(fill, 0, 0, c, radiusDp), null);
    }

    /** A text field: 16dp radius, 1dp stroke, hint in muted. */
    public static EditText field(Context c, String hint, int inputType) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, T_LINE);
        e.setTextColor(INK);
        e.setHintTextColor(MUTED);
        e.setTypeface(Typeface.DEFAULT);
        e.setInputType(inputType);
        e.setBackground(shape(CARD, STROKE, 1, c, 16));
        e.setPadding(dp(c, 16), dp(c, 16), dp(c, 16), dp(c, 16));
        e.setMinHeight(dp(c, 54));
        return e;
    }

    /** The top bar: title on the leading side, optional trailing action. */
    public static LinearLayout topBar(Context c, String title, View trailing) {
        LinearLayout r = row(c);
        r.setPadding(0, dp(c, 6), 0, dp(c, 14));
        TextView t = label(c, title, T_TITLE, INK, true);
        t.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        r.addView(t);
        if (trailing != null) r.addView(trailing);
        return r;
    }

    /** Section caption: small, muted, sits above a group of rows. */
    public static TextView sectionCaption(Context c, String text) {
        TextView t = label(c, text, T_CHIP, MUTED, false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(c, S5);
        lp.bottomMargin = dp(c, S1);
        t.setLayoutParams(lp);
        return t;
    }

    // ----------------------------------------------------------- bottom bar
    public static final int[] TAB_LABELS = {R.string.tab_home, R.string.tab_check,
            R.string.tab_history, R.string.tab_family, R.string.tab_profile};
    public static final String[] TAB_ICONS = {"home", "shield", "history", "group", "person"};

    /** Five tabs, right to left: الرئيسية، الفحص، السجل، العائلة، حسابي. */
    public static LinearLayout bottomBar(Context c, int active, View.OnClickListener click) {
        LinearLayout bar = row(c);
        bar.setBackground(shape(BG, STROKE, 0, c, 0));
        bar.setPadding(0, dp(c, 8), 0, dp(c, 8));
        // A hairline on top, drawn as a 1dp view above the icons.
        LinearLayout wrap = column(c);
        View line = new View(c);
        line.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(c, 1)));
        line.setBackgroundColor(STROKE);
        wrap.addView(line);
        for (int i = 0; i < TAB_LABELS.length; i++) {
            final int index = i;
            LinearLayout item = column(c);
            item.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            item.setGravity(Gravity.CENTER_HORIZONTAL);
            item.setPadding(0, dp(c, 8), 0, dp(c, 6));
            boolean on = i == active;
            TextView ic = icon(c, TAB_ICONS[i], 24, on ? ACCENT : MUTED);
            ic.setLayoutParams(new LinearLayout.LayoutParams(dp(c, 24), dp(c, 24)));
            item.addView(ic);
            TextView lb = label(c, c.getString(TAB_LABELS[i]), T_BADGE, on ? ACCENT : MUTED, on);
            LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            llp.topMargin = dp(c, 4);
            lb.setLayoutParams(llp);
            item.addView(lb);
            item.setClickable(true);
            item.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    if (click != null) click.onClick(v);
                    if (v.getTag() == null) v.setTag(index);
                }
            });
            item.setTag(Integer.valueOf(index));
            if (click != null) {
                item.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        v.setTag(Integer.valueOf(index));
                        click.onClick(v);
                    }
                });
            }
            bar.addView(item);
        }
        wrap.addView(bar);
        return wrap;
    }


    /** A type chip: icon + word, 44dp tall, green outline when selected. */
    public static LinearLayout chip(Context c, String iconName, String text, boolean on,
                                    View.OnClickListener click) {
        LinearLayout l = row(c);
        l.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(c, 44)));
        l.setPadding(dp(c, 14), 0, dp(c, 14), 0);
        l.setBackground(shape(on ? soft(ACCENT) : Color.TRANSPARENT, on ? ACCENT : STROKE, 1, c, 12));
        l.addView(icon(c, iconName, 18, on ? ACCENT : MUTED));
        TextView t = label(c, text, T_CHIP, on ? ACCENT : INK, on);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.rightMargin = dp(c, 6);
        t.setLayoutParams(lp);
        l.addView(t);
        l.setClickable(true);
        l.setOnClickListener(click);
        return l;
    }

    /** A filled card: 20dp radius, 16dp inside. */
    public static LinearLayout card(Context c) {
        LinearLayout l = column(c);
        l.setPadding(dp(c, S4), dp(c, S4), dp(c, S4), dp(c, S4));
        l.setBackground(shape(CARD, STROKE, 1, c, 20));
        return l;
    }


    /** A search field with the icon inside it, as the mock draws it. */
    public static LinearLayout searchField(Context c, String hint, View.OnClickListener click) {
        LinearLayout l = row(c);
        l.setPadding(dp(c, 16), 0, dp(c, 16), 0);
        l.setBackground(shape(CARD, STROKE, 1, c, 16));
        l.setMinimumHeight(dp(c, 54));
        l.addView(icon(c, "search", 24, MUTED));
        TextView t = label(c, hint, T_LINE, MUTED, false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lp.rightMargin = dp(c, 12);
        t.setLayoutParams(lp);
        l.addView(t);
        l.setClickable(true);
        l.setOnClickListener(click);
        return l;
    }


    /** A card that holds rows: 20dp radius, rows carry their own padding. */
    public static LinearLayout cardGroup(Context c) {
        LinearLayout l = column(c);
        l.setBackground(shape(CARD, STROKE, 1, c, 20));
        return l;
    }

    /** The hairline between two rows inside one card. */
    public static View divider(Context c) {
        View v = new View(c);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(c, 1));
        lp.leftMargin = dp(c, 16);
        lp.rightMargin = dp(c, 16);
        v.setLayoutParams(lp);
        v.setBackgroundColor(STROKE);
        return v;
    }

    /** A row inside a card: the same anatomy, 16dp from the card's edges. */
    public static LinearLayout cardRow(Context c, String iconName, int iconColor, String title,
                                       String sub, int subColor, View edge, View.OnClickListener click) {
        LinearLayout r = listRow(c, iconName, iconColor, title, sub, subColor, null, click);
        r.setPadding(dp(c, 16), dp(c, 10), dp(c, 16), dp(c, 10));
        if (edge != null) r.addView(edge);
        return r;
    }

    public static ScrollView scroller(Context c, View content) {
        ScrollView s = new ScrollView(c);
        s.setBackgroundColor(BG);
        s.setFillViewport(true);
        s.addView(content);
        return s;
    }
}
