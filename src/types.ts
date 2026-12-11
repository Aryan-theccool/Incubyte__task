export type Category = 'concert' | 'conference' | 'sports' | 'theatre';
export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
}
export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}
export interface Booking {
  id: string;
  userId: string;
  event: Event;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
}
export interface Session {
  user: User;
  token: string;
}
export interface Filters {
  q: string;
  venue: string;
  category: string;
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
}
