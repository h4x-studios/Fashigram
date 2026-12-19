// Shared by the browser and phone clients. This module has no platform dependencies.
export interface FeedFilters {
  sort: 'new' | 'top';
  style: string | null;
  substyle: string | null;
  country: string | null;
}

type Tagged = { style: string; substyle?: string | null; countryName?: string | null };
type Dated = { id: string; createdAt: string };

// Input is newest first. Filtering preserves this order.
export function filterPosts<T extends Tagged & { id: string }>(
  posts: readonly T[], filters: FeedFilters, suggestedMatches?: ReadonlySet<string>
): T[] {
  return posts.filter(post => {
    if (filters.country && post.countryName !== filters.country) return false;
    if (suggestedMatches?.has(post.id)) return true;
    return (!filters.style || post.style === filters.style) &&
      (!filters.substyle || post.substyle === filters.substyle);
  });
}

export function topScore(createdAt: string, declaredVotes: number, now: number): number {
  const hoursOld = Math.max(0, now - Date.parse(createdAt)) / 3_600_000;
  return declaredVotes / Math.log10(hoursOld + 10);
}

// Count only votes for the author's declared style. Fix the clock for the entire page.
export function rankTop<T extends Dated>(posts: readonly T[], counts: ReadonlyMap<string, number>, now: number): T[] {
  return posts.map(post => ({
    post,
    score: topScore(post.createdAt, counts.get(post.id) ?? 0, now),
  })).sort((a, b) =>
    b.score - a.score ||
    Date.parse(b.post.createdAt) - Date.parse(a.post.createdAt) ||
    (a.post.id < b.post.id ? -1 : a.post.id > b.post.id ? 1 : 0)
  ).map(entry => entry.post);
}
