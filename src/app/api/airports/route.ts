import { AIRPORTS, searchAirports } from "@/lib/data/airports";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q");
  return Response.json({ airports: q ? searchAirports(q, 10) : AIRPORTS });
}
