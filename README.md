# Workout session

A five-day home workout plan for two dumbbells or no equipment at all, with 3D figures showing how to do each exercise.

- A warm-up and five exercises for each training day. Choose the workout for each day, change what is in it, or add your own
- 3D figures that show which muscles are under tension at each moment (estimates, not measurements)
- Set and weight logging, a rest timer, a countdown for timed steps, and advice on when to add weight
- Dumbbell presets from 2 to 30 kg. Sets and reps adjust to the weight you pick
- Progress: a weekly body map, records, charts, body measurements and photos
- Reminders through a calendar file
- Your log stays in your browser. Export and restore a backup, or turn on sync below. Photos never leave the device

## Run it

```
npm install
npm start
```

Then open http://localhost:5173.

## Sync between devices (optional)

1. Create a project at [supabase.com](https://supabase.com) and run `supabase/setup.sql` in its SQL editor
2. Under Authentication, URL Configuration, set the Site URL to where the app is hosted
3. Put the project URL and publishable key in `src/cloud-config.js`. Never use the secret key

Then sign in from History with an emailed link.

## Change the plan

- `src/plan.js`: exercises, sets, reps and warm-ups
- `src/forms.js`: technique tips
- `src/poses.js`: 3D positions
- `src/tension.js`: how hard each muscle works through a move
- `src/body.js`, `src/body.bin`: the 3D person, built by `tools/build-body.mjs` from the CC0 [MakeHuman](https://github.com/makehumancommunity/makehuman) body

The exercises follow common technique but have not been reviewed by a trainer. Stop if something hurts.
