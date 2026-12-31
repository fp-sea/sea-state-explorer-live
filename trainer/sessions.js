// The six rehearsal sessions: up the lee coast to Kohala, then across to southeast Maui, turning well short of Hāna, and back.
// Content is judgement, not evidence. The shape of the wind along the crossing follows the
// ʻAlenuihāhā briefing's satellite figures for Māhukona-Hāna: strongest soon after leaving Kohala, easing towards Hāna.
// Times are seconds from the start. sea: [time, wind kt, gust kt, shelter], joined smoothly; shelter (default 1, the open
// channel) scales the wind sea down in the lee and is a guess. cues: [time, plan key, what you hear].
// A fourth item on a cue sends a gust: [seconds after the prompt, size], where size 1 is the gust stated for that moment.
// Prompts are short and plain, and never say what to do. "My plan" (optional) holds the sailor's own answers.

export const SETTLE = 120, END = 720, ANSWER_AFTER = 45;

export const PLAN = [
  ["turn", "Limits for turning back"], ["time", "Latest time to turn for home"], ["reef", "When and how we reef"],
  ["clip", "When we clip in"], ["mob", "Someone overboard: first three steps"], ["call", "Who we call, and how"],
];

export const SESSIONS = [
  { id: 1, name: "Up the coast", sub: "Along the lee shore to Kohala", top: 18,
    sea: [[0, 12, 14, 0.4], [120, 12, 15, 0.4], [230, 16, 20, 0.7], [320, 12, 17, 0.4], [430, 15, 24, 0.4], [520, 12, 17, 0.4], [640, 18, 27, 0.5], [720, 14, 19, 0.4], [800, 12, 14, 0.4]],
    cues: [
      [130, null, "Leaving the harbor. Brief the crew."],
      [225, null, "Tide rips ahead, off the point. What do you do?"],
      [325, "clip", "Flat water, close to land. Who is clipped in?"],
      [430, null, "Gust off the land. What do you do?", [1, 1]],
      [530, null, "Nothing to do. Just listen."],
      [630, "turn", "At anchor in Kohala. What would stop you crossing?"],
    ] },
  { id: 2, name: "Into the channel", sub: "From the anchorage, past Upolu Point", top: 23,
    sea: [[0, 12, 14, 0.4], [120, 12, 16, 0.4], [230, 16, 21, 0.7], [380, 22, 27, 1], [600, 23, 28, 1], [720, 22, 27, 1], [800, 12, 14, 1]],
    cues: [
      [130, "time", "Leaving the anchorage. What time do you turn for home?"],
      [225, "clip", "Upolu Point abeam. First real seas. Check the crew."],
      [325, "reef", "Wind climbing. Do you reef yet?"],
      [430, "reef", "Reef now. Who does what?"],
      [530, null, "Nothing to do. Just listen."],
      [625, "turn", "Kohala is still close. Carry on or turn back?"],
    ] },
  { id: 3, name: "Outbound", sub: "Gusts, then easing towards Maui", top: 24,
    sea: [[0, 12, 14], [120, 21, 27], [215, 24, 31], [320, 20, 25], [420, 23, 30], [530, 19, 24], [640, 18, 24], [720, 16, 20], [800, 12, 14]],
    cues: [
      [130, null, "Past Upolu, wind on the starboard beam. Just listen."],
      [215, null, "Gust coming. What do you do?", [7, .75]],
      [310, null, "It passes. Ease your grip."],
      [405, null, "Another, stronger. Talk the crew through it.", [1, 1]],
      [505, null, "The autopilot has let go. First steps?"],
      [610, "time", "The wind is easing, but it will be back on the way home. When do you turn?"],
    ] },
  { id: 4, name: "Homeward", sub: "Wind building towards Upolu", top: 25,
    sea: [[0, 12, 14], [120, 15, 19], [240, 18, 23], [360, 20, 26], [480, 22, 28], [620, 25, 32], [720, 23, 29], [800, 12, 14]],
    cues: [
      [130, "time", "Turned for home, wind on the port side. Are you on time?"],
      [225, null, "Everyone is tired. Who rests, and when?"],
      [320, "reef", "Wind building again. Reef now or wait?"],
      [415, null, "Steep sea on the beam. What do you do?"],
      [520, "call", "Worse than forecast. Who do you call, and what do you say?"],
      [620, null, "Upolu in sight. The windiest hour. Gust on the port beam.", [4, 1]],
    ] },
  { id: 5, name: "Surprises", sub: "Random problems", top: 26, random: true,
    sea: [[0, 12, 14], [120, 19, 24], [260, 22, 29], [380, 20, 25], [500, 25, 32], [610, 22, 27], [680, 26, 33], [720, 23, 28], [800, 12, 14]],
    pool: [
      ["mob", "Someone is overboard. First three steps?"],
      [null, "The jib sheet has parted. What do you do?"],
      [null, "The wind is dying mid-channel. Does the plan change?"],
      [null, "Steep sea on the beam. What do you do?"],
      [null, "Big gust. What do you do?", [1, 1]],
      ["reef", "Next reef, now. Who does what?"],
      ["turn", "You have passed one of your limits. Which one, and what now?"],
      ["call", "You need help. Make the call."],
      ["clip", "Someone is going forward, not clipped in. What do you say?"],
      [null, "Nothing to do. Just listen."],
    ] },
  { id: 6, name: "Out and back", sub: "The whole crossing", top: 24,
    sea: [[0, 12, 14, 0.4], [120, 12, 15, 0.4], [225, 22, 28, 1], [330, 19, 24, 1], [420, 15, 18, 1], [520, 19, 24, 1], [620, 24, 31, 1], [720, 14, 19, 0.4], [800, 12, 14, 0.4]],
    cues: [
      [130, null, "Leaving the anchorage. Brief the crew."],
      [225, "reef", "Past Upolu. The wind is up. What do you do?"],
      [325, "turn", "Halfway. Check your limits."],
      [420, "time", "Across, off southeast Maui. Turn for home. Are you on time?"],
      [520, null, "Wind building again. How is the crew?"],
      [625, null, "Last hard stretch. Gust on the port beam.", [3, 1]],
    ] },
];

// The cue list for one run. Session 5 draws six different surprises at uneven times; the same seed gives the same run.
export function cuesFor(s, rand) {
  if (!s.random) return s.cues;
  const pool = s.pool.map((p) => [rand(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, 6);
  return pool.map(([k, ...rest], i) => [Math.round(135 + i * 95 + rand() * 30), k, ...rest]);
}
// The breath to follow while you settle: 6 a minute, in and out alike, no holds. up: 0..1 drives both the circle and the tone, so they can't drift apart.
// loud: 0..1 for the tone: comes in over the first breath, softest between breaths, gone before the session starts. The pitches are Steady's (../js/steady.js).
export const BREATH = 10, LOW = 330, HIGH = 495;
export function breathAt(t) {
  const p = (((t % BREATH) + BREATH) % BREATH) / BREATH, up = .5 - .5 * Math.cos(2 * Math.PI * p), on = t < 0 || t >= SETTLE ? 0 : Math.min(1, t / 6, (SETTLE - t) / 5);
  return { inn: p < .5, up, hz: LOW * (HIGH / LOW) ** up, loud: on * (.3 + .7 * up) };
}
// The gust sent by a prompt, at time t: { on, up, size } or null. on: 0..1, how far it has taken over from the random wind. up: 0..1, average wind to full gust.
// The wind first settles to its average for a few seconds, so the gust stands out. Then up in 4 s, held 16, gone after 14 more. Those times are judgement.
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function gustSent(cues, t) {
  for (const [at, , , g] of cues) { const s = g ? t - at - g[0] : -99; if (s > -8 && s < 42) return { on: ease((s + 8) / 4) * ease((42 - s) / 6), up: ease(s / 4) * ease((34 - s) / 14), size: g[1] }; }
  return null;
}
// Wind and gust at time t: smooth between the set points; eased down when the sailor asks (each step takes 4 kt off, never below 12).
export function windAt(s, t, easeKt = 0) {
  const K = s.sea; let i = 1; while (i < K.length - 1 && K[i][0] < t) i++;
  const [t0, a, g] = K[i - 1], [t1, b, h] = K[i], u = Math.min(Math.max((t - t0) / (t1 - t0), 0), 1), f = u * u * (3 - 2 * u);
  const sh = (K[i - 1][3] ?? 1) + ((K[i][3] ?? 1) - (K[i - 1][3] ?? 1)) * f, kt = a + (b - a) * f, gust = g + (h - g) * f, k2 = Math.max(12, kt - easeKt);
  return { kt: k2, gust: k2 * gust / kt, shelter: sh };
}
