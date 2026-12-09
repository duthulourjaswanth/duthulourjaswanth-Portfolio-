# Free templates: setup (about 10 minutes, one time)

The **Free marketing templates** section on the portfolio collects Name, Email and Phone.
This Google Apps Script then:

- emails the Excel template from your Gmail, with the file attached (so only real email owners get it),
- saves every lead in a Google Sheet you own,
- sends you a short "New template lead" email (switch off with `NOTIFY_ME: false`).

Until the setup is finished, the website form falls back to opening an email request to you.

## 1. Put the templates in Google Drive

1. In Google Drive, create a folder called **Portfolio templates**.
2. Drag in the 4 Excel files exactly as they are named:
   - `Customer Avatar Workbook - FRED and PQR2 - Jaswanth Duthulour.xlsx`
   - `Digital Competitor Research Workbook - Jaswanth Duthulour.xlsx`
   - `Marketing Funnel Tracker for Ads - Jaswanth Duthulour.xlsx`
   - `Social Media Management and Performance Tracker - Jaswanth Duthulour.xlsx`
3. Open the folder and copy its ID from the address bar: the part after `/folders/`.
   Keep the folder private. Nobody needs access to it.

## 2. Create the leads sheet and the script

1. Create a new Google Sheet called **Template leads**.
2. In the sheet: **Extensions → Apps Script**.
3. Delete what's in `Code.gs`, paste in everything from [`Code.gs`](Code.gs), and put your folder ID in `FOLDER_ID`.
4. Click **Save**, choose the `setup` function at the top, and click **Run**.
   Google asks for permission: choose your account → **Advanced** → **Go to (project)** → **Allow**.
   (It shows "unverified" because it's your own script. That's normal.)
   The log should say "All 4 template files found."

## 3. Publish it as a web app

1. **Deploy → New deployment** → gear icon → **Web app**.
2. Execute as: **Me**. Who has access: **Anyone**.
3. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
4. Send that URL to Claude (or paste it into `const TPL_API=''` in `index.html`) and push.

## Updating later

- **New version of a template:** replace the file in the Drive folder with one of the same name. Nothing else to change.
- **Changing Code.gs:** after editing, use **Deploy → Manage deployments → Edit → Version: New version → Deploy** so the same URL keeps working.
- **Limits:** a normal Gmail account can send about 100 emails a day. With `NOTIFY_ME: true` that is about 50 sign-ups a day.
- **Removing someone:** delete their row in the Leads tab.
