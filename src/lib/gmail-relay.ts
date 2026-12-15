/**
 * Google Apps Script that lets the API send login codes from the admin's own Gmail over HTTPS.
 * Railway Trial/Hobby block SMTP, but HTTPS calls to script.google.com always work.
 * Keep in sync with Backend/scripts/gmail-relay.gs.
 */
export function gmailRelayScript(secret: string) {
  return `// Doctor Platform — Gmail login-code sender
// Paste this into https://script.google.com (New project), then Deploy → New deployment → Web app.
const SECRET = '${secret || 'PASTE-THE-SECRET-FROM-THE-ADMIN-DASHBOARD'}';

function doPost(e) {
  const reply = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.secret !== SECRET) return reply({ ok: false, error: 'Wrong secret — copy the script again from the dashboard' });
    if (b.action === 'ping') {
      return reply({ ok: true, quota: MailApp.getRemainingDailyQuota(), email: Session.getEffectiveUser().getEmail() });
    }
    if (b.action === 'send') {
      MailApp.sendEmail({ to: b.to, subject: b.subject, body: b.text, htmlBody: b.html, name: b.fromName });
      return reply({ ok: true, quota: MailApp.getRemainingDailyQuota() });
    }
    return reply({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

// Run this once from the editor (▶ Run) to grant permission to send email.
function authorize() {
  Logger.log('Emails left today: ' + MailApp.getRemainingDailyQuota());
}
`;
}

/** 40 random characters for the shared secret. */
export function randomSecret() {
  const bytes = new Uint8Array(30);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
