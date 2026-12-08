// Session state and transitions. Pure reducers: each returns a new session.
import { evaluate, emptyAnswer, normaliseAnswer } from './evaluate.js';

function freshProgress(round) {
  return { completed: false, attempts: 0, hintTier: 0, assisted: false, lastGraded: null, answer: emptyAnswer(round), lastEvaluation: null };
}

/** The current round with its level's phase attached (and any content error). */
export function currentRound(session) {
  const level = session.levels.levels[session.levelIndex];
  const round = level?.rounds[session.roundIndex];
  if (!round) return null;
  const contentError = session.roundErrors[round.id] ?? null;
  return { ...round, phase: level.phase, levelId: level.id, contentError };
}

export function createSession(levels, validation = { errors: [] }) {
  const roundErrors = {};
  for (const e of validation.errors ?? []) {
    if (e.scope === 'round') (roundErrors[e.roundId] ??= []).push(e);
  }
  const progress = {};
  for (const level of levels.levels) {
    for (const round of level.rounds) {
      progress[round.id] = roundErrors[round.id] ? null : freshProgress({ ...round, phase: level.phase });
    }
  }
  return {
    levels,
    roundErrors,
    screen: 'title',
    stage: 'play',
    levelIndex: 0,
    roundIndex: 0,
    view: 'schematic',
    artAvailable: false,
    restartPending: false,
    previousScreen: null,
    progress,
  };
}

const withProgress = (s, id, patch) => ({ ...s, progress: { ...s.progress, [id]: { ...s.progress[id], ...patch } } });

/** Title → first briefing. */
export function start(session) {
  if (session.screen !== 'title') return session;
  return { ...session, screen: 'briefing', levelIndex: 0, roundIndex: 0 };
}

/** Briefing → first round of the level (Level 4 starts on the pre-failure view). */
export function beginLevel(session) {
  if (session.screen !== 'briefing') return session;
  return enterRound({ ...session, roundIndex: 0 });
}

function enterRound(session) {
  const round = currentRound(session);
  const stage = round.failure && !round.contentError ? 'prefall' : 'play';
  return { ...session, screen: 'round', stage };
}

/** Level 4: leave the pre-failure view (skip or continue). */
export function skipFall(session) {
  return session.stage === 'prefall' ? { ...session, stage: 'play' } : session;
}

/** Change one choice. change = { root } or { port, role }. Never submits. */
export function choose(session, change) {
  const round = currentRound(session);
  if (session.screen !== 'round' || session.stage !== 'play' || !round || round.contentError) return session;
  const p = session.progress[round.id];
  if (p.completed) return session;
  const answer = { root: p.answer.root, roles: { ...p.answer.roles } };
  if ('root' in change && !round.locked?.root) answer.root = change.root;
  if ('port' in change && change.port in answer.roles) answer.roles[change.port] = change.role ?? null;
  return withProgress(session, round.id, { answer });
}

/** Open help tier 1 (method), 2 (worked step) or 3 (worked solution). Never changes the answer. */
export function openHelp(session, tier) {
  const round = currentRound(session);
  if (!round || round.contentError) return session;
  const p = session.progress[round.id];
  if (p.completed) return session;
  const hintTier = Math.max(p.hintTier, tier);
  return withProgress(session, round.id, { hintTier, assisted: hintTier > 0 });
}

/** Submit the current answer. */
export function submit(session) {
  const round = currentRound(session);
  if (session.screen !== 'round' || session.stage !== 'play' || !round) return session;
  if (round.contentError) return session;
  const p = session.progress[round.id];
  if (p.completed) return session;
  const evaluation = evaluate(round, p.answer, p.lastGraded);
  if (evaluation.status === 'invalid-input') return withProgress(session, round.id, { lastEvaluation: evaluation });
  if (evaluation.repeated) return withProgress(session, round.id, { lastEvaluation: evaluation });
  const graded = { answer: normaliseAnswer(round, p.answer), evaluation };
  return withProgress(session, round.id, {
    attempts: p.attempts + 1,
    completed: evaluation.status === 'correct',
    lastGraded: graded,
    lastEvaluation: evaluation,
  });
}

/** Next: only after the round is solved. */
export function next(session) {
  const levels = session.levels.levels;
  if (session.screen === 'round') {
    const round = currentRound(session);
    if (!round || round.contentError || !session.progress[round.id].completed) return session;
    const lastLevel = session.levelIndex === levels.length - 1;
    if (session.roundIndex < levels[session.levelIndex].rounds.length - 1) {
      return enterRound({ ...session, roundIndex: session.roundIndex + 1 });
    }
    return { ...session, screen: lastLevel ? 'sessionSummary' : 'levelSummary' };
  }
  if (session.screen === 'levelSummary') {
    return { ...session, screen: 'briefing', levelIndex: session.levelIndex + 1, roundIndex: 0 };
  }
  return session;
}

export function requestRestart(session) {
  return { ...session, restartPending: true };
}

export function cancelRestart(session) {
  return { ...session, restartPending: false };
}

/** Clear every bit of progress and return to the first briefing (AC8). */
export function confirmRestart(session) {
  const fresh = createSession(session.levels, { errors: Object.values(session.roundErrors).flat() });
  return { ...fresh, screen: 'briefing', view: session.view, artAvailable: session.artAvailable };
}

export function setView(session, view) {
  if (view === 'illustrated' && !session.artAvailable) return { ...session, view: 'schematic' };
  return { ...session, view };
}

export function markArtAvailable(session) {
  return { ...session, artAvailable: true };
}

export function markArtUnavailable(session) {
  return { ...session, artAvailable: false, view: 'schematic' };
}

/** Rows for a level or session summary. */
export function summaryRows(session, levelIndex = null) {
  const levels = levelIndex === null ? session.levels.levels : [session.levels.levels[levelIndex]];
  return levels.flatMap((level) =>
    level.rounds.map((r) => {
      const p = session.progress[r.id];
      return { id: r.id, title: r.title, level: level.title, completed: !!p?.completed, attempts: p?.attempts ?? 0, assisted: !!p?.assisted };
    }),
  );
}
