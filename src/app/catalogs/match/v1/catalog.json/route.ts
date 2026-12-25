import { MATCH_CATALOG } from '@/lib/match/a2ui'

export const dynamic = 'force-static'

export function GET() {
  return Response.json(MATCH_CATALOG)
}
