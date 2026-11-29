import { Order, Reservation, RestaurantTable, TableStatus } from '../types';

export const HOLD_BEFORE_MINUTES = 60;
export const HOLD_AFTER_MINUTES = 45;
export const RESERVATION_CONFLICT_MINUTES = 120;
export const OCCUPIED_BUFFER_MINUTES = 90;

export type ReservationTimingPhase = 'upcoming_free' | 'holding' | 'overdue';

export interface ReservationTimingInfo {
  reservation: Reservation;
  timestampMs: number;
  holdStartMs: number;
  holdEndMs: number;
  phase: ReservationTimingPhase;
  minutesUntilReservation: number;
  minutesUntilHold: number;
}

export interface EffectiveTableInfo {
  table: RestaurantTable;
  effectiveStatus: TableStatus;
  activeOrder?: Order;
  holdingReservation?: ReservationTimingInfo;
  nextUpcomingReservation?: ReservationTimingInfo;
  overdueReservation?: ReservationTimingInfo;
  hasWalkInConflict: boolean;
}

export function parseReservationTimestamp(dateStr: string, timeStr: string): number | null {
  if (!dateStr || !timeStr) return null;
  const dateParts = dateStr.split('-').map(Number);
  const timeParts = timeStr.split(':').map(Number);
  if (dateParts.length !== 3 || timeParts.length < 2) return null;

  const [year, month, day] = dateParts;
  const [hour, minute] = timeParts;
  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    Number.isNaN(hour) ||
    Number.isNaN(minute)
  ) {
    return null;
  }

  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

export function getReservationTimingInfo(
  reservation: Reservation,
  nowMs: number = Date.now(),
  holdBeforeMinutes: number = HOLD_BEFORE_MINUTES
): ReservationTimingInfo | null {
  if (reservation.status !== 'pending' && reservation.status !== 'confirmed') {
    return null;
  }
  const timestampMs = parseReservationTimestamp(reservation.date, reservation.time);
  if (timestampMs === null) return null;

  const holdStartMs = timestampMs - holdBeforeMinutes * 60_000;
  const holdEndMs = timestampMs + HOLD_AFTER_MINUTES * 60_000;

  let phase: ReservationTimingPhase;
  if (nowMs < holdStartMs) {
    phase = 'upcoming_free';
  } else if (nowMs <= holdEndMs) {
    phase = 'holding';
  } else {
    phase = 'overdue';
  }

  return {
    reservation,
    timestampMs,
    holdStartMs,
    holdEndMs,
    phase,
    minutesUntilReservation: Math.ceil((timestampMs - nowMs) / 60_000),
    minutesUntilHold: Math.ceil((holdStartMs - nowMs) / 60_000),
  };
}

export function formatHoldStartTime(holdStartMs: number): string {
  return new Date(holdStartMs).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getEffectiveTableInfo(
  table: RestaurantTable,
  orders: Order[],
  reservations: Reservation[],
  nowMs: number = Date.now(),
  holdBeforeMinutes: number = HOLD_BEFORE_MINUTES
): EffectiveTableInfo {
  const activeOrder = orders.find(
    (o) => o.tableId === table.id && o.status !== 'completed' && o.status !== 'cancelled'
  );

  const tableTimings = reservations
    .filter((r) => r.tableId === table.id && (r.status === 'pending' || r.status === 'confirmed'))
    .map((r) => getReservationTimingInfo(r, nowMs, holdBeforeMinutes))
    .filter((info): info is ReservationTimingInfo => info !== null)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  const holdingReservation = tableTimings.find((t) => t.phase === 'holding');
  const nextUpcomingReservation = tableTimings.find((t) => t.phase === 'upcoming_free');
  const overdueReservation = tableTimings.find((t) => t.phase === 'overdue');

  let effectiveStatus: TableStatus;
  if (activeOrder) {
    effectiveStatus = 'occupied';
  } else if (holdingReservation) {
    effectiveStatus = 'reserved';
  } else if (table.status === 'occupied') {
    // Preserve manual 'occupied' if set in Admin without an order
    effectiveStatus = 'occupied';
  } else {
    // Before the 60-minute hold window (or when no holding reservation), table remains available for walk-ins
    effectiveStatus = 'empty';
  }

  // Warn if walk-in guests are occupying a table whose reservation is already in hold window or within 30 mins of hold start
  const hasWalkInConflict = Boolean(
    activeOrder &&
      (holdingReservation ||
        (nextUpcomingReservation && nextUpcomingReservation.minutesUntilHold <= 30))
  );

  return {
    table,
    effectiveStatus,
    activeOrder,
    holdingReservation,
    nextUpcomingReservation,
    overdueReservation,
    hasWalkInConflict,
  };
}

export function checkReservationTableConflict(
  tableId: string,
  date: string,
  time: string,
  reservations: Reservation[],
  orders: Order[],
  nowMs: number = Date.now(),
  excludeReservationId?: string
): { valid: boolean; reason?: string } {
  const targetMs = parseReservationTimestamp(date, time);
  if (targetMs === null) {
    return { valid: false, reason: 'Ngày hoặc giờ đặt bàn không hợp lệ.' };
  }

  // Allow slight 5-minute grace for immediate walk-in booking
  if (targetMs < nowMs - 5 * 60_000) {
    return { valid: false, reason: 'Không thể đặt bàn cho thời điểm đã qua trong quá khứ.' };
  }

  // Check overlapping reservations on the same table within +/- RESERVATION_CONFLICT_MINUTES
  const conflictingRes = reservations.find((r) => {
    if (r.id === excludeReservationId) return false;
    if (r.tableId !== tableId) return false;
    if (r.status !== 'pending' && r.status !== 'confirmed' && r.status !== 'arrived') return false;
    const otherMs = parseReservationTimestamp(r.date, r.time);
    if (otherMs === null) return false;
    return Math.abs(targetMs - otherMs) < RESERVATION_CONFLICT_MINUTES * 60_000;
  });

  if (conflictingRes) {
    return {
      valid: false,
      reason: `Bàn này đã có lịch đặt của "${conflictingRes.customerName}" lúc ${conflictingRes.time} ngày ${conflictingRes.date}. Vui lòng chọn bàn khác hoặc cách tối thiểu 2 tiếng.`,
    };
  }

  // If the table currently has an active order, disallow reservations starting within OCCUPIED_BUFFER_MINUTES
  const activeOrder = orders.find(
    (o) => o.tableId === tableId && o.status !== 'completed' && o.status !== 'cancelled'
  );
  if (activeOrder && targetMs - nowMs < OCCUPIED_BUFFER_MINUTES * 60_000) {
    return {
      valid: false,
      reason: `Bàn đang có khách phục vụ (${activeOrder.id}), không thể nhận đặt sát giờ trong vòng ${OCCUPIED_BUFFER_MINUTES} phút tới. Vui lòng chọn bàn khác hoặc khung giờ muộn hơn.`,
    };
  }

  return { valid: true };
}
