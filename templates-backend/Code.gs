/**
 * Free marketing templates: lead capture + email delivery
 * --------------------------------------------------------
 * Runs as a Google Apps Script web app inside your "Template leads" Google Sheet.
 * For every sign-up on the portfolio it:
 *   1. checks the details (and blocks bots and repeat sign-ups),
 *   2. emails the template from your Gmail, with the Excel file attached,
 *   3. adds a row to the "Leads" tab,
 *   4. (optional) emails you a short "new lead" note.
 * Only someone who owns the email address receives the file, so the email is checked by delivery.
 *
 * Setup steps: see templates-backend/README.md
 */

const CONFIG = {
  // ID of the Google Drive folder that holds the 4 Excel files (the part after /folders/ in its URL).
  FOLDER_ID: 'PASTE_YOUR_DRIVE_FOLDER_ID_HERE',
  SHEET_NAME: 'Leads',
  SENDER_NAME: 'Jaswanth Duthulour',
  NOTIFY_ME: true,               // email yourself a note for each new lead
  PORTFOLIO_URL: 'https://duthulourjaswanth.github.io/duthulourjaswanth-Portfolio-/',
  WHATSAPP: '+971 58 308 6108',
  LINKEDIN: 'https://www.linkedin.com/in/jaswanth-duthulour',
};

// id (sent by the website) -> display name and the exact file name in the Drive folder
const TEMPLATES = {
  avatar:     { name: 'Customer Avatar Workbook (F.R.E.D. and PQR2)', file: 'Customer Avatar Workbook - FRED and PQR2 - Jaswanth Duthulour.xlsx' },
  competitor: { name: 'Digital Competitor Research Workbook',         file: 'Digital Competitor Research Workbook - Jaswanth Duthulour.xlsx' },
  funnel:     { name: 'Marketing Funnel Tracker for Ads',             file: 'Marketing Funnel Tracker for Ads - Jaswanth Duthulour.xlsx' },
  social:     { name: 'Social Media Management and Performance Tracker', file: 'Social Media Management and Performance Tracker - Jaswanth Duthulour.xlsx' },
};

const HEADERS = ['Date', 'Name', 'Email', 'Phone', 'Template', 'Consent', 'Status', 'Source page'];

/** Run this once from the editor: it creates the Leads tab and asks for permissions. */
function setup() {
  const sh = leadsSheet_();
  const missing = Object.values(TEMPLATES).filter(t => !findTemplate_(t)).map(t => t.file);
  Logger.log(missing.length ? 'Missing files in the folder: ' + missing.join(', ') : 'All 4 template files found. Leads tab: ' + sh.getName());
  Logger.log('Emails left today: ' + MailApp.getRemainingDailyQuota());
}

/** Troubleshooting: run from the editor. Sends one template to you and adds a test row, showing any error in red. */
function testSend() {
  const t = TEMPLATES.avatar;
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'Test: ' + t.name, name: CONFIG.SENDER_NAME,
    htmlBody: emailHtml_('Test', t.name), attachments: [templateBlob_(t)] });
  leadsSheet_().appendRow([new Date(), 'Test run', '', '', t.name, '', 'Test', 'editor']);
  Logger.log('Test email sent and row added.');
}

/** Health check: open the web-app URL in a browser and you should see {"ok":true,"service":"templates"} */
function doGet() { return json_({ ok: true, service: 'templates' }); }

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.website) return json_({ ok: true });                       // bot trap filled in: pretend it worked

    const name = clean_(d.name, 80), email = clean_(d.email, 120).toLowerCase(), phone = clean_(d.phone, 24);
    const t = TEMPLATES[d.template];
    if (!t) return json_({ ok: false, error: 'Please choose a template.' });
    if (name.length < 2) return json_({ ok: false, error: 'Please enter your name.' });
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return json_({ ok: false, error: 'Please enter a valid email address.' });
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) return json_({ ok: false, error: 'Please enter your phone number with country code.' });
    if (d.consent !== true) return json_({ ok: false, error: 'Please tick the consent box.' });

    // Limits: the same template once per 10 minutes, at most 6 sign-ups per email per hour.
    const cache = CacheService.getScriptCache();
    const k1 = 'sent:' + email + ':' + d.template, k2 = 'count:' + email;
    if (cache.get(k1)) return json_({ ok: true });
    const count = Number(cache.get(k2) || 0);
    if (count >= 6) return json_({ ok: false, error: 'Too many requests. Please try again in an hour.' });
    if (MailApp.getRemainingDailyQuota() < (CONFIG.NOTIFY_ME ? 2 : 1))
      return json_({ ok: false, error: 'Downloads are paused for today. Please try again tomorrow, or message me on WhatsApp.' });

    const blob = templateBlob_(t);

    const first = name.split(/\s+/)[0];
    MailApp.sendEmail({
      to: email,
      subject: 'Your free template: ' + t.name,
      name: CONFIG.SENDER_NAME,
      htmlBody: emailHtml_(first, t.name),
      body: 'Hi ' + first + ',\n\nThanks for downloading the ' + t.name + '. It is attached to this email.\n\n' +
            'Start with the "How to Use" tab, then look at the worked example before filling in your own.\n\n' +
            'If you want a hand applying it to your business, just reply to this email.\n\nJaswanth Duthulour\n' +
            'Certified AI and Digital Marketing Specialist, Dubai\n' + CONFIG.PORTFOLIO_URL,
      attachments: [blob],
    });

    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      leadsSheet_().appendRow([new Date(), safe_(name), safe_(email), "'" + phone, t.name, 'Yes', 'Template sent', safe_(clean_(d.page, 200))]);
    } finally { lock.releaseLock(); }

    cache.put(k1, '1', 600); cache.put(k2, String(count + 1), 3600);

    if (CONFIG.NOTIFY_ME) {
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'New template lead: ' + name,
        'Name: ' + name + '\nEmail: ' + email + '\nPhone: ' + phone + '\nTemplate: ' + t.name + '\n\nAll leads: ' +
        SpreadsheetApp.getActiveSpreadsheet().getUrl(), { name: 'Portfolio templates' });
    }
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Something went wrong. Please try again, or message me on WhatsApp at ' + CONFIG.WHATSAPP + '.' });
  }
}

function emailHtml_(first, templateName) {
  const o = '#f26419', ink = '#1e2a3a', mute = '#5b6675';
  return '<div style="background:#fff8f2;padding:32px 16px;font-family:Arial,Helvetica,sans-serif">' +
    '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #ece6e0">' +
    '<div style="background:' + o + ';padding:24px 28px;color:#fff"><div style="font-size:13px;font-weight:bold;letter-spacing:1px">FREE TEMPLATE</div>' +
    '<div style="font-size:22px;font-weight:bold;margin-top:6px">' + esc_(templateName) + '</div></div>' +
    '<div style="padding:28px;color:' + ink + ';font-size:15px;line-height:1.6">' +
    '<p style="margin:0 0 14px">Hi ' + esc_(first) + ',</p>' +
    '<p style="margin:0 0 14px">Thanks for downloading the <b>' + esc_(templateName) + '</b>. It\'s attached to this email and works in Microsoft Excel and Google Sheets.</p>' +
    '<p style="margin:0 0 6px"><b>How to get the most from it</b></p>' +
    '<ol style="margin:0 0 16px;padding-left:20px;color:' + mute + '"><li>Open the <b>How to Use</b> tab first.</li><li>Look at the worked example to see what good answers look like.</li><li>Fill in your own version, ideally with your team.</li></ol>' +
    '<p style="margin:0 0 20px">If you\'d like a hand applying it to your business, ads or social media, just reply to this email. I read every reply.</p>' +
    '<a href="' + CONFIG.PORTFOLIO_URL + '#templates" style="display:inline-block;background:' + o + ';color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">See all free templates</a>' +
    '<p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #ece6e0;color:' + mute + ';font-size:14px"><b style="color:' + ink + '">Jaswanth Duthulour</b><br>Certified AI and Digital Marketing Specialist, Dubai<br>' +
    'WhatsApp ' + CONFIG.WHATSAPP + ' · <a href="' + CONFIG.LINKEDIN + '" style="color:#c2410c">LinkedIn</a> · <a href="' + CONFIG.PORTFOLIO_URL + '" style="color:#c2410c">Portfolio</a></p>' +
    '</div></div><p style="text-align:center;color:#9aa3ad;font-size:12px;margin:16px 0 0">You received this because you asked for this template on my portfolio. Reply "remove" and I\'ll delete your details.</p></div>';
}

/** Finds a template in the Drive folder: the .xlsx itself, or a Google Sheet that Drive converted it into on upload. */
function findTemplate_(t) {
  const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID);
  for (const n of [t.file, t.file.replace(/\.xlsx$/i, '')]) {
    const it = folder.getFilesByName(n);
    if (it.hasNext()) return it.next();
  }
  return null;
}

/** The template as an Excel attachment. Converted Google Sheets are exported back to .xlsx. */
function templateBlob_(t) {
  const f = findTemplate_(t);
  if (!f) throw new Error('File not found in Drive folder: ' + t.file);
  if (f.getMimeType() !== MimeType.GOOGLE_SHEETS) return f.getBlob().setName(t.file);
  const r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + f.getId() + '/export?format=xlsx',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  return r.getBlob().setName(t.file);
}

function leadsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) sh = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#fff3e8');
    sh.setFrozenRows(1);
  }
  return sh;
}
function clean_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); }
function safe_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }   // stop spreadsheet formula injection
function esc_(v) { return String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
