import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBankBonuses,
  getCreditScores,
  getInquiries,
  getPlayers,
  getPointBalanceHistory,
  getRedemptions,
  getReferrals,
  getUserCards,
  getValuationOverrides,
} from "@/lib/data";

export const dynamic = "force-dynamic";

export function GET() {
  const user = getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = {
    exported_at: new Date().toISOString(),
    user: { name: user.name, email: user.email },
    players: getPlayers(user.id),
    cards: getUserCards(user.id),
    inquiries: getInquiries(user.id),
    credit_scores: getCreditScores(user.id),
    point_balances: getPointBalanceHistory(user.id),
    valuations: Object.fromEntries(getValuationOverrides(user.id)),
    redemptions: getRedemptions(user.id),
    referrals: getReferrals(user.id),
    bank_bonuses: getBankBonuses(user.id),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="spendthrift-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
