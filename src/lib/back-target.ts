// Where the back control on the check screen goes.
//
// The check screen is a tab inside the shell, not a route of its own, so the
// browser's history holds no entry for it: navigate(-1) would leave the app
// instead of closing the screen. The screen is reachable from the home tab, the
// history rows, the family screen and the rail, so going back should undo the
// one move that opened it. The dashboard remembers the tab it left, and this
// decides what to do with it: that tab, or home when there is nothing to undo
// (a reload, a direct link, or a previous tab that is the check screen itself).

/** The tab a back control should open. */
export function backTarget(previous: string | null | undefined, current: string, home = 'scanner'): string {
  const from = (previous ?? '').trim();
  if (!from) return home;
  if (from === current) return home;
  return from;
}
