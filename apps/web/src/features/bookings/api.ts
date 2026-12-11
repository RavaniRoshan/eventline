import { apiRequest } from '../../lib/api.js';
import type { BookingDto } from '../../lib/types.js';

export function fetchMyBookings(
  token: string | null,
  signal?: AbortSignal,
): Promise<BookingDto[]> {
  return apiRequest<BookingDto[]>('/bookings/me', { token, signal });
}

export function cancelBooking(id: string, token: string | null): Promise<BookingDto> {
  return apiRequest<BookingDto>(`/bookings/${id}/cancel`, { method: 'POST', token });
}
