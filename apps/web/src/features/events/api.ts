import { apiRequest } from '../../lib/api.js';
import { localDayEndIso, localDayStartIso } from '../../lib/datetime.js';
import { parseRupeesToPaise } from '../../lib/money.js';
import type { BookingDto, EventDto } from '../../lib/types.js';

export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  fromDate: string;
  toDate: string;
  minPrice: string;
  maxPrice: string;
}

export const emptyFilters: EventFilters = {
  name: '',
  venue: '',
  category: '',
  fromDate: '',
  toDate: '',
  minPrice: '',
  maxPrice: '',
};

export function filtersFromSearchParams(params: URLSearchParams): EventFilters {
  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: params.get('category') ?? '',
    fromDate: params.get('fromDate') ?? '',
    toDate: params.get('toDate') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
  };
}

export function hasActiveFilters(filters: EventFilters): boolean {
  return Object.values(filters).some((value) => value.trim() !== '');
}

export function buildSearchParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.name.trim()) params.set('name', filters.name.trim());
  if (filters.venue.trim()) params.set('venue', filters.venue.trim());
  if (filters.category.trim()) params.set('category', filters.category.trim());
  if (filters.fromDate) params.set('from', localDayStartIso(filters.fromDate));
  if (filters.toDate) params.set('to', localDayEndIso(filters.toDate));

  const minPrice = filters.minPrice.trim() ? parseRupeesToPaise(filters.minPrice) : null;
  if (minPrice !== null) params.set('minPricePaise', String(minPrice));
  const maxPrice = filters.maxPrice.trim() ? parseRupeesToPaise(filters.maxPrice) : null;
  if (maxPrice !== null) params.set('maxPricePaise', String(maxPrice));

  return params;
}

export function fetchEvents(
  filters: EventFilters,
  token: string | null,
  signal?: AbortSignal,
): Promise<EventDto[]> {
  const params = buildSearchParams(filters);
  const path = params.size === 0 ? '/events' : `/events/search?${params.toString()}`;
  return apiRequest<EventDto[]>(path, { token, signal });
}

export function bookTickets(
  eventId: string,
  tickets: number,
  token: string | null,
): Promise<BookingDto> {
  return apiRequest<BookingDto>(`/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets },
    token,
  });
}
