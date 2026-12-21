# AhmedCare OS · Hospital management system

A hospital management system built on a MySQL 8 database (`Hospital`, 14 tables, 19 foreign keys).
The front end is plain HTML, CSS and JavaScript with no framework or build step. A small Node.js server connects it to MySQL.

**Presentation:** https://claude.ai/artifact/BwRsBEvucknG1ZHVzP9mmg

## Run it on your MySQL data

1. Load the database (skip if your `Hospital` database already has its tables and data):

   ```powershell
   mysql -u root -p < database/Hospital_Complete_EN.sql
   ```

2. Copy `server/.env.example` to `server/.env` and put your MySQL login in it. `.env` is never committed.
3. Start the server:

   ```powershell
   cd server
   npm install
   npm start
   ```

4. Open http://localhost:5180.

Served this way, the app reads and writes only your MySQL data. If MySQL can't be reached it shows "MySQL not connected" instead of sample data.
Opened without the server (for example `index.html` on its own), it runs on generated demo data stored in the browser.

## The website (GitHub Pages)

The `gh-pages` branch is the published website. It can't reach your MySQL, so it loads `data/hospital.json`, a snapshot exported from MySQL; changes made there stay in the visitor's browser. To refresh the snapshot, with the server running:

```powershell
cd server
npm run snapshot
```

Then copy `data/hospital.json` to the `gh-pages` branch.

## What's inside

| Page | What it does |
|---|---|
| **Dashboard** | A 3D campus rendered in Blender with live bed and ER markers, KPIs, revenue, appointment status, today's schedule, a ward board of every bed, department load and an activity feed |
| **Calendar** | Week view; filter by department or doctor, click a slot to book |
| **Facility map** | A 3D model of each building (drag to turn it, lift floors) or a flat floor plan; click a free bed to admit a patient |
| **Patient profile** | Timeline, appointments, records, prescriptions, admissions, invoices and balance due |
| **14 table pages** | Search, sort, filters, CSV export, plus Structure, Relations and SQL tabs for each table |
| **SQL console** | Run SQL with results, charts and an execution plan. Connected to MySQL, INSERT, UPDATE and DELETE run in MySQL inside a transaction |
| **Database overview** | 71 integrity checks run as SQL, normal-form review, column profiles |
| **ER diagram** | Interactive diagram of all 14 tables |

## How the app talks to MySQL

```
GET    /api/{table}        all rows
POST   /api/{table}        insert, returns the saved row
PUT    /api/{table}/{id}   update
DELETE /api/{table}/{id}   delete
POST   /api/_sql           run console statements in one transaction
```

The server reads the columns from `information_schema`, so table and column names are exactly those in the database. ENUM values are shown in title case (`no show` as No-show, `discharge` as Discharged), and an unpaid invoice older than 30 days is shown as Overdue while staying `unpaid` in MySQL. The server listens on 127.0.0.1 only.

## Files

```
index.html, api-config.js   entry point
css/                        styles, identity, sidebar, motion
js/schema.js                the 14 tables: fields, types, foreign keys
js/store.js                 data layer (MySQL through the server, or demo data)
js/sql.js                   in-browser SQL engine for the console
js/page-*.js, js/app.js     pages, layout and router
img/                        Blender renders (campus, ambulance)
server/                     Node.js server, MySQL loader script
database/                   Hospital_Complete_EN.sql
docs/                       ER diagrams, data flow diagram, MySQL Workbench model
blender/                    the Blender scene and render scripts
```
