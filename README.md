# Workout session

A five-day home workout plan for two 10 kg dumbbells, with 3D figures showing how to do each exercise.

- A warm-up and five exercises for each training day, with two rest days you can move
- Set logging, a rest timer, and a prompt to make an exercise harder when you are ready
- Your log stays in your browser. Export and restore a backup to move it between devices

## Run it

```
npm install
npm start
```

Then open http://localhost:5173.

## Change the plan

- `src/plan.js`: exercises, sets, reps and warm-ups
- `src/forms.js`: technique tips
- `src/poses.js`: 3D positions
- `src/body.js`, `src/body.bin`: the 3D person, built by `tools/build-body.mjs` from the CC0 [MakeHuman](https://github.com/makehumancommunity/makehuman) body

The exercises follow common technique but have not been reviewed by a trainer. Stop if something hurts.
