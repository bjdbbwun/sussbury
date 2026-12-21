// Where the back control on the scan screen goes.
//
// The scan screen is a full screen with its own back control, and it can be
// reached from any tab: the overview's primary button, the history rows, the
// family screen, the settings shortcuts, or the bottom rail. Going back should
// undo that one move, not guess. So the dashboard remembers the tab it left,
// and this decides what to do with it: the tab it came from, and the overview
// when there is no history to go back to (a deep link, a reload, or a tab that
// is the scan screen itself).

/** The tab a back control should open. */
export function backTarget(previous: string | null | undefined, current: string, home = 'scanner'): string {
  const from = (previous ?? '').trim();
  if (!from) return home;
  if (from === current) return home;
  return from;
}
