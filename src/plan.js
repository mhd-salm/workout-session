// The whole programme. Edit this file to change exercises, sets or rep ranges.
//
// load:   'pair' = both dumbbells, 'single' = one dumbbell, 'body' = no weight
// reps:   [low, high]. Start near low; once every set reaches high, use `harder`.
// unit:   'reps' (default) or 'sec' for timed holds
// side:   true when the count is for each arm or leg
// rest:   seconds between sets
// Sets and reps are written for 10 kg dumbbells, or for `madeFor` when it is given. `atWeight` adjusts them for others.
//
// small:  true when it needs a lighter dumbbell than the rest
//
// Keep each `id` stable: saved history is stored under it.
// Technique tips are in forms.js and the 3D positions are in poses.js.

const EXERCISES = {
  floorPress: { name: 'Floor press', load: 'pair', sets: 4, reps: [10, 20], rest: 75, harder: 'Take 4 seconds to lower each rep.' },
  pushUp: { name: 'Push-up', load: 'body', sets: 3, reps: [8, 20], rest: 60, harder: 'Put your feet up on a chair.' },
  shoulderPress: { name: 'Standing shoulder press', load: 'pair', sets: 4, reps: [8, 15], rest: 90, harder: 'Press one arm at a time, with a 3 second lower.' },
  squeezePress: { name: 'Squeeze press', load: 'pair', sets: 3, reps: [10, 20], rest: 60, harder: 'Pause for 2 seconds halfway up.' },
  overheadExtension: { name: 'Overhead triceps extension', load: 'single', sets: 3, reps: [10, 20], rest: 60, harder: 'Take 4 seconds to lower each rep.' },

  oneArmRow: { name: 'One-arm row', load: 'single', side: true, sets: 4, reps: [10, 20], rest: 60, harder: 'Hold for 2 seconds at the top.' },
  bentRow: { name: 'Bent-over row', load: 'pair', sets: 3, reps: [10, 20], rest: 75, harder: 'Hold the top for 2 seconds and lower for 3.' },
  pullover: { name: 'Floor pullover', load: 'single', sets: 3, reps: [10, 20], rest: 60, harder: 'Take 4 seconds to reach back.' },
  reverseFly: { name: 'Bent-over T raise', load: 'body', sets: 3, reps: [12, 25], rest: 60, harder: 'Hold a filled water bottle in each hand.' },
  curl: { name: 'Biceps curl', load: 'pair', sets: 3, reps: [8, 15], rest: 60, harder: 'Take 4 seconds to lower each rep.' },

  gobletSquat: { name: 'Goblet squat', load: 'single', sets: 4, reps: [12, 25], rest: 75, harder: 'Hold both dumbbells at your shoulders and pause at the bottom.' },
  rdl: { name: 'Romanian deadlift', load: 'pair', sets: 4, reps: [12, 20], rest: 75, harder: 'Put most of your weight on one leg, using the back foot for balance.' },
  reverseLunge: { name: 'Reverse lunge', load: 'pair', side: true, sets: 3, reps: [8, 15], rest: 75, harder: 'Stand your front foot on a low step.' },
  calfRaise: { name: 'Calf raise', load: 'pair', sets: 5, reps: [15, 30], rest: 45, harder: 'Do them one leg at a time, holding one dumbbell.' },
  plank: { name: 'Plank', load: 'body', unit: 'sec', sets: 3, reps: [30, 60], rest: 45, harder: 'Lift one foot, and switch halfway.' },

  lateralRaise: { name: 'Side raise', load: 'pair', sets: 3, reps: [10, 20], rest: 60, madeFor: 5, small: true, harder: 'Take 4 seconds to lower each rep.' },
  hammerCurl: { name: 'Hammer curl', load: 'pair', sets: 3, reps: [8, 15], rest: 60, harder: 'Pause for 2 seconds halfway up.' },
  closePushUp: { name: 'Close-grip push-up', load: 'body', sets: 3, reps: [6, 15], rest: 60, harder: 'Take 4 seconds to lower each rep.' },

  splitSquat: { name: 'Bulgarian split squat', load: 'pair', side: true, sets: 3, reps: [8, 15], rest: 90, harder: 'Pause for 2 seconds at the bottom.' },
  hipThrust: { name: 'One-leg glute bridge', load: 'single', side: true, sets: 3, reps: [10, 20], rest: 60, harder: 'Hold the top for 3 seconds.' },
  frontSquat: { name: 'Two-dumbbell squat', load: 'pair', sets: 4, reps: [8, 20], rest: 90, harder: 'Pause for 3 seconds at the bottom.' },
  weightCalf: { name: 'One-leg calf raise with dumbbell', load: 'single', side: true, sets: 4, reps: [10, 20], rest: 45, harder: 'Stand on the edge of a step so your heel drops lower.' },
  weightCrunch: { name: 'Weighted crunch', load: 'single', sets: 4, reps: [10, 20], rest: 60, harder: 'Hold the dumbbell higher, just below your collarbones.' },
  longCrunch: { name: 'Long-arm crunch', load: 'body', sets: 4, reps: [8, 20], rest: 60, harder: 'Hold a full water bottle in your hands.' },
  sumoSquat: { name: 'Sumo squat', load: 'single', sets: 3, reps: [10, 20], rest: 60, harder: 'At the bottom, come a quarter of the way up and go back down before you stand.' },
  kneePushUp: { name: 'Knee push-up', load: 'body', sets: 3, reps: [8, 20], rest: 60, harder: 'Take 4 seconds to lower each rep, then try full push-ups.' },
  wallPushUp: { name: 'Wall push-up', load: 'body', sets: 3, reps: [12, 25], rest: 45, harder: 'Step your feet further from the wall, then try knee push-ups.' },
  gluteBridge: { name: 'Glute bridge', load: 'body', sets: 3, reps: [15, 30], rest: 45, harder: 'Hold the top for 3 seconds, then try one leg.' },
  widePushUp: { name: 'Wide push-up', load: 'body', sets: 4, reps: [6, 18], rest: 60, harder: 'Pause for 2 seconds just above the floor.' },
  pikePushUp: { name: 'Pike push-up', load: 'body', sets: 4, reps: [5, 12], rest: 90, harder: 'Take 4 seconds to lower each rep.' },
  plankReach: { name: 'Plank reach', load: 'body', side: true, sets: 3, reps: [6, 12], rest: 45, harder: 'Bring your feet closer together.' },
  mountainClimber: { name: 'Mountain climber', load: 'body', unit: 'sec', sets: 3, reps: [20, 45], rest: 45, harder: 'Go faster, keeping your hips still.' },
  superman: { name: 'Superman', load: 'body', sets: 4, reps: [10, 20], rest: 60, harder: 'Hold the top for 3 seconds.' },
  doorRow: { name: 'Door frame row', load: 'body', sets: 5, reps: [8, 20], rest: 75, harder: 'Walk your feet further forward so you lean back more.' },
  handCurl: { name: 'Hand-resisted curl', load: 'body', side: true, sets: 4, reps: [8, 15], rest: 45, harder: 'Push down harder with the top hand, or lower for 4 seconds.' },
  proneRow: { name: 'Floor pull-down', load: 'body', sets: 4, reps: [10, 20], rest: 60, harder: 'Hold the squeeze for 3 seconds.' },
  snowAngel: { name: 'Reverse snow angel', load: 'body', sets: 4, reps: [8, 15], rest: 60, harder: 'Take 4 seconds each way.' },
  birdDog: { name: 'Bird dog', load: 'body', side: true, sets: 3, reps: [8, 15], rest: 45, harder: 'Lift the toes of the kneeling leg off the floor.' },
  bodySquat: { name: 'Bodyweight squat', load: 'body', sets: 4, reps: [15, 30], rest: 60, harder: 'Take 4 seconds down and pause for 2 at the bottom.' },
  bodyLunge: { name: 'Reverse lunge, no weight', load: 'body', side: true, sets: 3, reps: [8, 15], rest: 75, harder: 'Wear a backpack with books or full bottles in it.' },
  oneLegHinge: { name: 'One-leg hinge', load: 'body', side: true, sets: 3, reps: [8, 15], rest: 60, harder: 'Take 4 seconds to lower each rep.' },
  bodyCalf: { name: 'One-leg calf raise', load: 'body', side: true, sets: 5, reps: [10, 25], rest: 45, harder: 'Hold the top for 3 seconds.' },
  wallSit: { name: 'Wall sit', load: 'body', unit: 'sec', sets: 3, reps: [30, 60], rest: 60, harder: 'Lift one heel, and switch halfway.' },
  bodySplit: { name: 'Split squat, no weight', load: 'body', side: true, sets: 4, reps: [8, 20], rest: 60, harder: 'Pause for 2 seconds at the bottom.' },
  crunch: { name: 'Crunch', load: 'body', sets: 4, reps: [12, 25], rest: 60, harder: 'Hold a dumbbell or a full water bottle on your chest.' },
  reverseCrunch: { name: 'Reverse crunch', load: 'body', sets: 4, reps: [8, 20], rest: 60, harder: 'Take 4 seconds to lower each rep, with your legs a little straighter.' },
  slideCurl: { name: 'Sliding leg curl', load: 'body', sets: 3, reps: [6, 15], rest: 60, harder: 'Take 4 seconds to slide out, then try one leg at a time.' },
  sideLunge: { name: 'Side lunge', load: 'body', side: true, sets: 4, reps: [8, 15], rest: 60, harder: 'Hold a dumbbell or a full bottle at your chest.' },
  bodyBridge: { name: 'One-leg bridge, no weight', load: 'body', side: true, sets: 3, reps: [10, 20], rest: 45, harder: 'Hold the top for 3 seconds.' },
  deadBug: { name: 'Dead bug', load: 'body', side: true, sets: 3, reps: [8, 15], rest: 45, harder: 'Hold each rep at the bottom for 3 seconds.' },
  sidePlank: { name: 'Side plank', load: 'body', unit: 'sec', side: true, sets: 3, reps: [20, 45], rest: 45, harder: 'Raise your top leg.' },
}

// About 5 minutes before each workout: raise your heart rate, loosen the joints
// you will use, then one easy set. Each move has a 3D pose of the same id.
export const MOVES = {
  march: ['March on the spot', 'Stand tall and lift each knee to hip height. Swing the opposite arm.'],
  armCircles: ['Arm circles', 'Arms long and relaxed. Make big, slow circles and keep your ribs down.'],
  bladeSqueeze: ['Shoulder blade squeezes', 'Pull your elbows back and squeeze your shoulder blades together for 1 second. Keep your shoulders low.'],
  wallPushUp: ['Push-ups against a wall', 'Hands at chest height, body in one straight line. Bring your chest towards the wall and push away.'],
  catCow: ['Cat-cow', 'On your hands and knees, slowly round your back up, then let it dip gently. Move only as far as feels easy.'],
  hipHinge: ['Hip hinges', 'Hands on hips, knees soft. Push your hips straight back with a flat back, then stand tall.'],
  hipCircles: ['Hip circles', 'Hands on hips, feet still. Draw slow, wide circles with your hips.'],
  legSwing: ['Leg swings', 'Hold a wall. Swing one leg forward and back under control, without leaning.'],
  ankleRock: ['Ankle rocks', 'Keep your front heel down and glide that knee forward over your toes, then ease back.'],
  gluteBridge: ['Glute bridges', 'Both feet flat. Push your hips up until your body is straight from shoulders to knees, and squeeze.'],
  easyFloorPress: ['Easy set: floor press', 'Hold one dumbbell by its ends with both hands. Press slowly.'],
  easyRow: ['Easy set: bent-over row', 'Hold one dumbbell by its ends with both hands. Flat back, pull to your lower ribs.'],
  easySquat: ['Easy set: squats', 'No weight, arms out in front. Heels down, knees follow your toes.'],
  easyPress: ['Easy set: shoulder press', 'Hold one dumbbell by its ends with both hands. Press from your upper chest to overhead.'],
  easySplitSquat: ['Easy set: split squats', 'No weight, both feet stay on the floor. Drop straight down, then stand.'],
}
const WITH_DUMBBELL = ['easyFloorPress', 'easyRow', 'easyPress']
const WARMUPS = {
  push: [['march', '60 sec'], ['armCircles', '10 forward, 10 back'], ['bladeSqueeze', '15'], ['wallPushUp', '12'], ['easyFloorPress', '10 slow']],
  pull: [['march', '60 sec'], ['catCow', '10'], ['armCircles', '10 forward, 10 back'], ['hipHinge', '10'], ['easyRow', '10 slow']],
  legs: [['march', '60 sec'], ['hipCircles', '10 each way'], ['legSwing', '10 each leg'], ['ankleRock', '10 each side'], ['easySquat', '12 slow']],
  upper: [['march', '60 sec'], ['armCircles', '10 forward, 10 back'], ['catCow', '10'], ['wallPushUp', '12'], ['easyPress', '10 slow']],
  lower: [['march', '60 sec'], ['hipCircles', '10 each way'], ['legSwing', '10 each leg'], ['gluteBridge', '12'], ['easySplitSquat', '8 each side']],
}
WARMUPS.full = [['march', '60 sec'], ['armCircles', '10 forward, 10 back'], ['hipCircles', '10 each way'], ['wallPushUp', '12'], ['easySquat', '12 slow']]
WARMUPS.core = [['march', '60 sec'], ['catCow', '10'], ['gluteBridge', '12']]
WARMUPS.arms = WARMUPS.upper
// The same, without the easy sets that use a dumbbell.
for (const [id, last] of [['push', ['catCow', '10']], ['pull', ['bladeSqueeze', '15']], ['upper', ['bladeSqueeze', '15']]]) WARMUPS['free-' + id] = [...WARMUPS[id].slice(0, 4), last]
WARMUPS['free-legs'] = WARMUPS.legs
WARMUPS['free-lower'] = WARMUPS.lower
WARMUPS['free-full'] = WARMUPS.full
WARMUPS['free-core'] = WARMUPS.core
WARMUPS['free-arms'] = WARMUPS['free-upper']

// A few minutes after each workout: [move, seconds, whether it is done on each side].
const STRETCHES = {
  chestStretch: ['Chest stretch', 'Clasp your hands behind you, straighten your arms and lift your chest. Keep your ribs down.'],
  crossArm: ['Shoulder stretch', 'Bring one arm across your chest and press it gently towards you with the other hand.'],
  childPose: ['Child\'s pose', 'Kneel, sit back on your heels and reach your arms far forward. Let your chest sink.'],
  calfStretch: ['Calf stretch', 'Hands on a wall, one foot back with that knee straight and the heel down. Lean in slowly.'],
  hipFlexor: ['Hip stretch', 'Kneel on one knee, tighten that glute and slide your hips a little forward. Stay tall.'],
  toeReach: ['Hamstring stretch', 'Sit with your legs out in front. Lean forward from your hips and slide your hands down your shins.'],
  kneeHug: ['Knee hug', 'Lie on your back and pull both knees gently towards your chest. Breathe slowly.'],
}
const COOL_DOWNS = {
  push: [['chestStretch', 30], ['crossArm', 30, true], ['childPose', 45]],
  legs: [['calfStretch', 30, true], ['hipFlexor', 30, true], ['toeReach', 30], ['kneeHug', 30]],
}
COOL_DOWNS.pull = COOL_DOWNS.upper = COOL_DOWNS.arms = COOL_DOWNS.push
COOL_DOWNS.full = [['chestStretch', 30], ['hipFlexor', 30, true], ['toeReach', 30], ['childPose', 45]]
COOL_DOWNS.core = [['childPose', 45], ['kneeHug', 30]]
// All of them, for a rest day.
COOL_DOWNS.rest = [...COOL_DOWNS.legs, ...COOL_DOWNS.push]
COOL_DOWNS.lower = COOL_DOWNS.legs
const coolDown = (id) => COOL_DOWNS[id.replace('free-', '')].map(([move, seconds, sides]) => ({ id: move, name: STRETCHES[move][0], tip: STRETCHES[move][1], seconds, sides: !!sides, amount: `${seconds} sec${sides ? ' each side' : ''}` }))

export const REST_DAY = coolDown('rest')

const workout = (id, name, focus, ids) => ({
  id, name, focus, warmup: WARMUPS[id].map(([move, amount]) => ({ id: move, name: MOVES[move][0], tip: MOVES[move][1], amount })), cool: coolDown(id), exercises: ids.map((x) => ({ id: x, ...EXERCISES[x] })),
})

// The first five are done in this order across the training days. The others are there to pick.
export const WORKOUTS = [
  workout('push', 'Push', 'Chest, shoulders, triceps', ['floorPress', 'shoulderPress', 'pushUp', 'squeezePress', 'overheadExtension']),
  workout('pull', 'Pull', 'Back, rear shoulders, biceps', ['oneArmRow', 'bentRow', 'pullover', 'reverseFly', 'curl']),
  workout('legs', 'Legs and core', 'Thighs, hamstrings, calves, abs', ['frontSquat', 'rdl', 'reverseLunge', 'weightCalf', 'reverseCrunch', 'sidePlank']),
  workout('upper', 'Upper body', 'A bit of everything above the waist', ['shoulderPress', 'oneArmRow', 'floorPress', 'hammerCurl', 'lateralRaise']),
  workout('lower', 'Lower body and core', 'Glutes, hamstrings, inner thighs, abs', ['splitSquat', 'sumoSquat', 'slideCurl', 'sideLunge', 'weightCalf', 'weightCrunch', 'sidePlank']),
  workout('full', 'Full body', 'Everything in one workout', ['frontSquat', 'floorPress', 'oneArmRow', 'rdl', 'shoulderPress', 'weightCalf', 'weightCrunch']),
  workout('core', 'Core', 'Abs, sides and lower back', ['weightCrunch', 'reverseCrunch', 'sidePlank', 'birdDog']),
  workout('arms', 'Arms and shoulders', 'Biceps, triceps, shoulders', ['shoulderPress', 'curl', 'overheadExtension', 'lateralRaise', 'hammerCurl']),
]

// The same workouts with nothing but a floor, a wall and a door frame. Kept in the same order as above.
const NO_EQUIPMENT = [
  workout('free-push', 'Push', 'Chest, shoulders, triceps', ['pushUp', 'pikePushUp', 'widePushUp', 'closePushUp', 'plankReach']),
  workout('free-pull', 'Pull', 'Back, rear shoulders, biceps', ['doorRow', 'proneRow', 'handCurl', 'reverseFly', 'superman']),
  workout('free-legs', 'Legs and core', 'Thighs, hamstrings, calves, abs', ['bodyLunge', 'sideLunge', 'oneLegHinge', 'bodyCalf', 'reverseCrunch', 'sidePlank']),
  workout('free-upper', 'Upper body', 'A bit of everything above the waist', ['pikePushUp', 'doorRow', 'pushUp', 'handCurl', 'mountainClimber']),
  workout('free-lower', 'Lower body and core', 'Glutes, hamstrings, inner thighs, abs', ['bodySplit', 'slideCurl', 'sideLunge', 'bodyCalf', 'longCrunch', 'sidePlank']),
  workout('free-full', 'Full body', 'Everything in one workout', ['bodySplit', 'pushUp', 'doorRow', 'oneLegHinge', 'pikePushUp', 'bodyCalf', 'longCrunch']),
  workout('free-core', 'Core', 'Abs, sides and lower back', ['longCrunch', 'reverseCrunch', 'sidePlank', 'birdDog']),
  workout('free-arms', 'Arms and shoulders', 'Biceps, triceps, shoulders', ['pikePushUp', 'handCurl', 'closePushUp', 'reverseFly']),
]
// Weeks to start from: [days, what it is, Monday to Sunday].
export const WEEKS = [
  [2, 'Full body twice', ['full', 'rest', 'rest', 'full', 'rest', 'rest', 'rest']],
  [3, 'Full body each time', ['full', 'rest', 'full', 'rest', 'full', 'rest', 'rest']],
  [4, 'Upper and lower body in turn', ['upper', 'lower', 'rest', 'upper', 'legs', 'rest', 'rest']],
  [5, 'Two muscle groups a day', ['push', 'pull', 'rest', 'legs', 'upper', 'lower', 'rest']],
]
export const EQUIPMENT = { dumbbells: WORKOUTS, none: NO_EQUIPMENT }
const BUILT_IN = [...WORKOUTS, ...NO_EQUIPMENT]
// The matching workout for the equipment in use. Own workouts and rest days stay as they are.
export const matching = (id, equipment) => EQUIPMENT[equipment][BUILT_IN.findIndex((w) => w.id === id) % WORKOUTS.length]?.id ?? id

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const DEFAULT_REST = [2, 6] // Wednesday and Sunday
export const DEFAULT_KG = 10
export const PRESETS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30] // kilograms, one dumbbell
// The next weight up or down, out of the ones the person owns once they have said which.
export const heavier = (kg, owned = []) => (owned.length ? owned : PRESETS).find((p) => p > kg)
// A step up in weight that is more than most people can take at once.
export const bigStep = (from, to) => to > from * 1.25 && to - from > 2
export const lighter = (kg, owned = []) => (owned.length ? owned : PRESETS).findLast((p) => p < kg)

// Sets and reps for a different weight from the one they were written for. Reps fall as the weight
// rises, and a big jump also starts with fewer sets. A rule of thumb, not a strength test.
export function atWeight(ex, kg, from) {
  if (ex.load === 'body' || kg === from) return { sets: ex.sets, reps: ex.reps }
  const [low, high] = ex.reps, heavy = kg > from, timed = ex.unit === 'sec'
  const scale = (n) => { const x = n * (from / kg) ** 0.8; return timed ? Math.round(x / 5) * 5 : Math.round(x) }
  const floor = Math.min(low, timed ? 10 : 5), gap = timed ? 10 : 3
  const first = Math.max(floor, Math.min(scale(low), Math.max(low, timed ? 60 : 20)))
  const last = Math.max(first + gap, Math.min(scale(high), Math.max(high, timed ? 90 : 30)))
  const fewer = kg >= from * 2.5 ? 2 : kg >= from * 1.5 ? 1 : 0
  return { sets: Math.max(Math.min(ex.sets, 2), ex.sets - fewer), reps: [first, heavy ? Math.max(first, Math.min(last, high)) : last] }
}

export const EXERCISE_IDS = Object.keys(EXERCISES)
export const loadText = ({ load, kg }) => (load === 'pair' ? `2 × ${kg} kg` : load === 'single' ? `1 × ${kg} kg` : 'No weight')
const WARM = { push: 'Upper body', legs: 'Legs' }
export const WARM_CHOICES = Object.entries(WARM)

// Big lifts keep at least a minute, because very short rests cost reps.
const restFor = (rest, times) => (times === 1 ? rest : Math.max(times < 1 && rest > 60 ? 60 : 0, Math.round((rest * times) / 5) * 5))
export const STAGE_IDS = ['start', 'lose', 'hold', 'build', 'steady', 'train']
// How a stage of the personal plan changes the sets. The first weeks have two sets of everything. Building muscle
// adds one to the first two exercises of a workout after two weeks, once they are at their full number.
function stageSets(stage, sets, full, place) {
  if (stage?.id === 'start') return Math.min(sets, 2)
  return stage?.id === 'build' && stage.day >= 14 && place < 2 && sets >= full ? sets + 1 : sets
}

// The programme with the person's own changes on top: weights, exercises, workouts and week.
// `stage` is { id, day } from the personal plan, or nothing without one. `place` is where an exercise comes in its workout.
// `left` is how many good reps to leave undone. `tough` is true once they do the version in `harder`, see `tougher` in store.js.
export function library(data, stage) {
  const ready = EQUIPMENT[data.equipment], bare = data.equipment === 'none'
  const exercise = (id, onDay, place) => {
    const own = data.custom[id], base = own ?? EXERCISES[id]
    // `figure` is the 3D move shown; an own exercise may have none.
    if (!base) return undefined
    // A `small` move starts with a dumbbell of half the usual weight, when they own one.
    const kg = onDay ?? data.kg[id] ?? ((base.small && data.owned.findLast((p) => p <= data.dumbbell / 2)) || data.dumbbell), fit = atWeight(base, kg, base.madeFor ?? DEFAULT_KG), more = data.moreSets[id]
    // `fullSets` is what the exercise builds back up to, one set at a time.
    const usual = more?.kg === kg ? Math.max(fit.sets, Math.min(more.sets, base.sets)) : fit.sets, sets = stageSets(stage, usual, base.sets, place)
    return { id, figure: own ? own.figure : id, own: !!own, ...base, ...fit, rest: restFor(base.rest, data.restLength ?? 1), left: stage?.id === 'start' ? 4 : 2, tough: data.tougher?.[id] === (base.load === 'body' ? 0 : kg), usual: base.reps, kg, up: heavier(kg, data.owned), down: lighter(kg, data.owned), sure: data.owned.length > 0, sets, fullSets: stage?.id === 'start' ? sets : base.sets }
  }
  const build = (id) => {
    const base = BUILT_IN.find((w) => w.id === id), mine = data.workouts[id]
    if (!base && !mine) return undefined
    const ids = mine?.items ?? base.exercises.map((ex) => ex.id)
    return {
      id, own: !base, changed: !!mine, name: mine?.name ?? base.name, focus: base ? base.focus : 'Your own workout',
      warmup: (base ?? ready.find((w) => w.id === matching(mine.warm ?? 'push', data.equipment))).warmup.map((m) => (!bare && data.dumbbell >= 15 && WITH_DUMBBELL.includes(m.id) ? { ...m, tip: `${m.tip} Your dumbbell is heavy for a warm-up, so use a water bottle or empty hands.` } : m)),
      cool: (base ?? ready.find((w) => w.id === matching(mine.warm ?? 'push', data.equipment))).cool,
      exercises: ids.map((x, i) => exercise(x, undefined, i)).filter((ex) => ex && !ex.gone),
    }
  }
  const workouts = [...ready.map((w) => w.id), ...Object.keys(data.workouts).filter((id) => !BUILT_IN.some((w) => w.id === id) && !data.workouts[id].gone)].map(build)
  const training = DAYS.map((_, i) => i).filter((i) => !data.restDays.includes(i))
  const week = DAYS.map((_, i) => matching(data.week?.[i] ?? WORKOUTS[training.indexOf(i)]?.id ?? 'rest', data.equipment))
  const exercises = [...EXERCISE_IDS, ...Object.keys(data.custom).filter((id) => !data.custom[id].gone)].map((x) => exercise(x))
  return {
    exercise, workout: build, workouts, exercises,
    // What there is equipment for.
    possible: exercises.filter((ex) => !bare || ex.load === 'body'),
    // A removed workout leaves a rest day behind.
    week: week.map((id) => (workouts.some((w) => w.id === id) ? id : 'rest')),
  }
}
