// Our own curated city/place index for the calendar's time-zone picker.
//
// The platform only knows IANA zone ids (for example `Asia/Kolkata`), so the
// picker can only search the zone's own last path segment. A person typing a
// well-known city name, an older spelling, a region or a nickname ("Mumbai",
// "Saigon", "Peking", "the windy city") finds nothing even though the zone is
// present. This module maps widely known places to the IANA zone ids the
// platform exposes and folds diacritics/case so "Sao Paulo" and "São Paulo"
// behave the same.
//
// This is a small, deliberately hand-written index of well-known places, not a
// port of any vendor dataset. Multi-zone countries (Brazil, China, Australia,
// the United States as a whole) are intentionally not used as a single-zone
// guess: a name that spans several zones only appears here when it resolves to
// one canonical zone, or, for a few broad terms, it is listed against every
// zone it can mean so the picker shows all candidates.

/** A place name and the IANA zone(s) the picker should offer for it. */
export interface PlaceZones {
  place: string;
  zoneIds: string[];
}

function foldPlaceText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.'\u2019]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// [place name, zone id]. Repeat a place to attach several zones; the picker
// then shows each candidate instead of guessing.
const PLACE_ZONE_PAIRS: ReadonlyArray<readonly [string, string]> = [
  // United States and Canada
  ["new york city", "America/New_York"],
  ["nyc", "America/New_York"],
  ["manhattan", "America/New_York"],
  ["washington dc", "America/New_York"],
  ["washington d.c.", "America/New_York"],
  ["boston", "America/New_York"],
  ["philadelphia", "America/New_York"],
  ["atlanta", "America/New_York"],
  ["miami", "America/New_York"],
  ["orlando", "America/New_York"],
  ["detroit", "America/Detroit"],
  ["motor city", "America/Detroit"],
  ["chicago", "America/Chicago"],
  ["the windy city", "America/Chicago"],
  ["houston", "America/Chicago"],
  ["dallas", "America/Chicago"],
  ["austin", "America/Chicago"],
  ["san antonio", "America/Chicago"],
  ["nashville", "America/Chicago"],
  ["music city", "America/Chicago"],
  ["new orleans", "America/Chicago"],
  ["minneapolis", "America/Chicago"],
  ["st louis", "America/Chicago"],
  ["denver", "America/Denver"],
  ["salt lake city", "America/Denver"],
  ["albuquerque", "America/Denver"],
  ["phoenix", "America/Phoenix"],
  ["tucson", "America/Phoenix"],
  ["las vegas", "America/Los_Angeles"],
  ["sin city", "America/Los_Angeles"],
  ["los angeles", "America/Los_Angeles"],
  ["la", "America/Los_Angeles"],
  ["tinseltown", "America/Los_Angeles"],
  ["san francisco", "America/Los_Angeles"],
  ["sf", "America/Los_Angeles"],
  ["san jose", "America/Los_Angeles"],
  ["seattle", "America/Los_Angeles"],
  ["emerald city", "America/Los_Angeles"],
  ["portland", "America/Los_Angeles"],
  ["san diego", "America/Los_Angeles"],
  ["sacramento", "America/Los_Angeles"],
  ["anchorage", "America/Anchorage"],
  ["alaska", "America/Anchorage"],
  ["honolulu", "Pacific/Honolulu"],
  ["hawaii", "Pacific/Honolulu"],
  ["california", "America/Los_Angeles"],
  ["oregon", "America/Los_Angeles"],
  ["washington state", "America/Los_Angeles"],
  // Texas and Florida each span more than one zone (far-west Texas and the
  // Florida panhandle), so list every zone they can mean rather than guessing
  // a single one.
  ["texas", "America/Chicago"],
  ["texas", "America/Denver"],
  ["illinois", "America/Chicago"],
  ["florida", "America/New_York"],
  ["florida", "America/Chicago"],
  ["colorado", "America/Denver"],
  ["arizona", "America/Phoenix"],
  ["toronto", "America/Toronto"],
  ["ottawa", "America/Toronto"],
  ["montreal", "America/Toronto"],
  ["quebec city", "America/Toronto"],
  ["vancouver", "America/Vancouver"],
  ["victoria bc", "America/Vancouver"],
  ["calgary", "America/Edmonton"],
  ["edmonton", "America/Edmonton"],
  ["winnipeg", "America/Winnipeg"],
  ["halifax", "America/Halifax"],
  ["st johns", "America/St_Johns"],

  // Latin America and the Caribbean
  ["mexico city", "America/Mexico_City"],
  ["guadalajara", "America/Mexico_City"],
  ["monterrey", "America/Monterrey"],
  ["tijuana", "America/Tijuana"],
  ["cancun", "America/Cancun"],
  ["havana", "America/Havana"],
  ["santo domingo", "America/Santo_Domingo"],
  ["san juan", "America/Puerto_Rico"],
  ["puerto rico", "America/Puerto_Rico"],
  ["guatemala city", "America/Guatemala"],
  ["san salvador", "America/El_Salvador"],
  ["tegucigalpa", "America/Tegucigalpa"],
  ["managua", "America/Managua"],
  ["san jose costa rica", "America/Costa_Rica"],
  ["panama city", "America/Panama"],
  ["bogota", "America/Bogota"],
  ["medellin", "America/Bogota"],
  ["cali", "America/Bogota"],
  ["quito", "America/Guayaquil"],
  ["guayaquil", "America/Guayaquil"],
  ["lima", "America/Lima"],
  ["la paz", "America/La_Paz"],
  ["santiago", "America/Santiago"],
  ["buenos aires", "America/Argentina/Buenos_Aires"],
  ["cordoba argentina", "America/Argentina/Cordoba"],
  ["montevideo", "America/Montevideo"],
  ["asuncion", "America/Asuncion"],
  ["caracas", "America/Caracas"],
  ["sao paulo", "America/Sao_Paulo"],
  ["rio de janeiro", "America/Sao_Paulo"],
  ["brasilia", "America/Sao_Paulo"],
  ["salvador", "America/Bahia"],
  ["fortaleza", "America/Fortaleza"],
  ["recife", "America/Recife"],
  ["manaus", "America/Manaus"],
  ["porto alegre", "America/Sao_Paulo"],

  // United Kingdom and Ireland
  ["london", "Europe/London"],
  ["manchester", "Europe/London"],
  ["birmingham", "Europe/London"],
  ["liverpool", "Europe/London"],
  ["edinburgh", "Europe/London"],
  ["glasgow", "Europe/London"],
  ["cardiff", "Europe/London"],
  ["belfast", "Europe/London"],
  ["england", "Europe/London"],
  ["scotland", "Europe/London"],
  ["wales", "Europe/London"],
  ["northern ireland", "Europe/London"],
  ["dublin", "Europe/Dublin"],
  ["cork", "Europe/Dublin"],
  ["ireland", "Europe/Dublin"],

  // Western and central Europe
  ["paris", "Europe/Paris"],
  ["marseille", "Europe/Paris"],
  ["lyon", "Europe/Paris"],
  ["nice", "Europe/Paris"],
  ["toulouse", "Europe/Paris"],
  ["berlin", "Europe/Berlin"],
  ["munich", "Europe/Berlin"],
  ["frankfurt", "Europe/Berlin"],
  ["hamburg", "Europe/Berlin"],
  ["cologne", "Europe/Berlin"],
  ["stuttgart", "Europe/Berlin"],
  ["madrid", "Europe/Madrid"],
  ["barcelona", "Europe/Madrid"],
  ["valencia", "Europe/Madrid"],
  ["seville", "Europe/Madrid"],
  ["lisbon", "Europe/Lisbon"],
  ["porto", "Europe/Lisbon"],
  ["portugal", "Europe/Lisbon"],
  ["rome", "Europe/Rome"],
  ["milan", "Europe/Rome"],
  ["naples", "Europe/Rome"],
  ["turin", "Europe/Rome"],
  ["florence", "Europe/Rome"],
  ["venice", "Europe/Rome"],
  ["amsterdam", "Europe/Amsterdam"],
  ["rotterdam", "Europe/Amsterdam"],
  ["netherlands", "Europe/Amsterdam"],
  ["brussels", "Europe/Brussels"],
  ["antwerp", "Europe/Brussels"],
  ["belgium", "Europe/Brussels"],
  ["zurich", "Europe/Zurich"],
  ["geneva", "Europe/Zurich"],
  ["bern", "Europe/Zurich"],
  ["switzerland", "Europe/Zurich"],
  ["vienna", "Europe/Vienna"],
  ["austria", "Europe/Vienna"],
  ["luxembourg", "Europe/Luxembourg"],
  ["monaco", "Europe/Monaco"],

  // Nordics and the Baltics
  ["stockholm", "Europe/Stockholm"],
  ["gothenburg", "Europe/Stockholm"],
  ["sweden", "Europe/Stockholm"],
  ["oslo", "Europe/Oslo"],
  ["bergen", "Europe/Oslo"],
  ["norway", "Europe/Oslo"],
  ["copenhagen", "Europe/Copenhagen"],
  ["denmark", "Europe/Copenhagen"],
  ["helsinki", "Europe/Helsinki"],
  ["finland", "Europe/Helsinki"],
  ["reykjavik", "Atlantic/Reykjavik"],
  ["iceland", "Atlantic/Reykjavik"],
  ["tallinn", "Europe/Tallinn"],
  ["riga", "Europe/Riga"],
  ["vilnius", "Europe/Vilnius"],

  // Eastern Europe, the Balkans and Turkiye
  ["warsaw", "Europe/Warsaw"],
  ["krakow", "Europe/Warsaw"],
  ["poland", "Europe/Warsaw"],
  ["prague", "Europe/Prague"],
  ["czechia", "Europe/Prague"],
  ["budapest", "Europe/Budapest"],
  ["hungary", "Europe/Budapest"],
  ["bucharest", "Europe/Bucharest"],
  ["romania", "Europe/Bucharest"],
  ["sofia", "Europe/Sofia"],
  ["belgrade", "Europe/Belgrade"],
  ["zagreb", "Europe/Zagreb"],
  ["ljubljana", "Europe/Ljubljana"],
  ["sarajevo", "Europe/Sarajevo"],
  ["skopje", "Europe/Skopje"],
  ["tirana", "Europe/Tirane"],
  ["athens", "Europe/Athens"],
  ["thessaloniki", "Europe/Athens"],
  ["greece", "Europe/Athens"],
  ["istanbul", "Europe/Istanbul"],
  ["constantinople", "Europe/Istanbul"],
  ["ankara", "Europe/Istanbul"],
  ["turkiye", "Europe/Istanbul"],
  ["turkey", "Europe/Istanbul"],
  ["moscow", "Europe/Moscow"],
  ["saint petersburg", "Europe/Moscow"],
  ["st petersburg", "Europe/Moscow"],
  ["leningrad", "Europe/Moscow"],
  ["kyiv", "Europe/Kyiv"],
  ["kiev", "Europe/Kyiv"],
  ["odesa", "Europe/Kyiv"],
  ["minsk", "Europe/Minsk"],
  ["chisinau", "Europe/Chisinau"],

  // Middle East and Central Asia
  ["jerusalem", "Asia/Jerusalem"],
  ["tel aviv", "Asia/Jerusalem"],
  ["israel", "Asia/Jerusalem"],
  ["beirut", "Asia/Beirut"],
  ["amman", "Asia/Amman"],
  ["damascus", "Asia/Damascus"],
  ["baghdad", "Asia/Baghdad"],
  ["dubai", "Asia/Dubai"],
  ["abu dhabi", "Asia/Dubai"],
  ["sharjah", "Asia/Dubai"],
  ["uae", "Asia/Dubai"],
  ["united arab emirates", "Asia/Dubai"],
  ["riyadh", "Asia/Riyadh"],
  ["jeddah", "Asia/Riyadh"],
  ["mecca", "Asia/Riyadh"],
  ["saudi arabia", "Asia/Riyadh"],
  ["doha", "Asia/Qatar"],
  ["kuwait city", "Asia/Kuwait"],
  ["manama", "Asia/Bahrain"],
  ["muscat", "Asia/Muscat"],
  ["tehran", "Asia/Tehran"],
  ["iran", "Asia/Tehran"],
  ["baku", "Asia/Baku"],
  ["tbilisi", "Asia/Tbilisi"],
  ["yerevan", "Asia/Yerevan"],
  ["tashkent", "Asia/Tashkent"],
  ["almaty", "Asia/Almaty"],
  ["astana", "Asia/Almaty"],
  ["bishkek", "Asia/Bishkek"],

  // South and Southeast Asia
  ["karachi", "Asia/Karachi"],
  ["lahore", "Asia/Karachi"],
  ["islamabad", "Asia/Karachi"],
  ["pakistan", "Asia/Karachi"],
  ["kabul", "Asia/Kabul"],
  ["delhi", "Asia/Kolkata"],
  ["new delhi", "Asia/Kolkata"],
  ["mumbai", "Asia/Kolkata"],
  ["bombay", "Asia/Kolkata"],
  ["bengaluru", "Asia/Kolkata"],
  ["bangalore", "Asia/Kolkata"],
  ["kolkata", "Asia/Kolkata"],
  ["calcutta", "Asia/Kolkata"],
  ["chennai", "Asia/Kolkata"],
  ["madras", "Asia/Kolkata"],
  ["hyderabad", "Asia/Kolkata"],
  ["pune", "Asia/Kolkata"],
  ["ahmedabad", "Asia/Kolkata"],
  ["jaipur", "Asia/Kolkata"],
  ["india", "Asia/Kolkata"],
  ["kathmandu", "Asia/Kathmandu"],
  ["dhaka", "Asia/Dhaka"],
  ["chittagong", "Asia/Dhaka"],
  ["bangladesh", "Asia/Dhaka"],
  ["colombo", "Asia/Colombo"],
  ["kandy", "Asia/Colombo"],
  ["sri lanka", "Asia/Colombo"],
  ["yangon", "Asia/Yangon"],
  ["rangoon", "Asia/Yangon"],
  ["bangkok", "Asia/Bangkok"],
  ["thailand", "Asia/Bangkok"],
  ["hanoi", "Asia/Ho_Chi_Minh"],
  ["ho chi minh city", "Asia/Ho_Chi_Minh"],
  ["saigon", "Asia/Ho_Chi_Minh"],
  ["vietnam", "Asia/Ho_Chi_Minh"],
  ["phnom penh", "Asia/Phnom_Penh"],
  ["vientiane", "Asia/Vientiane"],
  ["kuala lumpur", "Asia/Kuala_Lumpur"],
  ["penang", "Asia/Kuala_Lumpur"],
  ["malaysia", "Asia/Kuala_Lumpur"],
  ["singapore", "Asia/Singapore"],
  ["jakarta", "Asia/Jakarta"],
  ["surabaya", "Asia/Jakarta"],
  ["bali", "Asia/Makassar"],
  ["denpasar", "Asia/Makassar"],
  ["indonesia", "Asia/Jakarta"],
  ["manila", "Asia/Manila"],
  ["quezon city", "Asia/Manila"],
  ["philippines", "Asia/Manila"],

  // East Asia
  ["hong kong", "Asia/Hong_Kong"],
  ["beijing", "Asia/Shanghai"],
  ["peking", "Asia/Shanghai"],
  ["shanghai", "Asia/Shanghai"],
  ["shenzhen", "Asia/Shanghai"],
  ["guangzhou", "Asia/Shanghai"],
  ["canton", "Asia/Shanghai"],
  ["chengdu", "Asia/Shanghai"],
  ["taipei", "Asia/Taipei"],
  ["taiwan", "Asia/Taipei"],
  ["seoul", "Asia/Seoul"],
  ["busan", "Asia/Seoul"],
  ["incheon", "Asia/Seoul"],
  ["south korea", "Asia/Seoul"],
  ["korea", "Asia/Seoul"],
  ["tokyo", "Asia/Tokyo"],
  ["osaka", "Asia/Tokyo"],
  ["kyoto", "Asia/Tokyo"],
  ["yokohama", "Asia/Tokyo"],
  ["nagoya", "Asia/Tokyo"],
  ["sapporo", "Asia/Tokyo"],
  ["fukuoka", "Asia/Tokyo"],
  ["japan", "Asia/Tokyo"],
  ["ulaanbaatar", "Asia/Ulaanbaatar"],

  // Africa
  ["cairo", "Africa/Cairo"],
  ["alexandria", "Africa/Cairo"],
  ["egypt", "Africa/Cairo"],
  ["casablanca", "Africa/Casablanca"],
  ["rabat", "Africa/Casablanca"],
  ["marrakesh", "Africa/Casablanca"],
  ["morocco", "Africa/Casablanca"],
  ["algiers", "Africa/Algiers"],
  ["tunis", "Africa/Tunis"],
  ["tripoli", "Africa/Tripoli"],
  ["lagos", "Africa/Lagos"],
  ["abuja", "Africa/Lagos"],
  ["nigeria", "Africa/Lagos"],
  ["accra", "Africa/Accra"],
  ["ghana", "Africa/Accra"],
  ["nairobi", "Africa/Nairobi"],
  ["mombasa", "Africa/Nairobi"],
  ["kenya", "Africa/Nairobi"],
  ["addis ababa", "Africa/Addis_Ababa"],
  ["ethiopia", "Africa/Addis_Ababa"],
  ["johannesburg", "Africa/Johannesburg"],
  ["cape town", "Africa/Johannesburg"],
  ["durban", "Africa/Johannesburg"],
  ["pretoria", "Africa/Johannesburg"],
  ["south africa", "Africa/Johannesburg"],
  ["dakar", "Africa/Dakar"],
  ["kinshasa", "Africa/Kinshasa"],
  ["luanda", "Africa/Luanda"],
  ["harare", "Africa/Harare"],
  ["maputo", "Africa/Maputo"],
  ["dar es salaam", "Africa/Dar_es_Salaam"],

  // Australia, New Zealand and the Pacific
  ["sydney", "Australia/Sydney"],
  ["canberra", "Australia/Sydney"],
  ["newcastle australia", "Australia/Sydney"],
  ["melbourne", "Australia/Melbourne"],
  ["brisbane", "Australia/Brisbane"],
  ["gold coast", "Australia/Brisbane"],
  ["perth", "Australia/Perth"],
  ["adelaide", "Australia/Adelaide"],
  ["darwin", "Australia/Darwin"],
  ["hobart", "Australia/Hobart"],
  ["auckland", "Pacific/Auckland"],
  ["wellington", "Pacific/Auckland"],
  ["christchurch", "Pacific/Auckland"],
  ["new zealand", "Pacific/Auckland"],
  ["suva", "Pacific/Fiji"],
  ["fiji", "Pacific/Fiji"],
  ["guam", "Pacific/Guam"],
  ["papeete", "Pacific/Tahiti"],
];

// Some IANA zones have a modern id and a legacy link id (for example
// Asia/Kolkata and Asia/Calcutta). The pair list is written with the modern
// id; these links let the reverse lookup answer for whichever id the runtime
// reports.
const ZONE_ID_LINKS: Record<string, string[]> = {
  "Asia/Kathmandu": ["Asia/Katmandu"],
  "Asia/Katmandu": ["Asia/Kathmandu"],
  "Asia/Kolkata": ["Asia/Calcutta"],
  "Asia/Calcutta": ["Asia/Kolkata"],
  "Asia/Ho_Chi_Minh": ["Asia/Saigon"],
  "Asia/Saigon": ["Asia/Ho_Chi_Minh"],
  "Asia/Yangon": ["Asia/Rangoon"],
  "Asia/Rangoon": ["Asia/Yangon"],
  "Europe/Kyiv": ["Europe/Kiev"],
  "Europe/Kiev": ["Europe/Kyiv"],
  "Europe/Istanbul": ["Asia/Istanbul"],
  "Asia/Istanbul": ["Europe/Istanbul"],
  "Pacific/Chuuk": ["Pacific/Truk"],
  "Pacific/Truk": ["Pacific/Chuuk"],
  "Pacific/Pohnpei": ["Pacific/Ponape"],
  "Pacific/Ponape": ["Pacific/Pohnpei"],
  "America/Argentina/Buenos_Aires": ["America/Buenos_Aires"],
  "America/Buenos_Aires": ["America/Argentina/Buenos_Aires"],
  "America/Argentina/Cordoba": ["America/Cordoba"],
  "America/Cordoba": ["America/Argentina/Cordoba"],
  "America/Indiana/Indianapolis": ["America/Indianapolis"],
  "America/Indianapolis": ["America/Indiana/Indianapolis"],
  "America/Kentucky/Louisville": ["America/Louisville"],
  "America/Louisville": ["America/Kentucky/Louisville"],
};

// Fold once at module load so search is a plain string compare. A place may
// repeat; collect every zone it is listed against without inventing an order.
const PLACES_BY_ZONE = new Map<string, string[]>();
const ZONES_BY_PLACE = new Map<string, string[]>();
for (const [place, zoneId] of PLACE_ZONE_PAIRS) {
  const folded = foldPlaceText(place);
  if (!folded) continue;
  const zoneList = PLACES_BY_ZONE.get(zoneId);
  if (zoneList) {
    if (!zoneList.includes(place)) zoneList.push(place);
  } else {
    PLACES_BY_ZONE.set(zoneId, [place]);
  }
  const placeZones = ZONES_BY_PLACE.get(folded);
  if (placeZones) {
    if (!placeZones.includes(zoneId)) placeZones.push(zoneId);
  } else {
    ZONES_BY_PLACE.set(folded, [zoneId]);
  }
}

/** Place names (as written) that resolve to a zone, in index order. */
export function zonePlaceNames(zoneId: string): readonly string[] {
  const direct = PLACES_BY_ZONE.get(zoneId);
  const linked = Object.prototype.hasOwnProperty.call(ZONE_ID_LINKS, zoneId)
    ? ZONE_ID_LINKS[zoneId]
    : undefined;
  if (!linked || linked.length === 0) return direct ?? [];
  const names = new Set(direct ?? []);
  for (const linkedId of linked) {
    for (const place of PLACES_BY_ZONE.get(linkedId) ?? []) names.add(place);
  }
  return [...names];
}

/** Zone ids a place name can mean; empty for an unknown place. */
export function placeZoneIds(place: string): readonly string[] {
  return ZONES_BY_PLACE.get(foldPlaceText(place)) ?? [];
}

/**
 * Zone ids whose place names match a query token as an exact value, a prefix
 * or a substring, in that rank order. Used to prove the index directly; the
 * picker itself reads place names through `zoneSearchTerms`.
 */
export function searchPlaceZones(query: string): string[] {
  const token = foldPlaceText(query);
  if (!token) return [];
  const exact: string[] = [];
  const prefix: string[] = [];
  const partial: string[] = [];
  for (const [place, zoneIds] of ZONES_BY_PLACE) {
    const bucket =
      place === token
        ? exact
        : place.startsWith(token)
          ? prefix
          : place.includes(token)
            ? partial
            : null;
    if (!bucket) continue;
    for (const zoneId of zoneIds) {
      if (!bucket.includes(zoneId)) bucket.push(zoneId);
    }
  }
  return [...new Set([...exact, ...prefix, ...partial])];
}
