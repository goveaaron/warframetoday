// Tells you when something breaks. Set ALERT_URL to a Discord webhook or an ntfy.sh address to get a phone message.
export async function alert(title, text) {
  console.error(`\n!! ${title}\n   ${text}\n`);
  const url = process.env.ALERT_URL;
  if (!url) return false;
  const discord = /discord(app)?\.com\/api\/webhooks/.test(url);
  try {
    const r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(10e3), ...(discord ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: `**${title}**\n${text}`.slice(0, 1900) }) } : { headers: { title: title.replace(/[^\x20-\x7e]/g, '') }, body: text }) });
    if (!r.ok) throw new Error(`error ${r.status}`);
    return true;
  } catch (e) { console.error(`   (The alert message itself could not be sent: ${e.message})`); return false; }
}
