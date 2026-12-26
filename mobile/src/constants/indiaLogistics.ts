export interface HsnSacCode {
  code: string;
  description: string;
  gstRate: number;
  kind: 'SAC' | 'HSN';
}

export interface PortAirportCode {
  code: string;
  name: string;
  city: string;
  type: 'AIRPORT' | 'SEAPORT' | 'ICD';
}

export interface CurrencyOption {
  code: string;
  symbol: string;
  label: string;
  defaultRate: number;
}

export const INDIAN_HSN_SAC_CODES: HsnSacCode[] = [
  { code: '996713', description: 'Cargo Handling & Freight Forwarding Services', gstRate: 18, kind: 'SAC' },
  { code: '996531', description: 'Air Transport of Goods (International / Domestic)', gstRate: 18, kind: 'SAC' },
  { code: '996521', description: 'Ocean / Coastal Freight Transport of Goods', gstRate: 5, kind: 'SAC' },
  { code: '996511', description: 'Road Transport / GTA Freight Services (RCM 5%)', gstRate: 5, kind: 'SAC' },
  { code: '996712', description: 'Customs Brokerage & CHA Clearance Services', gstRate: 18, kind: 'SAC' },
  { code: '996711', description: 'Container Handling & Terminal Charges', gstRate: 18, kind: 'SAC' },
  { code: '996719', description: 'Supporting Services for Cargo & Logistics', gstRate: 18, kind: 'SAC' },
  { code: '996729', description: 'Warehousing & Cold Storage Services', gstRate: 18, kind: 'SAC' },
  { code: '996812', description: 'Courier & Express Cargo Services', gstRate: 18, kind: 'SAC' },
  { code: '996532', description: 'Chartering of Aircraft for Cargo', gstRate: 18, kind: 'SAC' },
  { code: '48191010', description: 'UN-Approved Corrugated Packaging Boxes', gstRate: 12, kind: 'HSN' },
  { code: '48192090', description: 'Hazardous Goods Packing Cartons / Fibreboard', gstRate: 18, kind: 'HSN' },
  { code: '44152000', description: 'ISPM-15 Treated Wooden Pallets / Crates', gstRate: 18, kind: 'HSN' },
  { code: '39239090', description: 'Plastic Drums / Jerrycans (DG Packing)', gstRate: 18, kind: 'HSN' },
  { code: '48211090', description: 'DG Hazard Labels, Stickers & Shipping Tags', gstRate: 12, kind: 'HSN' },
  { code: '38249900', description: 'Absorbent Material / Vermiculite Packing', gstRate: 18, kind: 'HSN' },
];

export const INDIAN_PORTS_AIRPORTS: PortAirportCode[] = [
  // Major Airports (IATA)
  { code: 'BOM', name: 'Chhatrapati Shivaji Maharaj Intl Airport', city: 'Mumbai', type: 'AIRPORT' },
  { code: 'DEL', name: 'Indira Gandhi International Airport', city: 'New Delhi', type: 'AIRPORT' },
  { code: 'BLR', name: 'Kempegowda International Airport', city: 'Bengaluru', type: 'AIRPORT' },
  { code: 'MAA', name: 'Chennai International Airport', city: 'Chennai', type: 'AIRPORT' },
  { code: 'HYD', name: 'Rajiv Gandhi International Airport', city: 'Hyderabad', type: 'AIRPORT' },
  { code: 'CCU', name: 'Netaji Subhas Chandra Bose Intl Airport', city: 'Kolkata', type: 'AIRPORT' },
  { code: 'AMD', name: 'Sardar Vallabhbhai Patel Intl Airport', city: 'Ahmedabad', type: 'AIRPORT' },
  { code: 'COK', name: 'Cochin International Airport', city: 'Kochi', type: 'AIRPORT' },
  { code: 'PNQ', name: 'Pune International Airport', city: 'Pune', type: 'AIRPORT' },
  { code: 'GOI', name: 'Goa International Airport (Dabolim)', city: 'Goa', type: 'AIRPORT' },
  // Major Seaports (UN/LOCODE)
  { code: 'INNSA', name: 'Nhava Sheva (JNPT)', city: 'Navi Mumbai', type: 'SEAPORT' },
  { code: 'INMUN', name: 'Mundra Port', city: 'Gujarat', type: 'SEAPORT' },
  { code: 'INMAA', name: 'Chennai Seaport', city: 'Chennai', type: 'SEAPORT' },
  { code: 'INBOM', name: 'Mumbai Port Trust', city: 'Mumbai', type: 'SEAPORT' },
  { code: 'INKOL', name: 'Kolkata / Haldia Dock', city: 'Kolkata', type: 'SEAPORT' },
  { code: 'INCOK', name: 'Cochin Port (Vallarpadam)', city: 'Kochi', type: 'SEAPORT' },
  { code: 'INVTZ', name: 'Visakhapatnam Port', city: 'Vizag', type: 'SEAPORT' },
  { code: 'INPAV', name: 'Pipavav Port', city: 'Gujarat', type: 'SEAPORT' },
  { code: 'INTUT', name: 'V.O. Chidambaranar (Tuticorin)', city: 'Tamil Nadu', type: 'SEAPORT' },
  // Major ICDs
  { code: 'INTKD', name: 'ICD Tughlakabad', city: 'New Delhi', type: 'ICD' },
  { code: 'INWFD', name: 'ICD Whitefield', city: 'Bengaluru', type: 'ICD' },
  { code: 'INMUL', name: 'ICD Mulund', city: 'Mumbai', type: 'ICD' },
  { code: 'INDRP', name: 'ICD Dadri', city: 'Noida', type: 'ICD' },
  { code: 'INPUG', name: 'ICD Patparganj', city: 'New Delhi', type: 'ICD' },
];

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  { code: 'INR', symbol: '₹', label: 'INR (Indian Rupee)', defaultRate: 1 },
  { code: 'USD', symbol: '$', label: 'USD (US Dollar)', defaultRate: 84 },
  { code: 'EUR', symbol: '€', label: 'EUR (Euro)', defaultRate: 91 },
  { code: 'AED', symbol: 'AED ', label: 'AED (UAE Dirham)', defaultRate: 22.9 },
  { code: 'GBP', symbol: '£', label: 'GBP (British Pound)', defaultRate: 106 },
  { code: 'SGD', symbol: 'S$', label: 'SGD (Singapore Dollar)', defaultRate: 63 },
];

export const CONTAINER_SIZES = ["20'GP", "40'GP", "40'HC", "20'RF", "40'RF", 'LCL'];
