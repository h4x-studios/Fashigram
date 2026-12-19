import { useMemo, useSyncExternalStore } from 'react';
import { ALL_STYLES, getSubstylesForStyle } from '../data/styles';
import type { FeedFilters } from '../../domain/feed';

const changed = 'fashigram:feed-filters';

function subscribe(update: () => void) {
  window.addEventListener('popstate', update);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener('popstate', update);
    window.removeEventListener(changed, update);
  };
}

function readFilters(search: string): FeedFilters {
  const query = new URLSearchParams(search);
  const style = ALL_STYLES.find(name => name === query.get('style')) ?? null;
  const substyle = style
    ? getSubstylesForStyle(style).find(name => name === query.get('substyle')) ?? null
    : null;
  const country = query.get('country')?.trim();
  return {
    sort: query.get('sort') === 'top' ? 'top' : 'new',
    style, substyle,
    country: country && country !== 'Everywhere' && country.length <= 100 ? country : null,
  };
}

// A discovery selection belongs to this history entry. Back should return to the
// chosen filters. A fresh Home link should start a fresh search.
export default function useFeedFilters() {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => '');
  const filters = useMemo(() => readFilters(search), [search]);

  function change(patch: Partial<FeedFilters>) {
    const url = new URL(window.location.href);
    const next = { ...filters, ...patch };
    if (next.style !== filters.style && patch.substyle === undefined) next.substyle = null;
    for (const [name, value] of Object.entries(next)) {
      if (value === null || (name === 'sort' && value === 'new')) url.searchParams.delete(name);
      else url.searchParams.set(name, value);
    }
    // Avoid a new browser history step for each filter. Drop the previous tile
    // anchor since the next selection can have a different result set.
    window.history.replaceState(null, '', url);
    window.dispatchEvent(new Event(changed));
  }

  return { filters, change };
}
