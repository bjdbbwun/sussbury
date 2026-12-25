package app.sussbury.guard;

/**
 * The registry rules, tested without a phone: what makes a card "spam", which
 * extra lines it may add, and the rule the product cares about most - a number
 * in the shared registry never becomes "dangerous".
 */
public final class SpamTest {

    private static int passed;
    private static int failed;

    private static void check(String name, boolean ok) {
        if (ok) {
            passed++;
        } else {
            failed++;
            System.out.println("FAIL " + name);
        }
    }

    private static Spam.Registry entry(boolean present, boolean active, int count,
                                       String category, boolean multiple, boolean spoof) {
        Spam.Registry r = new Spam.Registry();
        r.present = present;
        r.active = active;
        r.reportCount = count;
        r.category = category;
        r.multiple = multiple;
        r.spoof = spoof;
        return r;
    }

    public static void main(String[] args) {
        check("no answer at all is not spam", !Spam.isSpam(null));
        check("a number outside the registry is not spam",
                !Spam.isSpam(entry(false, false, 0, "", false, false)));
        check("an inactive entry is not spam",
                !Spam.isSpam(entry(true, false, 5, "asked_money", true, true)));
        check("an active entry is spam",
                Spam.isSpam(entry(true, true, 3, "asked_money", false, false)));
        check("an active entry with zero reports is still an entry",
                Spam.isSpam(entry(true, true, 0, "", false, false)));

        check("the card says spam", "spam".equals(Spam.cardVerdict(entry(true, true, 2, "", false, false))));
        check("no entry means no card word", "".equals(Spam.cardVerdict(entry(false, false, 0, "", false, false))));
        check("spam never becomes the danger verdict",
                !"dangerous".equals(Spam.cardVerdict(entry(true, true, 99, "", true, true))));
        check("spam never becomes the suspicious verdict either",
                !"suspicious".equals(Spam.cardVerdict(entry(true, true, 99, "", true, true))));

        check("multiple reports is shown when the registry says so",
                Spam.showsMultiple(entry(true, true, 4, "", true, false)));
        check("a single report is not called multiple",
                !Spam.showsMultiple(entry(true, true, 1, "", false, false)));
        check("an inactive entry shows no extra line",
                !Spam.showsMultiple(entry(true, false, 9, "", true, true)));

        check("the spoof line is shown when the registry says so",
                Spam.showsSpoof(entry(true, true, 2, "", false, true)));
        check("no spoof line without the flag",
                !Spam.showsSpoof(entry(true, true, 2, "", false, false)));
        check("no spoof line on an inactive entry",
                !Spam.showsSpoof(entry(true, false, 2, "", false, true)));
        check("no spoof line when the number is not in the registry",
                !Spam.showsSpoof(entry(false, false, 0, "", false, true)));

        System.out.println(passed + " passed, " + failed + " failed");
        if (failed > 0) System.exit(1);
    }
}
