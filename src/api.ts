import { resume, points } from './valley.ts';
export function handle(data: unknown) {
  const game = resume(data);
  if (game.end !== 'won') throw Error('incomplete');
  return {
    delivered: game.delivered,
    transfers: game.transfers,
    score: points(game),
    steps: game.steps,
  };
}
