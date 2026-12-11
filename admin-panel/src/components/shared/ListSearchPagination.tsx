import { useMemo, useState } from 'react';
import { Box, Pagination, TextField } from '@mui/material';

/**
 * Client-side search + pagination for admin list pages whose backend
 * endpoint returns the full list. `searchable` extracts the text fields
 * a row is matched against.
 */
export function usePagedList<T>(
  items: T[],
  searchable: (item: T) => string,
  pageSize = 20
) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      searchable(item).toLowerCase().includes(q)
    );
    // searchable is an inline extractor; items/query drive recomputation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    query,
    setQuery: (q: string) => {
      setQuery(q);
      setPage(1);
    },
    page: safePage,
    setPage,
    totalPages,
    paged,
    total: filtered.length,
  };
}

interface Props {
  query: string;
  onQueryChange: (q: string) => void;
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  searchLabel?: string;
}

const ListSearchPagination = ({
  query,
  onQueryChange,
  page,
  totalPages,
  onPageChange,
  searchLabel = 'جستجو',
}: Props) => (
  <Box
    display='flex'
    justifyContent='space-between'
    alignItems='center'
    flexWrap='wrap'
    gap={2}
    my={2}
  >
    <TextField
      size='small'
      label={searchLabel}
      value={query}
      onChange={(e) => onQueryChange(e.target.value)}
      inputProps={{ 'aria-label': searchLabel }}
    />
    {totalPages > 1 && (
      <Pagination
        count={totalPages}
        page={page}
        onChange={(_, p) => onPageChange(p)}
        color='primary'
        aria-label='صفحه‌بندی لیست'
      />
    )}
  </Box>
);

export default ListSearchPagination;
