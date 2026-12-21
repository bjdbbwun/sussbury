package app.sussbury.guard;

import android.content.Context;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Who carries a Moroccan number, read from the phone's own copy of the plan.
 *
 * The table is the ANRT's numbering plan, the same file the web app carries
 * (assets/moroccan-prefixes.json, read from the plan of 07.11.2025). It holds
 * prefixes, never numbers, and nothing in it was collected from a person.
 *
 * What it does not say, and must never be read as saying: whose number it is,
 * or whether the caller is honest. A prefix says who carries the line. A
 * scammer on an inwi mobile sits on the same range as everyone else on inwi.
 *
 * No background work: the table is read once, on the first call that needs it,
 * and every lookup after that is a map read. Nothing polls.
 */
public final class Network {

    private static NetworkTable table;
    private static boolean loaded;

    private Network() {}

    private static synchronized NetworkTable table(Context c) {
        if (loaded) return table;
        loaded = true;
        InputStream is = null;
        try {
            is = c.getAssets().open("moroccan-prefixes.json");
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            table = new NetworkTable(new JSONObject(new String(bo.toByteArray(), StandardCharsets.UTF_8)));
        } catch (Exception ignored) {
            // No table means no label, and the call is treated exactly as before.
        } finally {
            if (is != null) {
                try {
                    is.close();
                } catch (Exception ignored) {
                }
            }
        }
        return table;
    }

    public static NetworkTable.Label label(Context c, String national) {
        NetworkTable t = table(c);
        return t == null ? null : t.label(national);
    }

    /** The sentence the call card shows, in the language the phone is set to. */
    public static String sentence(Context c, String number, NetworkTable.Label label) {
        if (label == null) return "";
        String operator = c.getString(operatorRes(label.operator));
        String line = c.getString(lineRes(label.line));
        String area = label.area == null
                ? ""
                : c.getString(R.string.network_area, c.getString(areaRes(label.area)));
        return c.getString(R.string.network_label, number, operator, area, line);
    }

    /** The one true sentence about a number that is not Moroccan. */
    public static String outside(Context c, String number) {
        return c.getString(R.string.outside_morocco, number);
    }

    private static int operatorRes(String operator) {
        if ("orange".equals(operator)) return R.string.network_orange;
        if ("inwi".equals(operator)) return R.string.network_inwi;
        return R.string.network_iam;
    }

    private static int lineRes(String line) {
        if ("fixed".equals(line)) return R.string.line_fixed;
        if ("service".equals(line)) return R.string.line_service;
        return R.string.line_mobile;
    }

    private static int areaRes(String area) {
        if ("marrakech".equals(area)) return R.string.area_marrakech;
        if ("agadir".equals(area)) return R.string.area_agadir;
        if ("rabat".equals(area)) return R.string.area_rabat;
        if ("tanger".equals(area)) return R.string.area_tanger;
        return R.string.area_casablanca;
    }
}
