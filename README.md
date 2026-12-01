# AmoonaHoney

Honey and amlou shop from Imintanout, with an admin panel.
Backend: Node.js, Express and a SQLite database. Frontend: HTML, CSS and JavaScript.

## Start it

You need Node.js 22.13 or newer (check with `node -v`).

```
npm install
npm start
```

Then open http://localhost:3000 for the shop and http://localhost:3000/admin for the admin page.
While developing, `npm run dev` restarts the server each time you save a file.

The first visit to `/admin` asks you to create the admin username and password. Do it right away.

## How the project is organised

```
server.js                 starts the app
src/
  config.js               port, folders and limits (set by environment variables)
  app.js                  builds the Express app: security, routes, pages
  db/
    index.js              opens the SQLite database, first-time setup
    schema.sql            the tables
    seed.js               six starter products, loaded the first time only
  repositories/           the only files that run SQL
    products.js  settings.js  admins.js
  services/               the rules of the shop
    products.js           what a valid product is
    auth.js               passwords, login sessions, guess protection
    images.js             photo storage (swap this file to use cloud storage)
  middleware/
    security.js           security headers, same-site check, admin-only guard
    errors.js             one place that formats every error
  routes/
    public.js             what the shop reads:  GET /api/products, /api/settings
    admin.js              login and management: /api/admin/...
public/                   the shop page and the admin page
data/                     created on first start: amoona.sqlite and uploads/ (not in Git)
```

A request travels in one direction: route → service → repository → database.
To add a feature (orders, for example), add a table in `schema.sql`, a repository, a service, and a route file.

## The database

`data/amoona.sqlite` holds five tables: `products`, `product_sizes`, `settings`, `admins`, `sessions`.
To look inside, open the file with "DB Browser for SQLite" (free).

- Passwords are stored hashed (scrypt with a random salt).
- Login sessions are stored in the database, so restarting the server does not log you out.
- If an old `data/db.json` from the first version is present, it is imported once on first start.

Back up the whole `data/` folder: it is your database and your photos.

## Settings (environment variables)

| Name | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `DATA_DIR` | `./data` | Folder for the database and uploaded photos. On a host, point it at a persistent disk. |

## Security in place

- HttpOnly, SameSite=Strict session cookie, 12 hours, marked Secure over HTTPS
- Five wrong passwords block that address for 15 minutes
- Changing the password logs out every other session
- Admin routes refuse requests without a session, from other sites, or not sent as JSON
- Photos: JPG, PNG or WebP only, checked by content, 6 MB maximum
- Product text is escaped before display; a Content-Security-Policy header blocks injected scripts

## Put it online on Railway

1. Push this folder to GitHub.
2. On railway.com: **New Project** → **GitHub repo** → pick the repository → **Deploy Now**. Railway runs `npm install` and `npm start` by itself.
3. Add a **Volume**, attach it to the service, mount path `/data`.
4. Service → **Variables** → add `DATA_DIR` = `/data`.
5. Service → **Settings** → **Networking** → **Generate Domain**.
6. Open `your-address/admin` straight away and create the admin account.

Without steps 3 and 4, the database and photos are erased on every restart.

## Forgot the admin password?

Stop the server, open `data/amoona.sqlite` in DB Browser for SQLite, delete the row in the `admins` table, save, and start again. `/admin` will ask you to create a new account. Products and settings are kept.

## Where to go next

- Orders: an `orders` table, saved when the customer sends the basket, listed in the admin
- PostgreSQL instead of SQLite if you ever run more than one server: only `src/db` and `src/repositories` change
- Cloud photo storage: only `src/services/images.js` changes
