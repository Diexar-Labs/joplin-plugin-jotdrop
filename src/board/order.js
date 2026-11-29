// The board's own order. Every card has a rank (its creation time until it is dragged); a higher rank is
// further up. A drag normally writes one number on one note, so moving a card syncs as one small change.

const STEP = 1000;

// With "move edited notes to the top" an edit lifts the card, unless the card was dragged after that edit.
// `edited` is Joplin's user_updated_time, which the board's own ticks and reminders leave alone.
export function boardRank({ created, edited, rank, rankAt }, editedToTop) {
  const own = typeof rank === 'number' ? rank : created;
  if (!editedToTop) return own;
  if (typeof rank !== 'number') return Math.max(created, edited || 0);
  return edited > rankAt ? Math.max(rank, edited) : rank;
}

export function sortCards(cards) {
  return [...cards].sort((a, b) => b.rank - a.rank || (a.id < b.id ? -1 : 1));
}

// `list` is the whole group in board order. Drop onto a card to take its current slot and shift the cards in between.
// Returns the [{ id, rank }] to store: empty when nothing moves.
export function planMove(list, movedId, targetId) {
  const from = list.findIndex((c) => c.id === movedId);
  const at = list.findIndex((c) => c.id === targetId);
  if (from < 0 || at < 0 || at === from) return [];
  const rest = list.filter((c) => c.id !== movedId);
  const high = at > 0 ? rest[at - 1].rank : null;
  const low = at < rest.length ? rest[at].rank : null;
  if (high === null) return [{ id: movedId, rank: low + STEP }];
  if (low === null) return [{ id: movedId, rank: high - STEP }];
  const middle = (high + low) / 2;
  if (middle < high && middle > low) return [{ id: movedId, rank: middle }];
  // No number fits (notes imported in the same millisecond): spread only the tied run around the gap.
  let start = at - 1;
  while (start > 0 && rest[start - 1].rank === high) start--;
  let end = at;
  while (end < rest.length - 1 && rest[end + 1].rank === low) end++;
  const run = [...rest.slice(start, at), { id: movedId }, ...rest.slice(at, end + 1)];
  const top = start > 0 ? rest[start - 1].rank : high + STEP * (run.length + 1);
  const bottom = end < rest.length - 1 ? rest[end + 1].rank : low - STEP * (run.length + 1);
  const gap = (top - bottom) / (run.length + 1);
  return run.map((card, i) => ({ id: card.id, rank: top - gap * (i + 1) }));
}
