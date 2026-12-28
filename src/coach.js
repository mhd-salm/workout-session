// A step-by-step plan from a person's measurements. The app works fully without it.
// Every number here comes from published guidance, listed in SOURCES. It is general advice, not medical care.
import { measuresAt } from './shape.js'
import { trainedDays } from './stats.js'
import { dateKey, fromKey } from './store.js'

export const SOURCES = [
  ['Training: ACSM position stand, 2026', 'https://pubmed.ncbi.nlm.nih.gov/?term=10.1249%2FMSS.0000000000003897'],
  ['Healthy weight and waist: NICE guideline NG246', 'https://www.nice.org.uk/guidance/ng246/chapter/identifying-and-assessing-overweight-obesity-and-central-adiposity'],
  ['Pace of weight loss: NHS', 'https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/tips-to-help-you-lose-weight/'],
  ['Slower loss keeps more muscle: Garthe, 2011', 'https://pubmed.ncbi.nlm.nih.gov/21558571/'],
  ['Big calorie cuts limit muscle: Murphy and Koehler, 2022', 'https://pubmed.ncbi.nlm.nih.gov/34623696/'],
  ['Pace of muscle gain: Iraki, 2019', 'https://pubmed.ncbi.nlm.nih.gov/31247944/'],
  ['Protein: Morton, 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'],
  ['Adding reps works as well as adding weight: Plotkin, 2022', 'https://pubmed.ncbi.nlm.nih.gov/36199287/'],
  ['Walking and cardio: Jayedi, 2024', 'https://pubmed.ncbi.nlm.nih.gov/39724371/'],
  ['150 minutes of activity a week, and balance after 65: WHO, 2020', 'https://bjsm.bmj.com/content/54/24/1451'],
  ['Cardio does not stop muscle growth: Schumann, 2021', 'https://link.springer.com/article/10.1007/s40279-021-01587-7'],
  ['Pairing exercises saves time: Zhang, 2025', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12011898/'],
  ['Weighing yourself: Zheng, 2015', 'https://pubmed.ncbi.nlm.nih.gov/26293454/'],
]
export const GOALS = { auto: 'Decide for me', lose: 'Lose fat', build: 'Build muscle', steady: 'Keep my weight, get stronger' }

// rate: healthy weekly change in weight, in percent. walk: minutes a week to work up to.
export const STAGES = {
  start: { name: 'Learn the moves', why: 'Two weeks of fewer sets, so your joints and technique catch up first.', rate: [-1, 0.5], walk: 60 },
  lose: { name: 'Lose fat, keep muscle', why: 'Lift as hard as before while your weight comes down slowly. That tells your body to keep its muscle.', rate: [-1, -0.4], walk: 150 },
  hold: { name: 'Hold steady', why: 'Four weeks at the same weight, so the change lasts and your energy comes back.', rate: [-0.25, 0.25], walk: 120 },
  build: { name: 'Build muscle', why: 'Eat a little more and add sets. Your weight should creep up slowly, so most of it can be muscle.', rate: [0.1, 0.5], walk: 90 },
  steady: { name: 'Get stronger at this weight', why: 'Your weight stays about the same while you build muscle and trim your waist.', rate: [-0.4, 0.2], walk: 150 },
  train: { name: 'Train and get stronger', why: 'Follow the workouts and add reps or weight as they get easier.', rate: null, walk: 150 },
}
const DAY = 864e5
const round = (x) => Math.round(x * 10) / 10
const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / DAY)

// Where someone stands now. Asian, Middle Eastern, Black African and African-Caribbean backgrounds use lower limits.
export function assess(m, { age, lower }) {
  const adult = age !== 'under18'
  const h = m.height / 100, bmi = m.weight / h ** 2, over = lower ? 23 : 25, obese = lower ? 27.5 : 30
  const ratio = m.waist ? m.waist / m.height : null
  // Fat loss ends 5% inside the healthy range (`goal`), which leaves room to build muscle afterwards.
  // BMI cannot tell muscle from fat. A slim waist just over the line points to muscle.
  const muscular = bmi >= over && bmi < obese && ratio !== null && ratio < 0.5
  const level = bmi < 18.5 ? 'under' : bmi >= obese ? 'obese' : bmi >= over && !muscular ? 'over' : 'healthy'
  const top = Math.floor((over - 0.1) * h * h * 2) / 2, low = Math.ceil(18.5 * h * h * 2) / 2
  return { bmi: round(bmi), level, goal: round(top * 0.95), muscular, ratio, waistHigh: ratio !== null && ratio >= 0.5, range: [low, top], over, adult, ask: adult && (level === 'under' || bmi >= (lower ? 37.5 : 40) || (age === 'over64' && level !== 'healthy')) }
}
export const verdict = (a) => !a.adult ? 'Weight targets are made for adults, so your plan is only about training.'
  : a.level === 'under' ? 'You are under the healthy weight range for your height. The plan is to gain slowly, with as much muscle as possible.'
  : a.level === 'obese' ? 'You are well above the healthy weight range for your height. Losing some of it is the best first step for your health.'
  : a.level === 'over' ? 'You are a bit above the healthy weight range for your height.'
  : a.muscular ? 'Your weight is high for your height, but your waist is slim, so it is probably muscle. You have no need to lose weight.'
  : a.waistHigh ? 'Your weight is in the healthy range, but your waist is more than half your height. Trimming it is good for your health.'
  : 'You are in the healthy weight range for your height.'

const mainStage = (a, goal) => {
  if (!a.adult) return 'train'
  if (a.level === 'under') return 'build'
  const heavy = a.level === 'over' || a.level === 'obese'
  if (goal === 'steady' || (goal === 'build' && heavy)) return 'steady'
  if (goal === 'build') return 'build'
  // Nobody already at a healthy weight is told to lose more.
  return heavy ? 'lose' : goal === 'lose' || a.waistHigh ? 'steady' : 'build'
}
// The steps still to come after one stage.
const after = (stage, a, goal) => (stage === 'start' ? mainStage(a, goal) : stage === 'lose' || stage === 'build' ? 'hold' : stage === 'hold' || stage === 'steady' ? mainStage(a, goal) : null)

const weighed = (data) => Object.keys(data.body).filter((k) => data.body[k].weight > 0).sort()
// The average of the last week, because one morning can be a kilo off.
export function weightNow(data) {
  const keys = weighed(data), last = keys.at(-1)
  if (!last) return null
  const near = keys.filter((k) => daysBetween(k, last) < 7)
  return round(near.reduce((s, k) => s + data.body[k].weight, 0) / near.length)
}
// Percent a week over the last month of this stage, from the best straight line through the weigh-ins.
function trend(data, from) {
  const keys = weighed(data), last = keys.at(-1), use = keys.filter((k) => k >= from && daysBetween(k, last) <= 28)
  if (use.length < 2 || daysBetween(use[0], last) < 10) return null
  const x = use.map((k) => daysBetween(use[0], k)), y = use.map((k) => data.body[k].weight), mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, mx = mean(x), my = mean(y)
  const slope = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0)
  return (slope * 7 * 100) / my
}

export function startPlan(data, answers, today = dateKey(new Date())) {
  const a = assess({ ...measuresAt(data.body), weight: weightNow(data) }, answers), month = dateKey(new Date(fromKey(today) - 28 * DAY))
  // Someone already training skips the easy start.
  const trained = trainedDays(data).filter((k) => k >= month).length >= 8, id = trained ? mainStage(a, answers.goal) : 'start', old = data.plan?.stages ?? []
  // New answers that lead to the same stage keep its dates.
  return { ...answers, stages: old.at(-1)?.id === id ? old : [...old.filter((s) => s.from < today), { id, from: today, weight: weightNow(data) }] }
}
export const nextStage = (data, id, today = dateKey(new Date())) => ({ ...data.plan, stages: [...data.plan.stages.filter((s) => s.from < today), { id, from: today, weight: weightNow(data) }] })

// Everything the screens show about the plan, or null without one.
export function coach(data, today = dateKey(new Date())) {
  const plan = data.plan, m = measuresAt(data.body)
  if (!plan || !m.height || !m.weight) return null
  const a = assess({ ...m, weight: weightNow(data) }, plan), now = plan.stages.at(-1), stage = STAGES[now.id], weight = weightNow(data)
  const day = Math.max(0, daysBetween(now.from, today)), week = Math.floor(day / 7) + 1
  const done = trainedDays(data).filter((k) => k >= now.from && k <= today).length
  const rate = a.adult && stage.rate ? trend(data, now.from) : null
  const last = weighed(data).at(-1), sinceWeighed = daysBetween(last, today), trainedSince = trainedDays(data).filter((k) => k > last && k <= today).length
  const waistKey = Object.keys(data.body).filter((k) => data.body[k].waist > 0).sort().at(-1)

  // Fat loss goes in steps of 5%, because that much already helps your health.
  let milestone = null
  if (now.id === 'lose') {
    const step = (kg) => Math.max(a.goal, round(kg * 0.95))
    milestone = step(now.weight)
    while (weight <= milestone && milestone > a.goal) milestone = step(milestone)
  }
  const weeksLeft = milestone && weight > milestone ? Math.ceil((weight - milestone) / (weight * 0.007)) : null
  let ready = false
  if (now.id === 'start') ready = day >= 14 && done >= 6
  if (now.id === 'lose') ready = weight <= a.goal || a.muscular || a.level === 'under'
  if (now.id === 'hold') ready = day >= 28
  if (now.id === 'build') ready = day >= 112 || (day >= 28 && a.level !== 'under' && (a.waistHigh || (weight > a.range[1] * 1.02 && !a.muscular)))
  if (now.id === 'steady') ready = day >= 28
  const next = after(now.id, a, plan.goal)

  const path = [...plan.stages.map((s, i) => ({ id: s.id, state: i === plan.stages.length - 1 ? 'now' : 'done' }))].slice(-3)
  for (let id = next; id && path.filter((p) => p.state === 'next').length < 3; id = id === 'lose' || id === 'build' ? 'hold' : id === 'hold' || (id === 'steady' && plan.goal === 'auto') ? 'build' : null) path.push({ id, state: 'next' })

  return {
    a, ...stage, stage: now.id, from: now.from, week, done, weight, startWeight: now.weight, rate, milestone, weeksLeft, path, ready: ready && next !== now.id ? next : null,
    // Weight every week. The tape measure only every four, because it changes slowly.
    due: a.adult && sinceWeighed >= 7, sinceWeighed, trainedSince, tapeDue: a.adult && (!waistKey || daysBetween(waistKey, today) >= 28),
    advice: advise({ id: now.id, stage, rate, done, day, a, data, now }), food: food(now.id, a, weight), walk: a.adult || now.id === 'start' ? walkTarget(stage, week) : walkTarget({ walk: YOUNG }, week),
  }
}

function advise({ id, stage, rate, done, day, a, data, now }) {
  if (id === 'start') return 'Stop every set while you could still do about 4 more good reps. Learn the moves first.'
  if (id === 'train') return 'Stop each set when you could do 2 or 3 more good reps. Add reps, then weight.'
  if (rate === null) return 'Weigh yourself once a week in the morning, before eating. After about two weeks you will see here if your pace is right.'
  const perWeek = done / Math.max(1, day / 7), [low, high] = stage.rate
  const first = data.body[Object.keys(data.body).sort().find((k) => k >= now.from && data.body[k].waist)]?.waist, latest = measuresAt(data.body).waist
  if (id === 'lose') {
    if (rate < low - 0.1) return 'You are losing faster than 1% a week, which can cost you muscle. Eat a little more, about 200 calories a day.'
    if (rate <= high) return 'Your pace is right. Keep doing what you are doing.'
    if (first && latest <= first - 1.5) return 'Your weight is slow to move, but your waist is smaller. That is fat going, so stay with it.'
    if (day >= 84) return 'Your weight has not moved for a while. A doctor or dietitian can help you find out why.'
    return perWeek < 3 ? 'Your weight is not moving yet. Get back to at least 3 workouts a week first, and walk a little more.' : 'Your weight is not moving yet. Eat about 200 calories less a day, or walk 10 minutes more.'
  }
  if (id === 'build') {
    if (rate > high + 0.1) return 'You are gaining quickly, so more of it may be fat. Eat about 200 calories less a day.'
    if (rate >= low) return 'Your pace is right. Keep adding reps or weight.'
    return `Your weight is not going up yet. Eat about 200 calories more a day${a.level === 'under' ? ', and see a doctor if it stays this low' : ''}.`
  }
  return rate < low ? 'Your weight is dropping. Eat a little more to hold it.' : rate > high ? 'Your weight is creeping up. Eat a little less to hold it.' : 'Your weight is steady, just as planned. Put your effort into the workouts.'
}

function food(id, a, weight) {
  if (!a.adult) return null
  // Above the healthy range, protein goes by a healthy weight for the height.
  const base = Math.min(weight, a.range[1]), grams = (x) => Math.round((base * x) / 5) * 5
  const eat = { lose: 'Eat about 300 to 500 calories a day less than you need to stay the same.', build: 'Eat about 200 to 300 calories a day more than you need to stay the same.' }[id] ?? 'Eat about as much as you do now.'
  return `${eat} Aim for ${grams(1.2)} to ${grams(1.6)} g of protein a day, spread over your meals.`
}
// Grams of protein a day as [low, high], or null when there is no plan to go by.
export function proteinFor(data, today) {
  const c = coach(data, today)
  return c?.a.adult ? [1.2, 1.6].map((x) => Math.round((Math.min(c.weight, c.a.range[1]) * x) / 5) * 5) : null
}
const walkTarget = (stage, week) => Math.min(stage.walk, 60 + 30 * (week - 1))
// Children and teenagers need an hour a day, which adds up to more than adults (WHO, 2020).
const YOUNG = 420
// The stage on one day and how long it had been going, which `library` uses to set the sets.
export function stageOn(plan, day) {
  const s = plan?.stages.findLast((x) => x.from <= day)
  return s ? { id: s.id, day: daysBetween(s.from, day) } : null
}
// Changes in a check-in, compared with the last time each thing was measured.
export function changesSince(body, day) {
  return ['weight', 'waist', 'chest', 'arm', 'thigh'].filter((m) => body[day]?.[m]).flatMap((m) => {
    const before = Object.keys(body).filter((k) => k < day && body[k][m]).sort().at(-1)
    return before ? [{ m, by: round(body[day][m] - body[before][m]), since: before }] : []
  })
}
