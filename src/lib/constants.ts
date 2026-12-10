export const AMENITIES = [
  { key: 'toilet', label: 'Toilet operable', hi: 'शौचालय चालू', icon: 'toilet', confirmable: true },
  { key: 'air', label: 'Air pump working', hi: 'हवा पंप चालू', icon: 'air', confirmable: true },
  { key: 'food', label: 'Food court', hi: 'फूड कोर्ट', icon: 'food', confirmable: true },
  { key: 'atm', label: 'ATM', hi: 'एटीएम', icon: 'atm', confirmable: true },
  { key: 'ev', label: 'EV charger available', hi: 'EV चार्जर उपलब्ध', icon: 'ev', confirmable: false },
  { key: 'women_run', label: 'Women-run', hi: 'महिला संचालित', icon: 'women', confirmable: false },
  { key: 'solar', label: 'Solar-powered', hi: 'सौर ऊर्जा', icon: 'solar', confirmable: false },
  { key: 'wheelchair', label: 'Wheelchair accessible', hi: 'व्हीलचेयर सुलभ', icon: 'wheelchair', confirmable: false },
  { key: 'h24', label: '24x7', hi: '24x7', icon: 'clock', confirmable: false },
] as const;
export const LIVE_AMENITIES = ['toilet', 'air', 'food', 'atm'];
export const FUELS = ['petrol', 'diesel', 'cng', 'ev'] as const;
export const FUEL_LABEL: Record<string, string> = { petrol: 'Petrol', diesel: 'Diesel', cng: 'CNG', ev: 'EV' };
export const SOURCE_TIER: Record<string, string> = { declared: 'Declared by dealer', customers: 'Confirmed by customers', hp_checked: 'Checked by HP' };
export const PEOPLE_KEYS = [
  { key: 'women_staff', label: 'Women in staff', hint: 'Share of staff who are women' },
  { key: 'pwd', label: 'Employment of persons with disabilities', hint: 'Number employed' },
  { key: 'local_hiring', label: 'Local hiring', hint: 'Share hired from within 10 km' },
  { key: 'solar', label: 'Solar power', hint: 'Rooftop capacity' },
  { key: 'rainwater', label: 'Rainwater harvesting', hint: 'In use or not' },
  { key: 'ev', label: 'EV charging', hint: 'Chargers on site' },
  { key: 'waste', label: 'Waste segregation', hint: 'Dry / wet bins in use' },
] as const;
export const REPORT_KINDS = [
  { key: 'short_delivery', label: 'Looks short', hi: 'कम मिला लगता है', signal: true },
  { key: 'price_mismatch', label: 'Price mismatch', hi: 'दाम में अंतर', signal: true },
  { key: 'toilet_closed', label: 'Toilet closed', hi: 'शौचालय बंद', signal: false },
  { key: 'air_pump', label: 'Air pump not working', hi: 'हवा पंप खराब', signal: false },
  { key: 'charger_dead', label: 'Charger dead', hi: 'चार्जर खराब', signal: true },
  { key: 'unsafe', label: 'Unsafe condition', hi: 'असुरक्षित स्थिति', signal: false },
] as const;
export const REGIONS = ['Kolkata', 'Delhi NCR', 'Bengaluru', 'Highway'] as const;
export const BAND_LABEL: Record<string, string> = { green: 'Green', amber: 'Amber', red: 'Red', none: 'No band' };
