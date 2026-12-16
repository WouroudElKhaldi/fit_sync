// A private PostgreSQL for this project, in .local/db. It stops when you press Ctrl+C.
//   npm run db          start it (the first time it also creates the tables)
//   npm run db:demo     in another terminal: fill it with demo data
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, '.local', 'db');
const PORT = '5599';
const exe = process.platform === 'win32' ? '.exe' : '';

/** The PostgreSQL programs: next to the Windows installer's newest version, or on the PATH. */
function postgresFolder() {
  const base = 'C:/Program Files/PostgreSQL';
  if (process.platform !== 'win32' || !fs.existsSync(base)) return '';
  const versions = fs.readdirSync(base).filter((v) => fs.existsSync(`${base}/${v}/bin/initdb.exe`));
  const newest = versions.sort((a, b) => parseInt(b) - parseInt(a))[0];
  return newest ? `${base}/${newest}/bin/` : '';
}
const bin = (name) => `${postgresFolder()}${name}${exe}`;
const run = (name, ...args) => execFileSync(bin(name), args, { stdio: ['ignore', 'ignore', 'inherit'] });

const firstTime = !fs.existsSync(path.join(DATA, 'PG_VERSION'));
if (firstTime) {
  console.log('Creating the database (only the first time)…');
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  // No password: it only listens on this computer.
  run('initdb', '-D', DATA, '-U', 'fitsync', '-A', 'trust', '-E', 'UTF8', '--no-locale');
}

// The helper processes of version 18 can stay behind on Windows after Ctrl+C and keep the port. It works without them.
const alone = parseInt(fs.readFileSync(path.join(DATA, 'PG_VERSION'), 'utf8')) >= 18 ? ['-c', 'io_method=sync'] : [];
const server = spawn(bin('postgres'), ['-D', DATA, '-p', PORT, '-c', 'listen_addresses=127.0.0.1', ...alone], { stdio: ['ignore', 'ignore', 'ignore'] });
server.on('error', () => {
  console.error('PostgreSQL was not found. Install it from https://www.postgresql.org/download/');
  process.exit(1);
});
let ready = false;
server.on('exit', (code) => {
  if (!ready) console.error('The database did not start. Is it already running in another terminal? Something uses port ' + PORT + '.');
  process.exit(code ?? 0);
});

const isReady = () => {
  try {
    execFileSync(bin('pg_isready'), ['-h', '127.0.0.1', '-p', PORT], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
for (let i = 0; i < 60 && !isReady(); i++) await new Promise((r) => setTimeout(r, 500));
ready = true;

if (firstTime) run('createdb', '-h', '127.0.0.1', '-p', PORT, '-U', 'fitsync', 'fitsync');
execFileSync('npx prisma migrate deploy', {
  cwd: path.join(ROOT, 'packages', 'database'),
  env: { ...process.env, DATABASE_URL: `postgresql://fitsync@127.0.0.1:${PORT}/fitsync?schema=public`, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
  shell: true,
  stdio: ['ignore', 'ignore', 'inherit'],
});
console.log(`\nDatabase ready on port ${PORT}. Keep this window open. Ctrl+C stops it.`);
