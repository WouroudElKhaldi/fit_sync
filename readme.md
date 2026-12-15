# FitSync

Training plans for coaches and the people they train. Coaches plan workouts, follow progress and answer sessions on the web. Athletes train, log every set and talk to their coach in the mobile app.

| Part | Built with |
|---|---|
| `apps/backend` API and live chat | NestJS 11, Prisma, PostgreSQL, Socket.IO |
| `apps/web` dashboard for coaches and admins | React 19, Vite, Tailwind CSS 4 |
| `apps/mobile` app for athletes and coaches | React Native 0.88, Expo SDK 58, NativeWind |
| `packages/shared-types` | Zod rules: every request is checked with them |
| `packages/database` | Prisma schema, migrations, demo data |

## What it does
- **Plans and results side by side.** A set keeps what was planned and what was really lifted, so a coach sees where it went differently.
- **Session review.** A finished workout waits for the coach's rating and feedback.
- **Planner.** A week at a glance. Drag a workout to another day.
- **Progress.** Body measurements, personal records, weight lifted each week.
- **Chat.** One to one or in groups, with a workout attached.
- **Three roles.** Athlete, coach, admin. An athlete asks a coach, and the coach accepts.

## Who can see what
Every request needs a signed token, and the server decides who you are from it, never from an id in the address. `apps/backend/src/auth/access.service.ts` holds all the rules: athletes see their own data, coaches see their own clients, admins see everyone.

Passwords are stored with scrypt and their own salt. Email codes are stored hashed, work for 15 minutes and stop after 5 wrong tries. Changing a password or signing out ends the old sessions. The tests in `apps/backend/test` try to break these rules on a real database.

## Run it
You need Node 24 and PostgreSQL.

```bash
npm install
cp apps/backend/.env.example apps/backend/.env      # fill in DATABASE_URL and JWT_SECRET
cp apps/backend/.env .env                           # the database scripts read this one
npm run build -w @fitsync/database -w @fitsync/shared-types
npm run migrate:deploy -w @fitsync/database
npm run dev                                         # API on :3000, dashboard on :5173
```

Without an email account in `.env`, the verification codes are printed in the terminal.

**Demo data** (a coach, four athletes, six weeks of training). Choose your own password:

```bash
DEMO_PASSWORD=choose-one npm run seed:demo -w @fitsync/database
```

**Mobile app**

```bash
cd apps/mobile
npx expo start
```

Scan the code with Expo Go (SDK 58), with the phone and the computer on the same network.

**Your database is from before the migrations?** Mark the first one as done, then run the rest:

```bash
npx prisma migrate resolve --applied 20260620000000_init --schema packages/database/prisma/schema.prisma
npm run migrate:deploy -w @fitsync/database
```

## Tests
```bash
createdb fitsync_test
DATABASE_URL=postgresql://user:password@localhost:5432/fitsync_test npx prisma migrate deploy --schema packages/database/prisma/schema.prisma
DATABASE_URL=postgresql://user:password@localhost:5432/fitsync_test JWT_SECRET=any-32-characters-or-more-for-tests npm run test:e2e -w backend
```

## How it was made
I designed the data model, the roles and the product, and worked with AI coding tools to build it: first the screens with sample data, then the API behind them, then a full pass on security, structure and design.
