import { OfferStatus } from './offer.model';

export interface DashboardSummary {
  events: number;
  revenue: number;
  additionalCosts: number;
  laborCosts: number;
  totalCosts: number;
  profit: number;
  /** Null when there was no revenue, so the UI can show a dash instead of 0%. */
  margin: number | null;
}

export interface DashboardMonth {
  /** 1–12 */
  month: number;
  events: number;
  revenue: number;
  additionalCosts: number;
  laborCosts: number;
  totalCosts: number;
  profit: number;
}

export interface DashboardPipeline {
  events: number;
  revenue: number;
  withoutDeposit: number;
}

export interface DashboardUpcomingEvent {
  id: number;
  clientPersonalData: string;
  venue: string;
  date: string;
  price: number | null;
  depositPaid: boolean;
}

export interface DashboardOfferFunnel {
  notReady: number;
  ready: number;
  sent: number;
  signed: number;
  total: number;
  conversion: number | null;
}

export interface DashboardRecentOffer {
  id: number;
  personalData: string;
  venue: string;
  eventDate: string;
  status: OfferStatus;
}

export interface DashboardData {
  year: number;
  availableYears: number[];
  summary: DashboardSummary;
  months: DashboardMonth[];
  pipeline: DashboardPipeline;
  upcomingEvents: DashboardUpcomingEvent[];
  offers: DashboardOfferFunnel;
  recentOffers: DashboardRecentOffer[];
}
