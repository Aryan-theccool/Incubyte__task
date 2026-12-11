export function formatMoney(value: number) {
  if (value === 0) return 'Free';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}
export const isBookable = (event: { dateTime: string; seatsAvailable: number }) =>
  event.seatsAvailable > 0 && Date.parse(event.dateTime) > Date.now();
export const canCancel = (booking: { status: string; event: { dateTime: string } }) =>
  booking.status === 'confirmed' && Date.parse(booking.event.dateTime) > Date.now();
export const eventDate = (value: string, options?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    ...options,
  }).format(new Date(value));
export const eventTime = (value: string) =>
  eventDate(value, { day: undefined, month: undefined, hour: 'numeric', minute: '2-digit' });
export const categoryLabel = {
  concert: 'Live music',
  conference: 'Conferences',
  sports: 'Sports',
  theatre: 'Theatre & arts',
};
export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';
