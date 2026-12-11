export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  token: string;
  user: User;
}

export interface EventDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  pricePaise: number;
  capacity: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  isDeleted: boolean;
}

export interface BookingDto {
  id: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingEventSummary;
}
