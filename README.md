# AmoonaHoney

Honey and amlou shop from Imintanout, with a backend and an admin panel.

## What is inside

| Part | Where | What it does |
|---|---|---|
| Backend | `server.js` | Web server, product API, admin login, photo uploads. Plain Node.js, nothing to install. |
| Database | `data/db.json` | Created on first start. Holds products, shop settings and the admin account. |
| Shop (frontend) | `public/index.html`, `public/css/style.css`, `public/js/app.js` | The site customers see. |
| Admin (frontend) | `public/admin.html`, `public/css/admin.css`, `public/js/admin.js` | Login and product management. |
| Photos | `public/uploads/` | Photos uploaded from the admin page. |
| Starter products | `seed.js` | Six example products loaded the first time only. |

## Start it

1. Install Node.js 16 or newer from https://nodejs.org (one time).
2. Open a terminal in this folder and run:

   ```
   node server.js
   ```

3. Open http://localhost:3000 for the shop and http://localhost:3000/admin for the admin page.

There is no `npm install` step. To use another port: `PORT=8080 node server.js`.

## First visit to the admin page

The first time you open `/admin`, it asks you to create the admin username and password. Do this right after starting the server, before sharing the address with anyone. After that, `/admin` shows the login form.

## What the admin can do, without code

- **Products**: add, edit, hide or show, and delete. Each product has a name, local name, category (honey, amlou, other), description, taste strength, one to six sizes with prices, and a photo.
- **Shop settings**: the WhatsApp number that receives orders, a short note shown above the products, and the background photo of the home page.
- **Account**: change the password.

Products without a photo show a drawn jar. The home page shows a drawn mountain landscape until you upload a background photo.

## Security already in place

- Passwords are stored hashed (scrypt with a random salt), never in clear text.
- Login uses an HttpOnly, SameSite=Strict session cookie that expires after 12 hours.
- Five wrong passwords block that address for 15 minutes.
- Only JPG, PNG and WebP photos are accepted, checked by content, with a 6 MB limit.
- All admin routes refuse requests without a valid session, and refuse requests coming from other sites.
- Product text is escaped before it is shown, so it cannot inject code into the shop.

## Put it online on Railway (step by step)

1. Put this folder on GitHub: create a free account at github.com, press **New repository**, name it `amoonahoney`, set it to **Private**, then use **uploading an existing file** and drag in everything inside this folder (`server.js`, `seed.js`, `package.json`, `README.md`, and the `public` folder).
2. Create an account at railway.com with **Login with GitHub**.
3. **New Project** → **GitHub repo** → choose `amoonahoney` → **Deploy Now**.
4. Right-click the project canvas (or press **New**) → **Volume** → attach it to the service with mount path `/data`.
5. Open the service → **Variables** → add `DATA_DIR` with value `/data`. Railway redeploys.
6. Open the service → **Settings** → **Networking** → **Generate Domain**. That address is your shop.
7. Open `your-address/admin` straight away and create the admin account.

Without steps 4 and 5, products and photos are erased every time the host restarts.

## Put it online elsewhere

Any host that runs Node.js works (a VPS, Render, Railway, and similar).

- Run `node server.js` and keep it running (for example with `pm2`).
- Serve it over HTTPS (a reverse proxy such as Nginx or Caddy, or the host's built-in HTTPS). Do not use the admin login over plain HTTP on the internet.
- Keep `data/` and `public/uploads/` on a disk that survives restarts, and back them up. They are your database and your photos.
- Logins are kept in memory, so restarting the server logs the admin out.

## Forgot the password?

Stop the server, open `data/db.json`, change the `"admin": { ... }` block to `"admin": null`, save, and start again. `/admin` will ask you to create a new account. Products and settings are kept.