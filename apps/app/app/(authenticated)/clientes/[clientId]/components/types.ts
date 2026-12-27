import type { ClientStatus, Milestone } from "@/lib/crm";
import type { PaymentStatus } from "@/lib/payments";

export interface RecordPerson {
  /** «4 meses», «3 años»; null without a birth date. */
  readonly age: string | null;
  readonly birthDate: string | null;
  readonly id: number;
  readonly name: string;
  readonly next: Milestone | null;
  readonly relation: string;
}

export interface RecordSession {
  readonly boardId: number;
  readonly boardName: string;
  readonly id: number;
  readonly packageName: string | null;
  readonly sessionAt: string | null;
  readonly stageName: string;
  readonly title: string;
}

export interface RecordPayment {
  readonly amountCents: number;
  readonly at: string;
  readonly cardTitle: string | null;
  readonly description: string;
  /** «Enlace de pago», «Zelle»… */
  readonly how: string;
  readonly id: number;
  readonly status: PaymentStatus;
}

/** Module Pagos, with payments.view: what the client paid in all sessions. */
export interface RecordPayments {
  readonly list: readonly RecordPayment[];
  readonly paidCents: number;
  readonly pendingCents: number;
}

export interface RecordClient {
  readonly createdAt: string;
  readonly email: string | null;
  readonly fullName: string;
  readonly id: number;
  readonly notes: string | null;
  /** Null without Pagos or its permission. */
  readonly payments: RecordPayments | null;
  readonly people: readonly RecordPerson[];
  readonly phone: string | null;
  readonly sessions: readonly RecordSession[];
  readonly status: ClientStatus;
  readonly tags: readonly string[];
  /** The client opted out of campaigns (link in every campaign). */
  readonly unsubscribedAt: string | null;
  /** Packages + extras at today's catalog prices. */
  readonly value: number;
}

export interface RecordAccess {
  readonly canDeleteCards: boolean;
  readonly canManage: boolean;
  /** Module «crm»: status, value, tags, important dates and timeline. */
  readonly crm: boolean;
  /** Module «campaigns» (Marketing): tasks and the unsubscribe notice. */
  readonly marketing: boolean;
  readonly userId: string;
}
