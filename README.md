# Game Sale Strapi 5

## Run

```bash
cd backend
npm install
copy .env.example .env
npm run develop
```

Admin panel: http://localhost:1337/admin

## Catalog data

Keep `SEED_DATABASE=false` during normal startup. The storefront reads games, DLC and editions from Strapi.

To convert an older local database to Strapi 5 draft/published documents and store all local media paths in the records:

```bash
npm run catalog:migrate
```

To create a fresh development catalog from the bundled definitions, run `npm run seed`, stop Strapi after completion, and return `SEED_DATABASE=false`.

Optional dev user:

```env
SEED_TEST_USER_EMAIL=demo@gamesale.local
SEED_TEST_USER_PASSWORD=Password123
```
