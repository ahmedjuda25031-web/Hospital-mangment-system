# AhmedCare OS

A hospital management web app: dashboard, patients, staff, appointments, admissions, prescriptions, medicines, invoices, buildings, an interactive database schema and a SQL console.

The data comes from the MySQL `hospital` database, exported to `js/data.js`. Changes you make in the app are saved in your browser (localStorage); they are not written back to MySQL.

## Update the data from MySQL
After changing the database, re-export it (needs Python and the MySQL client):

```powershell
$env:MYSQL_PWD = '<your MySQL password>'; python tools/export_mysql.py; Remove-Item Env:MYSQL_PWD
```

Then open **Settings → Reload hospital data** in the app (or clear the site's localStorage) to see the new export.

## Run it
Open `index.html`, or turn on GitHub Pages for this repository (Settings → Pages → Deploy from branch → `main` / root).
