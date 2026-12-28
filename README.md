# Workout session

A five-day home workout plan for two dumbbells or no equipment at all, with 3D figures showing how to do each exercise.

- A warm-up and five to seven exercises for each training day. Choose the workout for each day, change what is in it, or add your own
- 3D figures that show which muscles are under tension at each moment (estimates, not measurements)
- A guided mode that walks through the warm-up, sets and rests one screen at a time
- Each workout sets its reps and sets from the ones before and from how they felt: easy, just right or hard
- Only suggests dumbbells you own, offers a missed workout the next day, and starts lighter after a break
- Easy weeks after steady training, gentler exercises for a sore joint, stretches, a voice coach and a protein check
- Pairs exercises that use different muscles to save time, and counts cardio minutes towards 150 a week
- Swaps when an exercise is too hard, too easy or hurts, and 15, 30 or 45 minute versions of each workout
- A weekly summary with new bests, missed muscles and what to aim for next
- Installs like an app and works without internet after the first visit
- Set and weight logging, a rest timer, a countdown for timed steps, and advice on when to add weight
- Dumbbell presets from 2 to 30 kg. Sets and reps adjust to the weight you pick
- Progress: a weekly body map, records, charts, body measurements and photos
- An optional personal plan: enter your height and weight and it works in stages (learn the moves, lose fat, hold, build muscle), asks for new measurements, and moves you on when you are ready. The guidance it follows is listed in the app and in `src/coach.js`
- The figure takes the shape of your measurements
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

Then sign in from Settings with an emailed link.

## Change the plan

- `src/plan.js`: exercises, sets, reps and warm-ups
- `src/forms.js`: technique tips
- `src/poses.js`: 3D positions
- `src/swaps.js`: what to offer instead of each exercise
- `src/pairs.js`: which exercises can be paired
- `src/coach.js`: the personal plan and its limits
- `src/tension.js`: how hard each muscle works through a move
- `src/body.js`, `src/body.bin`: the 3D person, built by `tools/build-body.mjs`. Adapted from [human-muscle-rig](https://github.com/robin38n/human-muscle-rig) © 2026 Robin Neubauer, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), itself adapted from [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/) © The Database Center for Life Science, CC BY 4.0

The exercises follow common technique but have not been reviewed by a trainer. Stop if something hurts. The personal plan is general advice for healthy adults, not medical care.
