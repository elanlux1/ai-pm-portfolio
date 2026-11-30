// One Telegram message per recipient.
// Chat IDs are never put on items: the Telegram node reads them from Config by recipient name.
// Mon + Tue: Jordi AND Laura (decision D2). Other days: Jordi only.
const now = DateTime.now().setZone('Europe/Madrid');

const recipients = [{ name: 'Jordi' }];
if (now.weekday === 1 || now.weekday === 2) recipients.push({ name: 'Laura' });
const names = recipients.map((r) => r.name).join(', ');

const out = [];
$input.all().forEach((item, i) => {
  for (const r of recipients) {
    out.push({
      json: {
        review_id: item.json.review_id,
        recipient_name: r.name,
        recipients: names,
        source: 'new',
        text: 'For: <b>' + r.name + '</b>\n\n' + item.json.alert_body,
      },
      pairedItem: { item: i },
    });
  }
});
return out;
