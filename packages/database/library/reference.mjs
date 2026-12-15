// Written for FitSync: the muscles and the equipment, with the weights you really find in a gym.

/** `map` names the parts of the body picture (react-native-body-highlighter). */
export const MUSCLES = {
  chest: { name: 'Chest', latin: 'Pectoralis major', group: 'Chest', map: ['chest'], does: 'Pushes your arms forward and brings them together.', about: 'A wide fan-shaped muscle. The upper part works most when you press on an incline, the middle on a flat bench, the lower part on a decline or in dips.' },
  lats: { name: 'Lats', latin: 'Latissimus dorsi', group: 'Back', map: ['upper-back'], does: 'Pulls your arms down and back.', about: 'The widest muscle of the back. It gives the V shape. Pull-ups and pulldowns stretch it at the top and shorten it at the bottom.' },
  'middle-back': { name: 'Middle back', latin: 'Rhomboids and middle trapezius', group: 'Back', map: ['upper-back'], does: 'Squeezes your shoulder blades together.', about: 'The muscles between the shoulder blades. Rows train them, and they help you stand tall after a day at a desk.' },
  'lower-back': { name: 'Lower back', latin: 'Erector spinae', group: 'Back', map: ['lower-back'], does: 'Keeps your spine straight and lifts your upper body.', about: 'Two long columns along the spine. In squats and deadlifts their job is to hold still, so add weight slowly and keep your back flat.' },
  traps: { name: 'Traps', latin: 'Upper trapezius', group: 'Back', map: ['trapezius'], does: 'Lifts your shoulders towards your ears.', about: 'Runs from the neck to the shoulders. Shrugs, carries and heavy deadlifts train it.' },
  neck: { name: 'Neck', latin: 'Sternocleidomastoid and neck extensors', group: 'Back', map: ['neck'], does: 'Moves and steadies your head.', about: 'Small muscles. Train them with light weight, slow movement and no jerking.' },
  shoulders: { name: 'Shoulders', latin: 'Deltoids', group: 'Shoulders', map: ['deltoids'], does: 'Lifts your arms to the front, the side and the back.', about: 'Three parts: front, side and rear. Presses train the front, lateral raises the side, reverse flyes the rear, which most people forget.' },
  biceps: { name: 'Biceps', latin: 'Biceps brachii', group: 'Arms', map: ['biceps'], does: 'Bends your elbow and turns your palm up.', about: 'Two heads at the front of the upper arm. It also works in every row and pull-up.' },
  triceps: { name: 'Triceps', latin: 'Triceps brachii', group: 'Arms', map: ['triceps'], does: 'Straightens your elbow.', about: 'Three heads that make up about two thirds of the upper arm. It works in every press. Overhead extensions stretch its long head.' },
  forearms: { name: 'Forearms', latin: 'Wrist flexors and extensors', group: 'Arms', map: ['forearm'], does: 'Closes your hand and moves your wrist.', about: 'Your grip. When it gives up first in pulls and deadlifts, train it with holds and carries.' },
  abdominals: { name: 'Abs', latin: 'Rectus abdominis and obliques', group: 'Core', map: ['abs', 'obliques'], does: 'Bends and twists your trunk, and keeps it stiff.', about: 'The front and sides of your trunk. Holding still against a weight, like in a plank, is as useful as crunching.' },
  quadriceps: { name: 'Quads', latin: 'Quadriceps femoris', group: 'Legs', map: ['quadriceps'], does: 'Straightens your knee.', about: 'Four muscles at the front of the thigh. The deeper you squat, the more they work.' },
  hamstrings: { name: 'Hamstrings', latin: 'Biceps femoris, semitendinosus, semimembranosus', group: 'Legs', map: ['hamstring'], does: 'Bends your knee and pushes your hips forward.', about: 'Three muscles at the back of the thigh. They need both kinds of work: leg curls and hip hinges like the Romanian deadlift.' },
  glutes: { name: 'Glutes', latin: 'Gluteus maximus', group: 'Legs', map: ['gluteal'], does: 'Drives your hips forward and up.', about: 'The biggest muscle in the body. Squats and lunges stretch it, hip thrusts squeeze it hardest at the top.' },
  abductors: { name: 'Outer hips', latin: 'Gluteus medius and minimus', group: 'Legs', map: ['gluteal'], does: 'Moves your leg out to the side and keeps your hips level.', about: 'The side of the hip. It keeps your knee in line when you run, lunge or stand on one leg.' },
  adductors: { name: 'Inner thighs', latin: 'Adductor group', group: 'Legs', map: ['adductors'], does: 'Brings your legs together.', about: 'The inside of the thigh. Wide squats and side lunges train it. It does not like sudden stretches, so warm it up.' },
  calves: { name: 'Calves', latin: 'Gastrocnemius and soleus', group: 'Legs', map: ['calves'], does: 'Lifts your heel off the floor.', about: 'Two muscles: one works most with a straight knee, the other with a bent knee. Use the full movement, with a stretch at the bottom.' },
};

const every = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Math.round((from + i * step) * 100) / 100);

/** `weights` are the usual steps in kilograms, counted the way people count them (a barbell includes the bar). */
export const EQUIPMENT = {
  barbell: { name: 'Barbell', kind: 'Free weights', weights: every(20, 250, 2.5), about: 'A long bar you load with plates. The men’s olympic bar weighs 20 kg and the women’s 15 kg, so count the bar. Best for the heaviest lifts.' },
  'ez-bar': { name: 'EZ curl bar', kind: 'Free weights', weights: every(7.5, 70, 2.5), about: 'A short bar with bends, so your wrists stay comfortable in curls and triceps extensions. The bar itself is usually 7 to 10 kg.' },
  'trap-bar': { name: 'Trap bar', kind: 'Free weights', weights: every(25, 250, 2.5), about: 'A frame you stand inside. The weight is in line with your body, which makes deadlifts easier to learn. It usually weighs 25 kg or more.' },
  dumbbell: { name: 'Dumbbells', kind: 'Free weights', weights: [1, 2, 3, 4, 5, 6, 7, 8, 9, ...every(10, 50, 2.5)], about: 'One weight for each hand. Each side has to do its own work, and you can move more freely than with a bar. Log the weight of one dumbbell.' },
  kettlebell: { name: 'Kettlebell', kind: 'Free weights', weights: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48], about: 'An iron ball with a handle. The weight hangs below your hand, which makes swings, cleans and carries feel right.' },
  plate: { name: 'Weight plate', kind: 'Free weights', weights: [1.25, 2.5, 5, 10, 15, 20, 25], about: 'The discs you put on a bar. You can also hold one on its own for raises, twists and carries.' },
  cable: { name: 'Cable machine', kind: 'Machines', weights: every(2.5, 100, 2.5), about: 'A weight stack on a cable and pulley. It pulls the whole way through the movement, and you can set it at any height and change the handle.' },
  'smith-machine': { name: 'Smith machine', kind: 'Machines', weights: every(10, 200, 2.5), about: 'A bar that slides on rails, with hooks to stop it anywhere. Steadier than a free bar. How much the empty bar weighs differs from gym to gym.' },
  machine: { name: 'Weight machine', kind: 'Machines', weights: every(5, 200, 5), about: 'Guides the movement for you. Set the seat so the machine’s joint lines up with yours. Good for learning, and for working hard safely when you are alone.' },
  'cardio-machine': { name: 'Cardio machine', kind: 'Cardio', weights: [], about: 'Treadmill, bike, rower, stepper or elliptical. Warm up for five minutes, then choose a pace you can keep.' },
  'body-only': { name: 'Bodyweight', kind: 'No weights', weights: [0, ...every(2.5, 60, 2.5)], about: 'Nothing but you and some floor. Make it harder with more repetitions, a slower way down, or one arm or leg. Log added weight if you wear a belt or vest.' },
  'pull-up-bar': { name: 'Pull-up bar', kind: 'No weights', weights: [0, ...every(2.5, 60, 2.5)], about: 'A bar to hang from. If a full pull-up is too hard, use a band or go down slowly. Log 0 kg, or the weight you add.' },
  'dip-bars': { name: 'Dip bars', kind: 'No weights', weights: [0, ...every(2.5, 60, 2.5)], about: 'Two parallel bars. Lean forward for more chest, stay upright for more triceps. Log 0 kg, or the weight you add.' },
  bands: { name: 'Resistance bands', kind: 'Small gear', weights: [2, 5, 7, 10, 15, 20, 25, 35, 45], about: 'Long or looped elastic bands. The further you stretch, the harder it gets. The kilograms are only a guide, because they depend on the stretch.' },
  'medicine-ball': { name: 'Medicine ball', kind: 'Small gear', weights: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15], about: 'A heavy ball to throw, slam or hold. Choose one you can throw fast, not the heaviest one.' },
  'exercise-ball': { name: 'Exercise ball', kind: 'Small gear', weights: [0, 2.5, 5, 10, 15, 20], about: 'A big air-filled ball. It wobbles, so your trunk has to keep you steady.' },
  'foam-roll': { name: 'Foam roller', kind: 'Small gear', weights: [], about: 'A firm roll to slowly lie and roll on, before or after training. Uncomfortable is fine, sharp pain is not.' },
  rope: { name: 'Battle or climbing rope', kind: 'Small gear', weights: [], about: 'A thick rope to climb, pull or whip. It trains your grip and gets your heart going fast.' },
  'jump-rope': { name: 'Jump rope', kind: 'Cardio', weights: [], about: 'Cheap, light and very effective. Turn it from the wrists and jump only as high as you need.' },
  box: { name: 'Box or step', kind: 'Small gear', weights: [0, 5, 10, 15, 20, 25, 30], about: 'A steady box to jump or step on. Start low, and step down instead of jumping down.' },
  suspension: { name: 'Suspension trainer', kind: 'Small gear', weights: [0], about: 'Two straps with handles on one point. The more you lean, the harder it gets.' },
  sled: { name: 'Sled', kind: 'Strongman', weights: every(10, 300, 10), about: 'A frame you load with plates and push or pull. Hard work with very little soreness the next day.' },
  strongman: { name: 'Strongman gear', kind: 'Strongman', weights: every(10, 300, 10), about: 'Tyres, logs, stones, kegs and yokes. Awkward on purpose. Learn the technique light.' },
  'ab-wheel': { name: 'Ab wheel', kind: 'Small gear', weights: [0], about: 'A wheel with two handles. Start on your knees and only roll as far as your back stays flat.' },
};
