const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const fullFmt = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'short', timeZone: 'UTC' });

/**
 * Formats a launch date honouring the API's precision (a launch known only to the
 * month must not claim a specific day). Dates are shown in UTC so everyone sees the same day.
 * @returns {{label: string, title: string, dateTime: string | undefined}}
 */
export function formatLaunchDate(iso, precision) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return { label: 'TBD', title: 'Launch date to be determined', dateTime: undefined };
  const p = (precision || '').toLowerCase();
  let label;
  if (p === 'year') label = String(d.getUTCFullYear());
  else if (p === 'month') label = monthFmt.format(d);
  else label = dateFmt.format(d).replace(',', '');
  return { label, title: `${fullFmt.format(d)} UTC`, dateTime: d.toISOString() };
}

/** "754", "1,000" — one number format everywhere. */
export const formatCount = (n) => n.toLocaleString('en-US');

/** "1 launch" / "754 launches". */
export const launchCount = (n) => `${formatCount(n)} ${n === 1 ? 'launch' : 'launches'}`;
