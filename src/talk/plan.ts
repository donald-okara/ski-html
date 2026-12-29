import type { ParsedDeck } from '../format';

/**
 * When each step should start, in milliseconds, with the end of the talk last.
 * Scenes that name a time keep it. The rest share what is left equally.
 */
export const planSteps = (deck: ParsedDeck, total: number): number[] => {
  const asked = deck.scenes.map((scene) => (scene.time === undefined ? undefined : scene.time * 1000));
  const named = asked.reduce<number>((sum, time) => sum + (time ?? 0), 0);
  const sharing = asked.filter((time) => time === undefined).length;
  const squeeze = named > total ? total / named : 1;
  const share = sharing ? Math.max(0, total - named) / sharing : 0;
  const starts = [0];
  deck.scenes.forEach((scene, i) => {
    const time = asked[i] === undefined ? share : asked[i] * squeeze;
    for (let beat = 0; beat < scene.beats.length; beat++) starts.push(starts[starts.length - 1] + time / scene.beats.length);
  });
  return starts;
};

/** Milliseconds ahead of the plan, or behind it when negative. 0 while inside the step's own time. */
export const pace = (plan: number[], step: number, elapsed: number): number => {
  if (elapsed < plan[step]) return plan[step] - elapsed;
  if (elapsed > plan[step + 1]) return plan[step + 1] - elapsed;
  return 0;
};
