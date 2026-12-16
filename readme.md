# FitSync

Training plans for coaches and the people they train. Coaches plan workouts, follow progress and answer sessions on the web. Athletes train, log every set and talk to their coach in the mobile app.

| Part | Built with |
|---|---|
| `apps/backend` API and live chat | NestJS 11, Prisma, PostgreSQL, Socket.IO |
| `apps/web` dashboard for coaches and admins | React 19, Vite, Tailwind CSS 4 |
| `apps/mobile` app for athletes and coaches | React Native 0.88, Expo SDK 58 |
| `packages/shared-types` | Zod rules: every request is checked with them. Also the search, the figure and the body map both apps use |
| `packages/media` | The photos both apps use ([who made them](packages/media/CREDITS.md)) |
| `packages/database` | Prisma schema, migrations, demo data, and the exercise library ([sources and licenses](packages/database/library/CREDITS.md)) |

## Screenshots

All names, orders and numbers here are sample data.

**The app for athletes**

<p align="center">
  <img src="docs/screenshots/app-today-phone.webp" width="23%" alt="Today on a phone" />
  <img src="docs/screenshots/app-plan-phone.webp" width="23%" alt="Plan on a phone" />
  <img src="docs/screenshots/app-progress-phone.webp" width="23%" alt="Progress on a phone" />
  <img src="docs/screenshots/app-library-phone.webp" width="23%" alt="Library on a phone" />
</p>

**The website for coaches**

<p align="center">
  <img src="docs/screenshots/coach-planner-laptop.webp" width="88%" alt="The coach's week on a laptop" />
</p>

<p align="center">
  <img src="docs/screenshots/coach-home-laptop.webp" width="88%" alt="The coach's overview on a laptop" />
</p>

<p align="center">
  <img src="docs/screenshots/library-laptop.webp" width="88%" alt="The exercise library on a laptop" />
</p>

## What it does
- **A library of 1059 exercises.** Search by name, muscle, equipment, kind or level. Each one has its steps, its muscles on a body map, and most have an animated figure, a photo or a video.
- **Any equipment.** The same exercise with a barbell, dumbbells or a cable is one tap away, and the weight buttons follow what is on the rack.
- **A stopwatch for every set.** The phone times the set, the rest and the whole workout, also when you close the app in between.
- **Training without internet.** Plan and train offline. The phone sends it later, and sending twice never counts twice.
- **Analysis.** Sets per muscle each week, strength over time, set and rest times, push against pull, and what stands out.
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
You need Node 24 and PostgreSQL installed. Once, after downloading:

```bash
npm install
cp apps/backend/.env.example .env      # fill in JWT_SECRET, and add DEMO_PASSWORD="choose-one"
npm run build
```

For the database below, use `DATABASE_URL="postgresql://fitsync@127.0.0.1:5599/fitsync?schema=public"`. Then, each in its own terminal:

| Command | Starts |
|---|---|
| `npm run db` | a local database in `.local/db` (first, and leave it open) |
| `npm run dev` | the API on :3000 and the dashboard on http://localhost:5173 |
| `npm run phone` | the mobile app: scan the code with Expo Go (SDK 58), phone and computer on the same network |

The API loads the exercise library the first time it starts. After that, `npm run db:demo` adds a coach, four athletes and twenty weeks of training, posts and challenges. Without an email account in `.env`, the verification codes are printed in the terminal.

**Offline on a real phone:** Expo Go itself needs the computer to open the app. Once it is open you can lose the internet and go on training. To also open it anywhere, install it as a real app: `npx eas-cli build -p android --profile preview` in `apps/mobile`, with `EXPO_PUBLIC_API_URL` set to where your API runs (it needs https).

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
