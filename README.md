# AmoonaHoney

Honey and amlou shop from Imintanout, with an admin panel.
Backend: Node.js and Express. Frontend: HTML, CSS and JavaScript.

The same code runs in two places and picks its storage by itself:

| | On your computer | On Vercel |
|---|---|---|
| Database | SQLite file `data/shop.sqlite` | PostgreSQL (Neon), through `DATABASE_URL` |
| Photos | `data/uploads/` folder | Vercel Blob |

## Run it on your computer

You need Node.js 22.13 or newer (check with `node -v`).

```
npm install
npm start
```

Open http://localhost:3000 for the shop and http://localhost:3000/admin for the admin page.
`npm run dev` restarts the server each time you save a file.
The first visit to `/admin` asks you to create the admin username and password.

## Put it online on Vercel

1. Push this folder to GitHub.
2. On vercel.com, sign in with GitHub, choose **Add New → Project**, import the repository and press **Deploy**. No settings to change.
3. In the project, open **Storage** → **Create Database** → choose **Neon** (Postgres) → connect it to this project. This adds `DATABASE_URL`.
4. Still in **Storage** → **Create** → **Blob** → choose **Public** access → connect it to this project.
5. Open **Deployments**, press the **⋯** on the latest one and choose **Redeploy**, so the app picks up the two new connections.
6. Open `your-address/admin` straight away and create the admin account.

The tables and the six starter products are created automatically on the first visit.

Notes for Vercel:
- Vercel's free Hobby plan is for personal, non-commercial projects. A shop that sells needs the Pro plan under Vercel's rules.
- A request cannot be larger than 4.5 MB there. The admin page shrinks photos before sending them, so this is not a problem in normal use.
- The "5 wrong passwords" block is counted per running copy of the app, so on Vercel it slows password guessing but is not exact.

## How the project is organised

```
start.js                  starts the app on your computer
vercel.json               security headers for Vercel
src/
  app.js                  builds the Express app; Vercel loads this file
  config.js               every setting, read from environment variables
  db/
    index.js              picks the database, creates tables, first-time data
    postgres.js           PostgreSQL driver (Vercel)
    sqlite.js             SQLite driver (your computer)
    schema.js             the tables, valid for both databases
    seed.js               six starter products, loaded the first time only
  repositories/           the only files that contain SQL
    products.js  settings.js  admins.js
  services/               the rules of the shop
    products.js           what a valid product is
    auth.js               passwords, login sessions, guess protection
    images.js             photo storage: Vercel Blob or local folder
  middleware/
    security.js           security headers, same-site check, admin-only guard
    errors.js             one place that formats every error
  routes/
    public.js             what the shop reads:  GET /api/products, /api/settings
    admin.js              login and management: /api/admin/...
public/                   the shop page and the admin page
data/                     created locally on first start (not in Git)
```

A request travels one way: route → service → repository → database.
To add a feature (orders, for example): add a table in `schema.js`, then a repository, a service and a route file.
SQL is written once, PostgreSQL-style (`$1`, `$2`), and must stay valid for both databases.

## Settings (environment variables)

| Name | Meaning |
|---|---|
| `PORT` | Port on your computer (default 3000) |
| `DATABASE_URL` | PostgreSQL connection string. When set, PostgreSQL is used instead of SQLite. Vercel sets it when you connect Neon. |
| `BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID` | Set by Vercel when you connect a Blob store. When present, photos go to Vercel Blob. |
| `DATA_DIR` | Folder for the local SQLite file and photos (default `./data`) |

## Security in place

- Passwords stored hashed (scrypt with a random salt)
- Login sessions stored in the database (only a hash of the token), in an HttpOnly, SameSite=Strict cookie, 12 hours
- Five wrong passwords block that address for 15 minutes
- Changing the password logs out every other session
- Admin routes refuse requests without a session, from other sites, or not sent as JSON
- Photos: JPG, PNG or WebP only, checked by content, 3 MB maximum
- Product text is escaped before display; a Content-Security-Policy header blocks injected scripts

## Forgot the admin password?

Delete the row in the `admins` table, then open `/admin` to create a new account. Products and settings are kept.
- On Vercel: open the Neon database from the **Storage** tab, and in its SQL editor run `DELETE FROM admins;`
- On your computer: open `data/shop.sqlite` with "DB Browser for SQLite" and delete the row.

## Where to go next

- Orders: an `orders` table, saved when the customer sends the basket, listed in the admin
- French and Arabic versions of the shop
