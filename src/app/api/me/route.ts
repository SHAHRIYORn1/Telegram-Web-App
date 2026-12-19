import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/telegram";

export async function GET(req: Request) {
  const { user, isAdmin, effectiveUserId } = getRequestUser(req);
  return NextResponse.json({
    user,
    isAdmin,
    effectiveUserId,
  });
}
