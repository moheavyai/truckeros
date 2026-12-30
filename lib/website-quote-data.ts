export const QUOTE_SITES = {
  wind: 'Central Plains Wind Moves',
  moheavy: 'MoHeavy LLC',
  mcl: 'Midwest Crane Laboratories',
} as const

export type QuoteSite = keyof typeof QUOTE_SITES

export function isQuoteSite(value: string | null): value is QuoteSite {
  return value !== null && Object.prototype.hasOwnProperty.call(QUOTE_SITES, value)
}

export interface WebsiteQuote {
  id: string
  site_slug: string
  inquiry_type: string | null
  origin: string | null
  destination: string | null
  cargo_length_ft: number | null
  cargo_width_ft: number | null
  cargo_height_ft: number | null
  cargo_weight_lbs: number | null
  crane_model: string | null
  load_count: number | null
  target_date: string | null
  contact_name: string
  contact_phone: string | null
  contact_email: string | null
  notes: string | null
  osow_flag: boolean | null
  osow_reasons: string[] | null
  permit_status: string | null
  created_at: string
}
