// What to do instead of each exercise: [easier, harder, kinder to a sore joint], best choice first.
// Only moves there is equipment for are offered, see `swapsFor`.
import { musclesOf, peakOf } from './tension.js'

const SWAPS = {
  floorPress: [['kneePushUp', 'wallPushUp'], ['widePushUp', 'pushUp'], ['squeezePress', 'wallPushUp']],
  squeezePress: [['kneePushUp', 'wallPushUp'], ['floorPress', 'closePushUp'], ['floorPress', 'wallPushUp']],
  pushUp: [['kneePushUp', 'wallPushUp'], ['widePushUp', 'closePushUp'], ['floorPress', 'squeezePress', 'wallPushUp']],
  kneePushUp: [['wallPushUp'], ['pushUp', 'floorPress'], ['floorPress', 'wallPushUp']],
  wallPushUp: [[], ['kneePushUp', 'pushUp'], ['squeezePress']],
  widePushUp: [['kneePushUp', 'wallPushUp'], ['closePushUp'], ['floorPress', 'squeezePress', 'wallPushUp']],
  closePushUp: [['kneePushUp', 'overheadExtension', 'wallPushUp'], ['pikePushUp'], ['overheadExtension', 'squeezePress', 'wallPushUp']],
  shoulderPress: [['kneePushUp', 'wallPushUp'], ['pikePushUp'], ['squeezePress', 'reverseFly', 'wallPushUp']],
  pikePushUp: [['shoulderPress', 'kneePushUp', 'wallPushUp'], ['closePushUp'], ['reverseFly', 'wallPushUp']],
  lateralRaise: [['reverseFly'], ['shoulderPress', 'pikePushUp'], ['reverseFly', 'proneRow']],
  overheadExtension: [['kneePushUp', 'wallPushUp'], ['closePushUp'], ['closePushUp', 'kneePushUp', 'wallPushUp']],
  oneArmRow: [['doorRow', 'proneRow'], ['bentRow'], ['doorRow', 'proneRow']],
  bentRow: [['oneArmRow', 'doorRow'], [], ['oneArmRow', 'doorRow', 'proneRow']],
  doorRow: [['proneRow', 'reverseFly', 'snowAngel'], ['oneArmRow', 'bentRow'], ['proneRow', 'reverseFly', 'birdDog']],
  proneRow: [['reverseFly', 'birdDog'], ['doorRow', 'snowAngel'], ['doorRow', 'reverseFly', 'birdDog']],
  pullover: [['proneRow', 'doorRow'], ['bentRow', 'oneArmRow'], ['oneArmRow', 'doorRow']],
  reverseFly: [['proneRow', 'birdDog'], ['snowAngel', 'bentRow'], ['doorRow', 'proneRow', 'birdDog']],
  snowAngel: [['reverseFly', 'proneRow'], ['doorRow', 'bentRow'], ['doorRow', 'reverseFly']],
  curl: [['handCurl'], ['hammerCurl'], ['hammerCurl', 'handCurl']],
  hammerCurl: [['handCurl'], ['curl'], ['curl', 'handCurl']],
  handCurl: [['doorRow'], ['curl', 'hammerCurl'], ['doorRow', 'hammerCurl']],
  gobletSquat: [['bodySquat', 'wallSit'], ['frontSquat', 'splitSquat'], ['hipThrust', 'bodyBridge', 'gluteBridge']],
  frontSquat: [['gobletSquat', 'bodySquat'], ['splitSquat', 'reverseLunge'], ['hipThrust', 'bodyBridge', 'gluteBridge']],
  sumoSquat: [['bodySquat', 'wallSit'], ['frontSquat', 'splitSquat'], ['hipThrust', 'bodyBridge', 'gluteBridge']],
  bodySquat: [['wallSit', 'gluteBridge'], ['gobletSquat', 'bodyLunge', 'bodySplit'], ['gluteBridge', 'bodyBridge']],
  wallSit: [['gluteBridge'], ['bodySquat', 'bodySplit'], ['gluteBridge', 'bodyBridge']],
  reverseLunge: [['bodySplit', 'bodySquat'], ['splitSquat'], ['hipThrust', 'bodyBridge', 'gluteBridge']],
  splitSquat: [['bodySplit', 'gobletSquat', 'bodySquat'], ['reverseLunge'], ['hipThrust', 'bodyBridge', 'gluteBridge']],
  bodyLunge: [['bodySplit', 'bodySquat'], ['reverseLunge', 'splitSquat'], ['bodyBridge', 'gluteBridge']],
  bodySplit: [['bodySquat', 'wallSit'], ['bodyLunge', 'splitSquat'], ['bodyBridge', 'gluteBridge']],
  rdl: [['hipThrust', 'gluteBridge'], ['oneLegHinge'], ['hipThrust', 'bodyBridge', 'gluteBridge']],
  oneLegHinge: [['bodyBridge', 'gluteBridge'], ['rdl'], ['bodyBridge', 'gluteBridge']],
  hipThrust: [['bodyBridge', 'gluteBridge'], ['rdl', 'oneLegHinge'], ['gluteBridge']],
  bodyBridge: [['gluteBridge'], ['hipThrust', 'oneLegHinge'], ['gluteBridge']],
  gluteBridge: [[], ['bodyBridge', 'hipThrust'], ['birdDog']],
  weightCalf: [['bodyCalf', 'calfRaise'], [], ['gluteBridge']],
  calfRaise: [[], ['weightCalf', 'bodyCalf'], ['gluteBridge']],
  bodyCalf: [['calfRaise'], ['weightCalf'], ['gluteBridge']],
  weightCrunch: [['crunch', 'deadBug'], ['longCrunch', 'plankReach'], ['deadBug', 'birdDog']],
  longCrunch: [['crunch', 'deadBug'], ['weightCrunch', 'plankReach'], ['deadBug', 'birdDog']],
  crunch: [['deadBug'], ['weightCrunch', 'longCrunch'], ['deadBug', 'birdDog']],
  reverseCrunch: [['crunch', 'deadBug'], ['plankReach', 'mountainClimber'], ['deadBug', 'birdDog']],
  slideCurl: [['bodyBridge', 'gluteBridge'], ['oneLegHinge', 'rdl'], ['hipThrust', 'gluteBridge']],
  sideLunge: [['sumoSquat', 'bodySquat'], ['splitSquat', 'bodyLunge'], ['bodyBridge', 'gluteBridge']],
  plank: [['deadBug', 'birdDog'], ['reverseCrunch', 'plankReach'], ['deadBug', 'birdDog']],
  sidePlank: [['deadBug', 'birdDog'], ['plankReach'], ['deadBug', 'birdDog']],
  plankReach: [['plank', 'birdDog'], ['mountainClimber'], ['deadBug', 'birdDog']],
  mountainClimber: [['plank', 'deadBug'], ['plankReach'], ['deadBug', 'birdDog']],
  deadBug: [['birdDog'], ['reverseCrunch', 'plank'], ['birdDog']],
  birdDog: [['gluteBridge'], ['superman', 'plankReach'], ['deadBug', 'gluteBridge']],
  superman: [['birdDog'], ['snowAngel', 'proneRow'], ['birdDog', 'gluteBridge']],
}
// Which moves load a joint the most. A sore one sets these aside. A rule of thumb, not a diagnosis.
const LOADS = {
  shoulder: ['Shoulder', ['shoulderPress', 'lateralRaise', 'pikePushUp', 'pushUp', 'widePushUp', 'closePushUp', 'overheadExtension', 'pullover', 'snowAngel', 'plankReach', 'mountainClimber', 'sidePlank', 'longCrunch']],
  elbow: ['Elbow or wrist', ['pushUp', 'widePushUp', 'closePushUp', 'pikePushUp', 'kneePushUp', 'overheadExtension', 'curl', 'handCurl', 'plankReach', 'mountainClimber', 'birdDog']],
  back: ['Lower back', ['rdl', 'bentRow', 'oneLegHinge', 'superman', 'reverseFly', 'gobletSquat', 'frontSquat', 'sumoSquat', 'crunch', 'weightCrunch', 'longCrunch', 'reverseCrunch']],
  hip: ['Hip', ['sideLunge', 'sumoSquat', 'splitSquat', 'bodySplit', 'reverseLunge', 'bodyLunge', 'mountainClimber']],
  knee: ['Knee', ['gobletSquat', 'frontSquat', 'sumoSquat', 'bodySquat', 'wallSit', 'reverseLunge', 'splitSquat', 'bodyLunge', 'bodySplit', 'sideLunge', 'kneePushUp']],
  ankle: ['Ankle', ['calfRaise', 'weightCalf', 'bodyCalf', 'reverseLunge', 'splitSquat', 'bodyLunge', 'bodySplit', 'sideLunge']],
}
export const JOINTS = Object.entries(LOADS).map(([id, [name]]) => [id, name])
export const loadsAny = (figure, joints) => joints.some((j) => LOADS[j]?.[1].includes(figure))

export const REASONS = [['hard', 'Too hard'], ['easy', 'Too easy'], ['hurts', 'It hurts']]

// The moves to offer instead of `ex`, leaving out `taken` ones that are already in the workout and any that load a `sore` joint.
export function swapsFor(lib, ex, reason, taken = [], sore = []) {
  const ids = SWAPS[ex.figure]?.[REASONS.findIndex(([id]) => id === reason)] ?? [] // an own exercise without a figure has none
  return ids.filter((id) => !taken.includes(id) && !loadsAny(id, sore)).map((id) => lib.exercise(id)).filter((x) => x && lib.possible.some((p) => p.id === x.id))
}
export { SWAPS }
export const mainMuscles = (figure) => { const all = musclesOf(figure), main = all.filter((m) => peakOf(figure, m) >= 0.8); return main.length ? main : all.slice(0, 1) }
