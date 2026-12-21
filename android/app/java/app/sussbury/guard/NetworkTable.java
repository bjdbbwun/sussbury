package app.sussbury.guard;

import org.json.JSONObject;

/**
 * The numbering plan as a lookup, with no Android in it.
 *
 * Kept apart from Network so the same code can be run outside a phone: the
 * table and the rule are the part that has to be right, and a test can exercise
 * them without an emulator.
 *
 * A prefix says who carries a line. It never says whose line it is.
 */
public final class NetworkTable {

    public static final class Label {
        public final String operator; // iam | orange | inwi
        public final String line;     // mobile | fixed | service
        public final String area;     // casablanca | marrakech | agadir | rabat | tanger, or null

        Label(String operator, String line, String area) {
            this.operator = operator;
            this.line = line;
            this.area = area;
        }
    }

    private final JSONObject mobile;
    private final JSONObject fixed;
    private final JSONObject fixedAreas;
    private final JSONObject service;
    private final JSONObject areas;

    public NetworkTable(JSONObject root) {
        mobile = root == null ? null : root.optJSONObject("mobile");
        fixed = root == null ? null : root.optJSONObject("fixed");
        fixedAreas = root == null ? null : root.optJSONObject("fixedAreas");
        service = root == null ? null : root.optJSONObject("service");
        areas = root == null ? null : root.optJSONObject("areas");
    }

    /**
     * The label for a Moroccan number, or null when the plan does not place it.
     *
     * @param national the ten-digit form with its leading zero, "0612345678".
     */
    public Label label(String national) {
        if (national == null || national.length() != 10 || national.charAt(0) != '0') return null;
        char lead = national.charAt(1);
        if (lead == '6' || lead == '7') {
            String operator = opt(mobile, national.substring(0, 4));
            return operator == null ? null : new Label(operator, "mobile", null);
        }
        if (lead == '5') {
            String operator = opt(fixed, national.substring(0, 5));
            if (operator == null) operator = opt(fixedAreas, national.substring(0, 4));
            if (operator == null) return null;
            return new Label(operator, "fixed", opt(areas, national.substring(0, 4)));
        }
        if (lead == '8') {
            String operator = opt(service, national.substring(0, 5));
            if (operator == null) operator = opt(service, national.substring(0, 6));
            return operator == null ? null : new Label(operator, "service", null);
        }
        return null;
    }

    private static String opt(JSONObject o, String key) {
        if (o == null) return null;
        String value = o.optString(key, "");
        return value.isEmpty() ? null : value;
    }
}
