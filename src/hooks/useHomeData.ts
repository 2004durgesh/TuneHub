import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { homeQueries } from '@/hooks/queries';
import { queryClient } from '@/services/query/client';
import type { ArtistSummary, DiscoveryItem } from '@/types';

export type HomeSection<T> = {
  items: T[];
  /** No data and its last fetch failed: the screen shows an inline retry in its place. */
  failed: boolean;
  retry: () => void;
};

type UseHomeDataReturn = {
  charts: HomeSection<DiscoveryItem>;
  newReleases: HomeSection<DiscoveryItem>;
  featuredPlaylists: HomeSection<DiscoveryItem>;
  topArtists: HomeSection<ArtistSummary>;
  /** Some section has data: render it, whatever the others are doing. */
  hasData: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => void;
};

// One shared empty list, so a missing section doesn't hand its row a new array every render.
const EMPTY: never[] = [];

// isError / isFetching are read only when the section has no data: results track the properties
// they're read on, so a background refetch with unchanged data then re-renders nothing.
function toSection<T>(query: UseQueryResult<T[]>): HomeSection<T> {
  const data = query.data;
  return {
    items: data ?? EMPTY,
    // Paused = offline with nothing cached: TanStack pauses instead of failing.
    failed: data === undefined && ((query.isError && !query.isFetching) || query.isPaused),
    retry: () => void query.refetch(),
  };
}

export function useHomeData(): UseHomeDataReturn {
  const charts = useQuery(homeQueries.charts);
  const newReleases = useQuery(homeQueries.newReleases);
  const featuredPlaylists = useQuery(homeQueries.featuredPlaylists);
  const topArtists = useQuery(homeQueries.topArtists);
  const sections = [charts, newReleases, featuredPlaylists, topArtists];

  // The screen only waits or fails as a whole: any section with data is shown.
  const hasData = sections.some((section) => section.data !== undefined);
  const loading =
    !hasData &&
    sections.some((section) => section.isLoading || (section.isError && section.isFetching));
  const failed = !hasData && !loading;

  return {
    charts: toSection(charts),
    newReleases: toSection(newReleases),
    featuredPlaylists: toSection(featuredPlaylists),
    topArtists: toSection(topArtists),
    hasData,
    loading,
    error: failed ? (charts.error?.message ?? 'Failed to load home data') : null,
    refresh: () => {
      for (const section of sections) void section.refetch();
    },
  };
}

/**
 * When the newest home section was fetched, for "Showing Home as of 3 h ago". Read imperatively
 * (it changes on every refetch); pass the online flag so callers re-read it when going offline.
 */
export function getHomeUpdatedAt(_online: boolean): number {
  return Math.max(
    0,
    ...Object.values(homeQueries).map(
      (query) => queryClient.getQueryState(query.queryKey)?.dataUpdatedAt ?? 0,
    ),
  );
}
