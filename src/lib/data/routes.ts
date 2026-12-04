/** Route lists shared by the landing page, flight-number lookup and "Live right now". */
export const POPULAR_ROUTES: Array<[from: string, to: string, color: string]> = [
  ["DEL", "BOM", "#0770E3"],
  ["BOM", "GOI", "#00A698"],
  ["BLR", "DEL", "#FF690F"],
  ["DEL", "SXR", "#05203C"],
  ["MAA", "COK", "#FEBB02"],
  ["BOM", "DXB", "#E5484D"],
  ["HYD", "BLR", "#0b3260"],
  ["DEL", "SIN", "#00A698"],
];

/** Extra busy routes, including long-haul, so something is always in the air (day or night). */
export const TRACKING_ROUTES: Array<[string, string]> = [
  ...POPULAR_ROUTES.map(([a, b]) => [a, b] as [string, string]),
  ["BOM", "DEL"],
  ["DEL", "BLR"],
  ["CCU", "DEL"],
  ["BLR", "CCU"],
  ["DEL", "LHR"],
  ["BOM", "LHR"],
  ["DEL", "JFK"],
  ["BOM", "JFK"],
  ["DEL", "NRT"],
  ["BLR", "SIN"],
  ["DEL", "CDG"],
  ["BOM", "FRA"],
  ["MAA", "KUL"],
  ["DEL", "DOH"],
  ["HYD", "DXB"],
  ["COK", "DXB"],
];
