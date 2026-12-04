export type Airport = {
  code: string;
  city: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  /** extra words the intent parser should recognise for this city */
  aliases?: string[];
};

export const AIRPORTS: Airport[] = [
  // India
  { code: "DEL", city: "New Delhi", name: "Indira Gandhi International", country: "India", lat: 28.5562, lng: 77.1, aliases: ["delhi", "new delhi", "ncr"] },
  { code: "BOM", city: "Mumbai", name: "Chhatrapati Shivaji Maharaj International", country: "India", lat: 19.0896, lng: 72.8656, aliases: ["mumbai", "bombay"] },
  { code: "BLR", city: "Bengaluru", name: "Kempegowda International", country: "India", lat: 13.1986, lng: 77.7066, aliases: ["bengaluru", "bangalore", "blr"] },
  { code: "MAA", city: "Chennai", name: "Chennai International", country: "India", lat: 12.9941, lng: 80.1709, aliases: ["chennai", "madras"] },
  { code: "CCU", city: "Kolkata", name: "Netaji Subhas Chandra Bose International", country: "India", lat: 22.6547, lng: 88.4467, aliases: ["kolkata", "calcutta"] },
  { code: "HYD", city: "Hyderabad", name: "Rajiv Gandhi International", country: "India", lat: 17.2403, lng: 78.4294, aliases: ["hyderabad"] },
  { code: "GOI", city: "Goa", name: "Dabolim Airport", country: "India", lat: 15.3808, lng: 73.8314, aliases: ["goa", "panaji", "dabolim"] },
  { code: "COK", city: "Kochi", name: "Cochin International", country: "India", lat: 10.152, lng: 76.4019, aliases: ["kochi", "cochin"] },
  { code: "AMD", city: "Ahmedabad", name: "Sardar Vallabhbhai Patel International", country: "India", lat: 23.0772, lng: 72.6347, aliases: ["ahmedabad"] },
  { code: "PNQ", city: "Pune", name: "Pune Airport", country: "India", lat: 18.5821, lng: 73.9197, aliases: ["pune", "poona"] },
  { code: "JAI", city: "Jaipur", name: "Jaipur International", country: "India", lat: 26.8242, lng: 75.8122, aliases: ["jaipur"] },
  { code: "LKO", city: "Lucknow", name: "Chaudhary Charan Singh International", country: "India", lat: 26.7606, lng: 80.8893, aliases: ["lucknow"] },
  { code: "GAU", city: "Guwahati", name: "Lokpriya Gopinath Bordoloi International", country: "India", lat: 26.1061, lng: 91.5859, aliases: ["guwahati"] },
  { code: "IXC", city: "Chandigarh", name: "Chandigarh International", country: "India", lat: 30.6735, lng: 76.7885, aliases: ["chandigarh"] },
  { code: "TRV", city: "Thiruvananthapuram", name: "Trivandrum International", country: "India", lat: 8.4821, lng: 76.9201, aliases: ["thiruvananthapuram", "trivandrum"] },
  { code: "VNS", city: "Varanasi", name: "Lal Bahadur Shastri International", country: "India", lat: 25.4524, lng: 82.8593, aliases: ["varanasi", "banaras", "benares"] },
  { code: "PAT", city: "Patna", name: "Jay Prakash Narayan International", country: "India", lat: 25.5913, lng: 85.088, aliases: ["patna"] },
  { code: "BBI", city: "Bhubaneswar", name: "Biju Patnaik International", country: "India", lat: 20.2444, lng: 85.8178, aliases: ["bhubaneswar"] },
  { code: "SXR", city: "Srinagar", name: "Sheikh ul-Alam International", country: "India", lat: 33.9871, lng: 74.7742, aliases: ["srinagar", "kashmir"] },
  { code: "IXB", city: "Bagdogra", name: "Bagdogra Airport", country: "India", lat: 26.6812, lng: 88.3286, aliases: ["bagdogra", "siliguri", "darjeeling"] },
  { code: "NAG", city: "Nagpur", name: "Dr. Babasaheb Ambedkar International", country: "India", lat: 21.0922, lng: 79.0472, aliases: ["nagpur"] },
  { code: "IDR", city: "Indore", name: "Devi Ahilya Bai Holkar Airport", country: "India", lat: 22.7218, lng: 75.8011, aliases: ["indore"] },
  { code: "ATQ", city: "Amritsar", name: "Sri Guru Ram Dass Jee International", country: "India", lat: 31.7096, lng: 74.7973, aliases: ["amritsar"] },
  { code: "CJB", city: "Coimbatore", name: "Coimbatore International", country: "India", lat: 11.03, lng: 77.0434, aliases: ["coimbatore"] },
  { code: "VTZ", city: "Visakhapatnam", name: "Visakhapatnam Airport", country: "India", lat: 17.7212, lng: 83.2245, aliases: ["visakhapatnam", "vizag"] },
  // International
  { code: "DXB", city: "Dubai", name: "Dubai International", country: "UAE", lat: 25.2532, lng: 55.3657, aliases: ["dubai"] },
  { code: "SIN", city: "Singapore", name: "Singapore Changi", country: "Singapore", lat: 1.3644, lng: 103.9915, aliases: ["singapore"] },
  { code: "BKK", city: "Bangkok", name: "Suvarnabhumi Airport", country: "Thailand", lat: 13.69, lng: 100.7501, aliases: ["bangkok", "thailand"] },
  { code: "LHR", city: "London", name: "Heathrow Airport", country: "UK", lat: 51.47, lng: -0.4543, aliases: ["london", "heathrow"] },
  { code: "JFK", city: "New York", name: "John F. Kennedy International", country: "USA", lat: 40.6413, lng: -73.7781, aliases: ["new york", "nyc"] },
  { code: "DOH", city: "Doha", name: "Hamad International", country: "Qatar", lat: 25.2731, lng: 51.6081, aliases: ["doha", "qatar"] },
  { code: "KUL", city: "Kuala Lumpur", name: "Kuala Lumpur International", country: "Malaysia", lat: 2.7456, lng: 101.7072, aliases: ["kuala lumpur", "malaysia"] },
  { code: "CDG", city: "Paris", name: "Charles de Gaulle", country: "France", lat: 49.0097, lng: 2.5479, aliases: ["paris"] },
  { code: "FRA", city: "Frankfurt", name: "Frankfurt am Main", country: "Germany", lat: 50.0379, lng: 8.5622, aliases: ["frankfurt", "germany"] },
  { code: "NRT", city: "Tokyo", name: "Narita International", country: "Japan", lat: 35.772, lng: 140.3929, aliases: ["tokyo", "japan", "narita"] },
];

const BY_CODE = new Map(AIRPORTS.map((a) => [a.code, a]));

export function getAirport(code: string | null | undefined): Airport | undefined {
  if (!code) return undefined;
  return BY_CODE.get(code.toUpperCase());
}

export function isDomestic(a: Airport) {
  return a.country === "India";
}

/** Great-circle distance in km. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Simple ranked search used by the airport picker. */
export function searchAirports(query: string, limit = 8): Airport[] {
  const q = query.trim().toLowerCase();
  if (!q) return AIRPORTS.slice(0, limit);
  const scored = AIRPORTS.map((a) => {
    let score = 0;
    if (a.code.toLowerCase() === q) score = 100;
    else if (a.city.toLowerCase().startsWith(q)) score = 80;
    else if (a.aliases?.some((x) => x.startsWith(q))) score = 70;
    else if (a.code.toLowerCase().startsWith(q)) score = 60;
    else if (a.city.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)) score = 40;
    else if (a.country.toLowerCase().includes(q)) score = 20;
    return { a, score };
  })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score);
  return scored.slice(0, limit).map((x) => x.a);
}
