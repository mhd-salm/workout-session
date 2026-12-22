// The whole programme. Edit this file to change exercises, sets or rep ranges.
//
// load:   'pair' = both dumbbells, 'single' = one dumbbell, 'body' = no weight
// reps:   [low, high]. Start near low; once every set reaches high, use `harder`.
// unit:   'reps' (default) or 'sec' for timed holds
// side:   true when the count is for each arm or leg
// rest:   seconds between sets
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
  reverseFly: { name: 'Bent-over T raise', load: 'body', sets: 3, reps: [12, 25], rest: 45, harder: 'Hold a filled water bottle in each hand.' },
  curl: { name: 'Biceps curl', load: 'pair', sets: 3, reps: [8, 15], rest: 60, harder: 'Take 4 seconds to lower each rep.' },

  gobletSquat: { name: 'Goblet squat', load: 'single', sets: 4, reps: [12, 25], rest: 75, harder: 'Hold both dumbbells at your shoulders and pause at the bottom.' },
  rdl: { name: 'Romanian deadlift', load: 'pair', sets: 4, reps: [12, 20], rest: 75, harder: 'Put most of your weight on one leg, using the back foot for balance.' },
  reverseLunge: { name: 'Reverse lunge', load: 'pair', side: true, sets: 3, reps: [8, 15], rest: 75, harder: 'Stand your front foot on a low step.' },
  calfRaise: { name: 'Calf raise', load: 'pair', sets: 3, reps: [15, 30], rest: 45, harder: 'Do them one leg at a time, holding one dumbbell.' },
  plank: { name: 'Plank', load: 'body', unit: 'sec', sets: 3, reps: [30, 60], rest: 45, harder: 'Lift one foot, and switch halfway.' },

  hammerCurl: { name: 'Hammer curl', load: 'pair', sets: 3, reps: [8, 15], rest: 60, harder: 'Pause for 2 seconds halfway up.' },
  closePushUp: { name: 'Close-grip push-up', load: 'body', sets: 3, reps: [6, 15], rest: 60, harder: 'Take 4 seconds to lower each rep.' },

  splitSquat: { name: 'Bulgarian split squat', load: 'pair', side: true, sets: 3, reps: [8, 15], rest: 90, harder: 'Pause for 2 seconds at the bottom.' },
  hipThrust: { name: 'One-leg glute bridge', load: 'single', side: true, sets: 3, reps: [10, 20], rest: 60, harder: 'Hold the top for 3 seconds.' },
  sumoSquat: { name: 'Sumo squat', load: 'single', sets: 3, reps: [15, 25], rest: 60, harder: 'Take 4 seconds to lower each rep.' },
  deadBug: { name: 'Dead bug', load: 'body', side: true, sets: 3, reps: [8, 15], rest: 45, harder: 'Hold each rep at the bottom for 3 seconds.' },
  sidePlank: { name: 'Side plank', load: 'body', unit: 'sec', side: true, sets: 2, reps: [20, 45], rest: 45, harder: 'Raise your top leg.' },
}

// About 5 minutes before each workout: raise your heart rate, loosen the joints
// you will use, then one easy set. Each move has a 3D pose of the same id.
const MOVES = {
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
const WARMUPS = {
  push: [['march', '60 sec'], ['armCircles', '10 forward, 10 back'], ['bladeSqueeze', '15'], ['wallPushUp', '12'], ['easyFloorPress', '10 slow']],
  pull: [['march', '60 sec'], ['catCow', '10'], ['armCircles', '10 forward, 10 back'], ['hipHinge', '10'], ['easyRow', '10 slow']],
  legs: [['march', '60 sec'], ['hipCircles', '10 each way'], ['legSwing', '10 each leg'], ['ankleRock', '10 each side'], ['easySquat', '12 slow']],
  upper: [['march', '60 sec'], ['armCircles', '10 forward, 10 back'], ['catCow', '10'], ['wallPushUp', '12'], ['easyPress', '10 slow']],
  lower: [['march', '60 sec'], ['hipCircles', '10 each way'], ['legSwing', '10 each leg'], ['gluteBridge', '12'], ['easySplitSquat', '8 each side']],
}

const workout = (id, name, focus, ids) => ({
  id, name, focus, warmup: WARMUPS[id].map(([move, amount]) => ({ id: move, name: MOVES[move][0], tip: MOVES[move][1], amount })), exercises: ids.map((x) => ({ id: x, ...EXERCISES[x] })),
})

// Done in this order across your training days.
export const WORKOUTS = [
  workout('push', 'Push', 'Chest, shoulders, triceps', ['floorPress', 'shoulderPress', 'pushUp', 'squeezePress', 'overheadExtension']),
  workout('pull', 'Pull', 'Back, rear shoulders, biceps', ['oneArmRow', 'bentRow', 'pullover', 'reverseFly', 'curl']),
  workout('legs', 'Legs and core', 'Thighs, hamstrings, calves, abs', ['gobletSquat', 'rdl', 'reverseLunge', 'calfRaise', 'plank']),
  workout('upper', 'Upper body', 'A bit of everything above the waist', ['shoulderPress', 'oneArmRow', 'floorPress', 'hammerCurl', 'closePushUp']),
  workout('lower', 'Lower body and core', 'One leg at a time, glutes, abs', ['splitSquat', 'hipThrust', 'sumoSquat', 'deadBug', 'sidePlank']),
]

export const findWorkout = (id) => WORKOUTS.find((w) => w.id === id)
export const findExercise = (id) => EXERCISES[id]

export const LOADS = { pair: '2 × 10 kg', single: '1 × 10 kg', body: 'No weight' }

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const DEFAULT_REST = [2, 6] // Wednesday and Sunday

// Which workout falls on a weekday (0 = Monday), or null on a rest day.
export function workoutForDay(day, restDays) {
  if (restDays.includes(day)) return null
  const training = DAYS.map((_, i) => i).filter((i) => !restDays.includes(i))
  return WORKOUTS[training.indexOf(day)].id
}
