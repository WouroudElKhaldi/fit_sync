// Builds exercises.json from two open collections. Run it again to update:
//   node packages/database/library/build.mjs
// Text: free-exercise-db (The Unlicense). Its photos are NOT used: their owner is unclear.
// Videos: wger.de (CC0, CC BY, CC BY-SA), each kept with its author and license.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EQUIPMENT, MUSCLES } from './reference.mjs';
import { EQUIPMENT_PHOTOS, PHOTO_RULES } from './photos.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEXT = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const MEDIA = 'https://wger.de/api/v2/exerciseinfo/?format=json&limit=100';
const LICENSES = { 1: 'CC BY-SA 3.0', 2: 'CC BY-SA 4.0', 3: 'CC0', 4: 'CC BY 4.0' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function load(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'exercise-library-builder' } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}
async function loadMedia() {
  const all = [];
  for (let url = MEDIA; url; ) {
    const page = await load(url);
    all.push(...page.results);
    url = page.next;
    await sleep(1000);
  }
  return all;
}
// For working on the script without asking the servers every time: node build.mjs <text.json> <media.json>
const [, , textFile, mediaFile] = process.argv;
const source = textFile ? JSON.parse(fs.readFileSync(textFile, 'utf8')) : await load(TEXT);
const media = mediaFile ? JSON.parse(fs.readFileSync(mediaFile, 'utf8')) : await loadMedia();

const slugOf = (text) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ─── Equipment: more exact than the source ───────────────
const FROM_SOURCE = { barbell: 'barbell', dumbbell: 'dumbbell', cable: 'cable', kettlebells: 'kettlebell', bands: 'bands', 'medicine ball': 'medicine-ball', 'exercise ball': 'exercise-ball', 'foam roll': 'foam-roll', 'e-z curl bar': 'ez-bar', machine: 'machine', 'body only': 'body-only', other: 'body-only' };
const BY_NAME = [
  [/smith/i, 'smith-machine'], [/trap bar/i, 'trap-bar'], [/suspended|suspension|\btrx\b|ring dips|muscle up/i, 'suspension'],
  [/rope jump/i, 'jump-rope'], [/battling|rope climb|rope crunch$/i, 'rope'], [/^ab roller|barbell ab rollout/i, 'ab-wheel'],
  [/treadmill|bicycling|elliptical|rowing, stationary|stairmaster|step mill|recumbent bike|air bike machine/i, 'cardio-machine'],
  [/sled|prowler/i, 'sled'], [/atlas|stone|tire|log lift|keg|yoke|farmer|car (drivers|deadlift)|circus|crucifix|conan|axle|sandbag|rickshaw|power stairs/i, 'strongman'],
  [/pull-?up|chin-?up|chins?$|hanging|hang(s)? (leg|bar)|kipping|rocky/i, 'pull-up-bar'], [/\bdips?\b(?!.*bench)/i, 'dip-bars'], [/\bplate\b|svend/i, 'plate'],
  [/box |box$|step-up/i, 'box'], [/band\b|banded/i, 'bands'],
];
function equipmentOf(e) {
  const known = FROM_SOURCE[e.equipment] ?? 'body-only';
  if (['dumbbell', 'kettlebell', 'cable', 'ez-bar', 'medicine-ball', 'exercise-ball', 'foam-roll', 'bands'].includes(known)) return known;
  const found = BY_NAME.find(([pattern]) => pattern.test(e.name))?.[1];
  if (known === 'barbell') return ['smith-machine', 'trap-bar', 'strongman'].includes(found) ? found : 'barbell';
  if (known === 'machine') return ['smith-machine', 'cardio-machine', 'sled'].includes(found) ? found : 'machine';
  return found ?? known;
}
const NEEDS = [[/incline bench|bench.{0,20}incline/i, 'Incline bench'], [/decline bench/i, 'Decline bench'], [/preacher/i, 'Preacher bench'], [/flat bench|\bbench\b/i, 'Bench'], [/squat rack|power rack|\brack\b/i, 'Rack'], [/partner/i, 'A partner']];
const needsOf = (e) => {
  const text = `${e.name}. ${e.instructions.join(' ')}`;
  const found = NEEDS.filter(([pattern]) => pattern.test(text)).map(([, name]) => name);
  return found.filter((name) => name !== 'Bench' || !found.some((n) => n !== 'Bench' && n.endsWith('bench'))).slice(0, 2);
};

// ─── The same exercise with different equipment ──────────
const TOOL_WORDS = /\b(barbell|dumbbells?|db|kettlebells?|cables?|smith machine|machine|bands?|banded|resistance band|e-?z[- ]?(curl )?bar|bodyweight|body ?weight|with (a )?(bands?|cables?|chains?|dumbbells?|barbell|plate|weight)|low[- ]pulley|pulley|lever(age)?|suspended|weighted|plate|medicine ball|exercise ball|using|on an?|off an?|with|the|a)\b/g;
const SAME = [[/flyes|flies|flys?\b/g, 'fly'], [/bench press (medium|wide|close)?-? ?grip/g, 'bench press'], [/push-?ups?|pushups?/g, 'push up'], [/pull-?ups?|pullups?/g, 'pull up'], [/rows\b/g, 'row'], [/raises\b/g, 'raise'], [/curls\b/g, 'curl'], [/squats\b/g, 'squat'], [/lunges\b/g, 'lunge'], [/shrugs\b/g, 'shrug'], [/extensions\b/g, 'extension'], [/crunches\b/g, 'crunch'], [/side laterals?( raise)?|lateral raise/g, 'lateral raise'], [/stiff-? ?legged|stiff leg/g, 'stiff leg'], [/one-? ?arm(ed)?|single-? ?arm/g, 'one arm'], [/military press|shoulder press/g, 'shoulder press'], [/ - .*$/g, '']];
function familyOf(name) {
  let text = ` ${name.toLowerCase()} `;
  for (const [pattern, word] of SAME) text = text.replace(pattern, word);
  text = text.replace(/[^a-z0-9/ ]+/g, ' ').replace(TOOL_WORDS, ' ').replace(/\s+/g, ' ').trim();
  return slugOf(text) || slugOf(name);
}

// ─── Which movement the animated figure shows ────────────
// First match wins. No match: no figure, because a wrong one is worse than none.
const MOVES = [
  ['crunch', /crunch - hands/], ['jump', /stride jump/], ['step-up', /step-?up with/], ['plank', /quadriped|quadruped/],
  ['sled-push', /sled push|prowler (sprint|push)/], ['jump-rope', /rope jump|jump(ing)? rope/], ['superman', /superman/], ['rowing-machine', /rowing, stationary/], ['bicycle-crunch', /air bike|bicycle crunch/], ['side-leg-raise', /hip abduction|leg abduction|side leg raise|fire hydrant/], ['leg-swing', /cable hip|one-legged cable kickback|hip extension with bands/], ['glute-kickback', /glute kickback|donkey kick/],
  [null, /swimming|halo|windmill|neck|external rotation|internal rotation|muscle[- ]up|sumo squat stretch|judo|iron cross/],
  ['mountain-climber', /mountain climber/], ['plank', /\bplank\b|side bridge|bird dog/], ['push-up', /push-?ups?\b|pushups?\b|\bburpees?\b/], ['dip', /\bdips?\b/], ['pull-up', /pull[- ]?ups?\b|chin[- ]?ups?\b|\bchins?\b/],
  ['upright-row', /upright/], ['kickback', /kickbacks?|bent[- ]over.*triceps/], ['pushdown', /push-?downs?|triceps.*(pulley|cable|rope)(?!.*(overhead|lying))|(cable|machine).*triceps(?!.*(overhead|lying))/],
  ['pulldown', /pull-?downs?\b/], ['hip-thrust', /hip thrusts?|glute bridge|\bbridges?\b|butt lift|hip lift/], ['calf-raise', /calf|heel raises?/], ['leg-press', /leg press/], ['leg-extension', /leg extensions?/], ['leg-curl', /leg curls?|hamstring curl/],
  ['rear-fly', /(reverse|rear|bent[- ]over|back).*(fl(y|yes|ye)\b|lateral|raises?|delt raise)|face pull|pull apart/], ['fly', /fl(y|ye|yes|ies)s?\b|cross-?overs?\b(?!.*bands)|pec deck|butterfly/],
  ['hanging-leg-raise', /hanging.*(leg|knee|pike|raise)|raise on parallel bars|vertical leg/], ['leg-raise', /leg raises?|knee raises?|leg pull|hip raises?|leg lift|knee tuck(?!.*jump)|\bpikes?\b|flutter kick|reverse crunch|bottoms up$/],
  ['row', /\brows?\b|\browing?\b(?!,)|t-bar/], ['step-up', /step-?\s?ups?\b/], ['box-jump', /box jump|\bbox\b.*jump|jump.*\bbox\b/], ['jump', /\bjump(s|ing)?\b|\bhops?\b|\bleaps?\b|\bbounds?\b/], ['lunge', /lunges?|split squats?|bulgarian/],
  ['good-morning', /good mornings?|pull through/], ['swing', /swings?\b/], ['clean-press', /clean and (press|jerk)|thrusters?/], ['squat', /\bsquats?\b/], ['deadlift', /deadlifts?|rack pulls?|stiff-? ?leg|tire flip|atlas stones?$/], ['clean', /\bcleans?\b|snatch|high pulls?\b/],
  ['lateral-raise', /lateral raises?|side laterals?|scaption|deltoid raise|^dumbbell raise/], ['front-raise', /front (\w+[- ])*raises?|shoulder raise|single dumbbell raise/], ['shrug', /shrugs?/],
  ['skullcrusher', /skull|lying .*(triceps|extension)|(decline|incline).*triceps|french press|tate press|jm press/], ['overhead-extension', /triceps? (extension|press)|overhead.*(triceps|extension)/], ['preacher-curl', /preacher|concentration/], ['wrist-curl', /wrist/], ['curl', /\bcurls?\b/],
  ['pullover', /pull-?overs?/], ['incline-press', /incline.*press/], ['overhead-press', /(shoulder|military|overhead|arnold|push press|bradford|see-?saw|para press|bent press|anti-gravity|log lift|circus bell|cuban|kettlebell (seated )?press|kettlebell press)|\bjerk\b|press.*(behind|neck)|seated dumbbell press|standing.*press/],
  ['bench-press', /bench press|floor press|chest press|(decline|close-grip|smith|machine|chain|neck|pin) .*press|pin press|board press|svend|chest push/], ['russian-twist', /russian|twists?\b|wood ?chop/], ['side-bend', /side bends?/], ['back-extension', /hyperextensions?|back extensions?|superman/], ['rollout', /roll-?outs?|ab roller|ab wheel|fallout/], ['crunch', /crunch|sit-?ups?|situps?|curl-?ups?|cocoons?|otis/],
  ['run', /\brun(ning)?\b|sprints?|jogging|high knees|treadmill|skating|stairmaster|step mill|elliptical/], ['carry', /walk\b|carry|farmers|sled (push|drag)/], ['bike', /bicycling|\bbike\b/],
];
const baseOf = (name, category) => (category === 'stretching' || /stretch|smr\b/i.test(name) ? null : (MOVES.find(([, pattern]) => pattern.test(name.toLowerCase()))?.[0] ?? null));
/** Looked at one by one: the pattern above picks something that is not quite this exercise. */
const CORRECTED = [
  ['incline-rear-fly', /lying rear (delt|lateral)|incline bench reverse fly|head on bench/], ['push-up', /press-ups|russian push/], ['skullcrusher', /press to chin|cable (lying|incline) triceps/], ['overhead-extension', /cable rope overhead|triceps overhead|low cable triceps/],
  ['seated-lateral-raise', /machine (side )?lateral raise/], ['hack-squat', /lying machine squat/], ['decline-crunch', /^incline crunch/], ['crunch', /legs on exercise ball/], ['inverted-row', /suspension trainer rows$|incline row - rings/], ['rear-fly', /bent over face pull/],
  ['seated-curl', /concentration barbell/], ['cable-crunch', /kneeling cable crunch/], ['shrug', /calf-machine/], ['seated-calf-raise', /sitting calf/], ['straight-arm-pulldown', /high-pulley pullover/],
  [null, /throw|slam|chest push|incline shoulder raise|front incline|standing cable chest|sled overhead back|nordic|incline pushdown|kneeling cable triceps|seated good|incline lateral raise|kneeling (jump )?squat|jumping jacks|pistol|one leg barbell|barbell hack|v-squat|chair squat|sissy|overhead (kettlebell )?squat|squat jerk|high box squat|side crunch|handstand|single-arm push|seated (flat bench leg|knee tuck|cable chest fly)|high pulley row|pullover\/row|standing concentration|behind the back wrist|wrist ro|dip machine|dip squat|floor dips|hip adduction|monster walk|over incline bench|turkish|side split|lateral lunge|lunge sprint|sledgehammer|plank to row|reverse hyperext|seated back ext|fallout|suspension chest fly|bodyweight flyes|raise and pullover|london|bench pulldown|dumbbell side squat|seated bent-over rear/],
];
/** The same movement on its own bench or machine, or sitting, kneeling, on one side. The name decides first, then what the steps say. */
function moveOf(name, category, equipment, steps) {
  const base = baseOf(name, category);
  if (!base) return null;
  const corrected = CORRECTED.find(([, pattern]) => pattern.test(name.toLowerCase()));
  if (corrected) return corrected[0];
  const n = name.toLowerCase();
  const how = steps.slice(0, 3).join(' ').toLowerCase();
  const is = (pattern) => pattern.test(n);
  const incline = is(/incline/);
  const decline = is(/decline/);
  const floor = is(/floor/);
  const seated = is(/seated|sitting/) || (!is(/standing/) && /\b(sit|seated|sitting)\b/.test(how.slice(0, 260)));
  const one = is(/one[- ]?arm|single[- ]?arm|one hand/);
  const machine = equipment === 'machine';
  const pulled = equipment === 'cable';
  const pick = {
    squat: () => (is(/hack/) && machine ? 'hack-squat' : is(/split|bulgarian/) ? 'split-squat' : is(/front|zercher/) ? 'front-squat' : is(/goblet|plie/) || (['kettlebell', 'medicine-ball', 'plate'].includes(equipment) && !is(/overhead|pistol/)) ? 'goblet-squat' : is(/overhead|pistol|one[- ]leg|single[- ]leg|jump/) ? (is(/jump/) ? 'jump' : 'squat') : equipment === 'dumbbell' ? 'dumbbell-squat' : ['barbell', 'smith-machine', 'machine'].includes(equipment) ? 'squat' : 'air-squat'),
    lunge: () => (is(/bulgarian|split squat/) && /bench|elevat|behind/.test(how) ? 'split-squat' : 'lunge'),
    deadlift: () => (is(/stiff|romanian|straight/) ? 'stiff-deadlift' : 'deadlift'),
    'leg-curl': () => (is(/seated/) ? 'seated-leg-curl' : is(/ball|standing|suspen|glute ham/) ? null : 'leg-curl'),
    'calf-raise': () => (is(/seated/) ? 'seated-calf-raise' : is(/leg press|press machine/) ? 'leg-press' : is(/donkey/) ? null : 'calf-raise'),
    'hip-thrust': () => (is(/thrust/) && !floor ? 'hip-thrust' : 'glute-bridge'),
    'bench-press': () => (floor ? 'floor-press' : decline ? 'decline-press' : incline ? 'incline-press' : machine || (pulled && seated) || is(/chest press|svend/) ? (is(/svend/) ? null : 'chest-press') : 'bench-press'),
    'incline-press': () => (machine || pulled ? 'chest-press' : 'incline-press'),
    'overhead-press': () => (is(/floor/) ? 'floor-press' : is(/bench press/) ? 'bench-press' : seated || machine ? 'seated-press' : 'overhead-press'),
    'push-up': () => (decline || is(/feet (elevated|on)/) ? 'decline-push-up' : incline ? 'incline-push-up' : 'push-up'),
    dip: () => (is(/bench/) ? 'bench-dip' : 'dip'),
    fly: () => (machine || is(/butterfly|pec deck/) ? 'pec-deck' : incline ? 'incline-fly' : pulled ? (is(/flat|lying|bench/) ? 'fly' : 'cable-crossover') : is(/decline/) ? 'fly' : 'fly'),
    row: () => (equipment === 'cardio-machine' ? 'rowing-machine' : is(/inverted|suspended|bodyweight|body row/) ? 'inverted-row' : is(/renegade|plank/) ? null : incline || is(/lying|chest supported/) ? 'incline-row' : is(/high row/) && (machine || pulled) ? 'high-row' : is(/seated|low pulley/) || (pulled && seated) ? 'seated-row' : machine ? (is(/t-bar/) ? 'row' : 'high-row') : one && ['dumbbell', 'kettlebell'].includes(equipment) ? 'one-arm-row' : 'row'),
    pulldown: () => (is(/straight[- ]arm|stiff/) ? 'straight-arm-pulldown' : 'pulldown'),
    'rear-fly': () => (is(/face pull/) ? 'face-pull' : machine || is(/pull apart/) ? 'reverse-pec-deck' : 'rear-fly'),
    'lateral-raise': () => (is(/lying/) ? null : seated ? 'seated-lateral-raise' : 'lateral-raise'),
    kickback: () => (is(/glute|leg|hip/) ? (pulled ? 'leg-swing' : 'glute-kickback') : one || /knee.{0,40}bench|bench.{0,40}knee/.test(how) ? 'one-arm-kickback' : 'kickback'),
    'overhead-extension': () => (is(/lying/) ? 'skullcrusher' : seated ? 'seated-extension' : 'overhead-extension'),
    'preacher-curl': () => (is(/concentration/) ? 'concentration-curl' : 'preacher-curl'),
    curl: () => (is(/leg|lying|drag/) ? (is(/drag/) ? 'curl' : null) : incline && !is(/prone|spider/) ? 'incline-curl' : is(/spider|prone/) ? null : is(/hammer|neutral/) && !seated ? 'hammer-curl' : machine ? 'preacher-curl' : seated ? 'seated-curl' : 'curl'),
    plank: () => (is(/bird|quadri|quadru/) ? (is(/hip|glute/) ? 'glute-kickback' : 'bird-dog') : is(/side/) ? 'side-plank' : 'plank'),
    'mountain-climber': () => 'mountain-climber',
    crunch: () => (is(/bicycle|air bike|cross[- ]body|elbow to knee/) ? 'bicycle-crunch' : decline ? 'decline-crunch' : equipment === 'exercise-ball' || is(/\bball\b/) ? 'ball-crunch' : pulled || is(/rope crunch|cable/) ? (is(/standing|seated|reverse/) ? null : 'cable-crunch') : machine ? null : 'crunch'),
    'russian-twist': () => (is(/chop/) || (pulled && !is(/russian|seated/)) ? 'wood-chop' : is(/torso|barbell|standing/) ? null : 'russian-twist'),
    'back-extension': () => (is(/superman/) ? 'superman' : is(/no hyperext|without/) ? 'superman' : 'back-extension'),
    'leg-raise': () => (is(/side|lateral|abduct/) ? 'side-leg-raise' : is(/hanging/) ? 'hanging-leg-raise' : 'leg-raise'),
    run: () => (equipment === 'cardio-machine' || is(/treadmill/) ? (is(/stair|step mill|elliptical/) ? null : 'treadmill') : 'run'),
    carry: () => (is(/sled push|prowler/) ? 'sled-push' : is(/treadmill/) ? 'treadmill' : is(/sled|drag|walking,/) ? null : 'carry'),
    jump: () => (is(/rope jump|jump(ing)? rope|rope/) ? 'jump-rope' : 'jump'),
    shrug: () => 'shrug',
  }[base];
  return pick ? pick() : base;
}

// ─── Pictures and videos, matched by name ────────────────
const IGNORE = new Set(['the', 'a', 'with', 'on', 'in', 'of', 'to', 'and', 'medium', 'grip', 'version', 'exercise', 'standard', 'standing']);
const keyOf = (name) => [...new Set(name.toLowerCase().replace(/e-?z[- ]?(curl )?bar/g, 'ezbar').replace(/push-?ups?/g, 'pushup').replace(/pull-?ups?/g, 'pullup').replace(/chin-?ups?/g, 'chinup').replace(/sit-?ups?/g, 'situp').replace(/flyes|flies|flys/g, 'fly').replace(/crunches/g, 'crunch').replace(/benchpress/g, 'bench press').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).map((w) => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w)).filter((w) => w && !IGNORE.has(w)))].sort().join(' ');
const clean = (text) => (text ?? '').replace(/\s+/g, ' ').trim();
const credit = (item, owner) => ({ author: clean(item.license_author) || clean(owner.license_author) || 'wger.de contributors', license: LICENSES[item.license], source: `https://wger.de/en/exercise/${owner.id}/view/` });
const TOOLS = new Set(['barbell', 'dumbbell', 'dumbbells', 'cable', 'kettlebell', 'machine', 'ezbar', 'band', 'bar']);
const MEDIA_EQUIPMENT = { 1: 'barbell', 2: 'ez-bar', 3: 'dumbbell', 4: 'body-only', 5: 'exercise-ball', 6: 'pull-up-bar', 7: 'body-only', 8: 'body-only', 9: 'body-only', 10: 'kettlebell', 11: 'bands', 12: 'cable' };
const MEDIA_MUSCLES = { 1: 'biceps', 2: 'shoulders', 3: 'chest', 4: 'chest', 5: 'triceps', 6: 'abdominals', 7: 'calves', 8: 'glutes', 9: 'traps', 10: 'quadriceps', 11: 'hamstrings', 12: 'lats', 13: 'biceps', 14: 'abdominals', 15: 'calves' };
const usable = (item) => LICENSES[item.license] && !item.is_ai_generated;
const illustrated = [];
for (const e of media) {
  const image = [...e.images].filter(usable).sort((a, b) => b.is_main - a.is_main)[0];
  const video = [...e.videos].filter((v) => usable(v) && /\.(mp4|mov)$/i.test(v.video) && v.codec === 'h264').sort((a, b) => b.is_main - a.is_main || a.size - b.size)[0];
  const text = e.translations.find((t) => t.language === 2);
  if ((!image && !video) || !text) continue;
  const names = [text.name, ...text.aliases.map((a) => a.alias ?? a)].filter((n) => typeof n === 'string');
  illustrated.push({
    e, text, names, keys: names.map(keyOf), used: false,
    equipment: MEDIA_EQUIPMENT[e.equipment[0]?.id] ?? 'body-only',
    // Their pictures are drawings of mixed quality, so only the videos are used. A real photo or the moving figure does the rest.
    media: { ...(video && { video: { url: video.video, ...credit(video, e) } }) },
  });
}
/** The same words, or the same words when the name of the equipment is left out and the equipment is the same. */
function mediaFor(name, equipment) {
  const key = keyOf(name);
  const bare = (k) => k.split(' ').filter((w) => !TOOLS.has(w)).join(' ');
  const found = illustrated.find((m) => m.keys.includes(key)) ?? illustrated.find((m) => m.equipment === equipment && m.keys.some((k) => bare(k) && bare(k) === bare(key)));
  if (!found) return {};
  found.used = true;
  return found.media;
}

const muscle = (name) => slugOf(name);
const HOLD = /plank|hold\b|side bridge|isometric|wall sit|\bhang\b|l-sit/i;
const seen = new Map();
const exercises = [];
for (const e of source) {
  const steps = e.instructions.map(clean).filter((s) => s.length > 3);
  if (!steps.length) continue;
  let slug = slugOf(e.name);
  if (seen.has(slug)) continue;
  seen.set(slug, true);
  const equipment = equipmentOf(e);
  const timed = e.category === 'stretching' || e.category === 'cardio' || HOLD.test(e.name) || e.equipment === 'foam roll';
  exercises.push({
    slug,
    name: clean(e.name),
    family: familyOf(e.name),
    category: e.category === 'olympic weightlifting' ? 'Olympic lifts' : e.category[0].toUpperCase() + e.category.slice(1),
    level: e.level[0].toUpperCase() + e.level.slice(1),
    force: e.force,
    mechanic: e.mechanic,
    measure: timed ? 'TIME' : 'REPS',
    equipment,
    needs: needsOf(e),
    primary: e.primaryMuscles.map(muscle),
    secondary: e.secondaryMuscles.map(muscle).filter((m) => !e.primaryMuscles.map(muscle).includes(m)),
    steps,
    move: moveOf(e.name, e.category, equipment, steps),
    ...mediaFor(e.name, equipment),
  });
}
// Illustrated exercises the text collection does not have. Their text is CC BY-SA, so it keeps its credit too.
const NOT_AN_EXERCISE = /test|\b(left|right)$|maquina|remo\b| mit |to failure|legend|warm ?up|routine|workout|class|yoga flow|^\W*$/i;
for (const m of illustrated) {
  if (m.used) continue;
  const name = clean(m.text.name).replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Of|On|The|With|And|To|In|A)\b/g, (w) => w.toLowerCase()).replace(/^./, (c) => c.toUpperCase()).replace(/'S\b/g, '’s').replace(/\bUP\b/, 'Up').replace(/ - NB$/, '').replace('Dumbell', 'Dumbbell').replace('Extention', 'Extension').replace('SZ-Bar', 'EZ-Bar').replace(/TRX\/Rings/, 'Suspension').replace(/\bTRX\b/, 'Suspension Trainer');
  const steps = (m.text.description_source ?? '').replace(/\*\*|__|#+/g, '').split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).map((line) => clean(line.replace(/^\s*([-*•]|\d+[.)])\s*/, ''))).filter((line) => line.length > 12 && !/https?:/.test(line));
  const primary = [...new Set(m.e.muscles.map((x) => MEDIA_MUSCLES[x.id]).filter(Boolean))];
  const slug = slugOf(name);
  if (!steps.length || !primary.length || seen.has(slug) || name.length > 48 || /[^\x20-\x7E]/.test(name) || NOT_AN_EXERCISE.test(name) || LICENSES[m.text.license] === undefined) continue;
  seen.set(slug, true);
  const named = [[/foam roller/i, 'foam-roll'], [/ab wheel/i, 'ab-wheel'], [/smith/i, 'smith-machine'], [/dumbbell/i, 'dumbbell'], [/barbell/i, 'barbell'], [/cable/i, 'cable'], [/kettlebell/i, 'kettlebell'], [/machine|leg press|leg curl|leg extension|pec deck|hammerstrength|plate-loaded|v-squat/i, 'machine'], [/pull ?down/i, 'cable'], [/ez-bar/i, 'ez-bar'], [/rack deadlift|push press/i, 'barbell'], [/captain/i, 'dip-bars'], [/\bband\b|banded/i, 'bands'], [/pull-?ups?|hanging/i, 'pull-up-bar'], [/\bdips?\b/i, 'dip-bars'], [/\btrx\b|suspension|rings/i, 'suspension']].find(([p]) => p.test(name))?.[1];
  exercises.push({
    slug, name, family: familyOf(name), category: m.e.category.name === 'Cardio' ? 'Cardio' : /stretch/i.test(name) ? 'Stretching' : 'Strength', level: null, force: null, mechanic: null,
    measure: HOLD.test(name) || /stretch/i.test(name) || m.e.category.name === 'Cardio' ? 'TIME' : 'REPS', equipment: named ?? m.equipment, needs: [], primary,
    secondary: [...new Set(m.e.muscles_secondary.map((x) => MEDIA_MUSCLES[x.id]).filter((x) => x && !primary.includes(x)))], steps, move: moveOf(name, 'strength', named ?? m.equipment, steps),
    ...m.media, text: credit(m.text, m.e),
  });
}
// Real photos, for the exercises they show. Phones keep them for a week: a new number makes them fetch again.
const PHOTOS_VERSION = 2;
const credits = JSON.parse(fs.readFileSync(path.join(HERE, 'photos.json'), 'utf8'));
const photo = (name) => ({ url: `/library-photos/${name}.jpg?v=${PHOTOS_VERSION}`, small: `/library-photos/small/${name}.jpg?v=${PHOTOS_VERSION}`, ...credits[name] });
for (const e of exercises) {
  const rule = PHOTO_RULES.find(([name, equipment, has, not]) => (!equipment || equipment === e.equipment) && has.test(e.name) && !not?.test(e.name) && (e.category !== 'Stretching' || e.equipment === 'foam-roll' || /stretch|glute|childs|toe/.test(name)));
  if (rule) e.image = photo(rule[0]);
}
const equipment = Object.fromEntries(Object.entries(EQUIPMENT).map(([slug, item]) => [slug, { ...item, ...(EQUIPMENT_PHOTOS[slug] && { image: photo(EQUIPMENT_PHOTOS[slug]) }) }]));
for (const e of exercises) {
  if (!EQUIPMENT[e.equipment]) throw new Error(`Unknown equipment ${e.equipment}`);
  for (const m of [...e.primary, ...e.secondary]) if (!MUSCLES[m]) throw new Error(`Unknown muscle ${m}`);
}
// A family is only useful when it holds more than one exercise.
const sizes = Map.groupBy(exercises, (e) => e.family);
exercises.sort((a, b) => a.name.localeCompare(b.name));
const version = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(HERE, 'exercises.json'), JSON.stringify({ version, muscles: MUSCLES, equipment, exercises }, null, 1) + '\n');

const tally = (key) => Object.entries(exercises.reduce((all, e) => ({ ...all, [e[key]]: (all[e[key]] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
console.log(`${exercises.length} exercises, ${exercises.filter((e) => e.image).length} with a picture, ${exercises.filter((e) => e.video).length} with a video, ${exercises.filter((e) => e.move).length} with the animated figure`);
console.log(`equipment: ${tally('equipment')}\nmoves: ${tally('move')}`);
console.log('families:', [...sizes].filter(([, list]) => new Set(list.map((e) => e.equipment)).size > 1).length, 'with more than one equipment');
