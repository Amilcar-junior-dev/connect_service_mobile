import type { BookingResult, BookRequest, BookResult, CancelResult, PageResult, SlotsResult } from '~/models/page.model';

import { callDatabase } from './database';

interface SlotsRequest {
  slug: string;
  serviceIds: string[];
  employeeId: string | null;
  from: string;
  days: number;
}

const orNull = (text: string): string | null => text.trim() || null;

export const pageService = {
  company: (slug: string): Promise<PageResult> => callDatabase('page_company', { p_slug: slug }),

  slots: (request: SlotsRequest): Promise<SlotsResult> =>
    callDatabase('page_slots', {
      p_slug: request.slug,
      p_service_ids: request.serviceIds,
      p_employee_id: request.employeeId,
      p_from: request.from,
      p_days: request.days,
    }),

  book: (request: BookRequest): Promise<BookResult> =>
    callDatabase('page_book', {
      p_slug: request.slug,
      p_code: request.code,
      p_service_ids: request.serviceIds,
      p_employee_id: request.employeeId,
      p_date: request.date,
      p_start: request.time,
      p_name: request.name.trim(),
      p_phone: request.phone,
      p_email: orNull(request.email),
      p_birth_date: orNull(request.birthDate),
      p_notes: orNull(request.notes),
      p_answer: orNull(request.answer),
      p_payment_method: request.payment,
      p_price: request.price,
      p_minutes: request.minutes,
    }),

  booking: (code: string): Promise<BookingResult> => callDatabase('page_booking', { p_code: code }),

  cancel: (code: string): Promise<CancelResult> => callDatabase('page_cancel', { p_code: code }),
};
