package app.sussbury.guard;

/**
 * What the shared reports registry says about a number, and the only claims the
 * card may make from it.
 *
 * Two different things come back from /api/v1/money/check and they are not the
 * same evidence: "reports" is what this person filed themselves, and
 * "reportedNumber" is the shared registry. The caller card reads only the
 * shared registry, and a number in it reads "spam" - never the engine's
 * "dangerous".
 */
public final class Spam {

    /** The shared registry's entry for one number, reduced to what the card needs. */
    public static final class Registry {
        /** False when the number is not in the shared registry at all. */
        public boolean present;
        /** A number the registry has retired is not spam any more. */
        public boolean active;
        public int reportCount;
        /** The reason most reports gave, as the registry names it. */
        public String category = "";
        public boolean multiple;
        public boolean spoof;
    }

    private Spam() {}

    /** Only an entry that exists and is still active makes a spam card. */
    public static boolean isSpam(Registry r) {
        return r != null && r.present && r.active;
    }

    /**
     * The card's word for a registry hit. It is a separate word from the
     * engine's verdicts on purpose: there is no path from here to "dangerous".
     */
    public static String cardVerdict(Registry r) {
        return isSpam(r) ? "spam" : "";
    }

    /** "Multiple reports" only when the registry says more than one person filed. */
    public static boolean showsMultiple(Registry r) {
        return isSpam(r) && r.multiple;
    }

    /** The spoof line rides on the same card, and only when the registry says so. */
    public static boolean showsSpoof(Registry r) {
        return isSpam(r) && r.spoof;
    }
}
