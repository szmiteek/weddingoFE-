export interface EventItem {
  id: number;
  clientPersonalData: string;
  venue: string;
  date: string;
  email: string;
  phone: string;
  budget: number;
  guests: number;
  price: number;
  depositAmount: number;
  depositPaid: boolean;
  comment: string;
  decorationDescription: string | null;
  afterWeddingParty: boolean;
  /** Null for an event added by hand — only an event created from a signed offer points at one. */
  offerId: number | null;
}

export interface EventUpdateCommand {
  price?: number;
  depositPaid?: boolean;
  depositAmount?: number;
  comment?: string;
  decorationDescription?: string;
}

export interface EventFilter {
  dateFrom?: string;
  dateTo?: string;
  client?: string;
  venue?: string;
}
