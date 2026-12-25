export type PayMode = 'upi' | 'cash' | 'card' | 'other';
export type LeadStatus = 'new' | 'trial' | 'joined' | 'lost';
export type ChargeKind = 'membership' | 'joining' | 'pt' | 'other';
export type ReminderKind = 'exp7' | 'exp3' | 'exp0' | 'expired' | 'due' | 'absent' | 'lead';

export interface Settings {
  id: 'gym';
  setupDone: boolean;
  gymName: string;
  ownerName: string;
  phone: string;
  address: string;
  upiId: string;
  upiName: string;
  absentDays: number;
  tplExpiring: string;
  tplExpired: string;
  tplDue: string;
  tplAbsent: string;
  tplReceipt: string;
  tplLead: string;
  lastBackupAt?: number;
  nextCode: number;
}

export interface Plan { id: string; name: string; days: number; price: number; active: boolean; createdAt: number }

export interface Member {
  id: string;
  code: string;
  name: string;
  phone: string;
  gender?: 'm' | 'f' | 'o';
  joinedOn: string;
  planId?: string;
  startDate: string;
  endDate: string;
  notes: string;
  archived: boolean;
  lastCheckIn?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Charge { id: string; memberId: string; amount: number; kind: ChargeKind; date: string; planId?: string; periodStart?: string; periodEnd?: string; note?: string; createdAt: number }
export interface Payment { id: string; memberId: string; amount: number; mode: PayMode; date: string; note?: string; createdAt: number }
export interface CheckIn { id: string; memberId: string; at: number; date: string }
export interface Lead { id: string; name: string; phone: string; source: string; interest: string; note: string; followUp: string; status: LeadStatus; memberId?: string; createdAt: number; updatedAt: number }
export interface ReminderLog { id: string; memberId: string; kind: ReminderKind; key: string; at: number }
