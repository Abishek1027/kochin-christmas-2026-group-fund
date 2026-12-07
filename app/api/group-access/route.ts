import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server Supabase configuration is missing.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function codeIsValid(value: unknown) {
  const expected = process.env.GROUP_ACCESS_CODE;
  if (typeof value !== "string" || !expected || value.length === 0) return false;
  const supplied = Buffer.from(value);
  const configured = Buffer.from(expected);
  return supplied.length === configured.length && timingSafeEqual(supplied, configured);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!codeIsValid(body.code)) {
      return NextResponse.json({ error: "That group access code is not correct." }, { status: 401 });
    }

    const admin = adminClient();
    const { data: group, error: groupError } = await admin
      .from("trip_groups").select("id,name").order("created_at", { ascending: true }).limit(1).single();
    if (groupError || !group) {
      return NextResponse.json({ error: "The trip group could not be found. Check the Supabase setup." }, { status: 404 });
    }

    if (body.action === "roster") {
      const { data: members, error } = await admin
        .from("members").select("id,display_name").eq("group_id", group.id).order("created_at");
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ members: (members || []).map((m) => ({ id: m.id, name: m.display_name, available: true })) });
    }

    if (body.action === "claim") {
      const memberId = body.memberId;
      const accessToken = body.accessToken;
      if (typeof memberId !== "string" || typeof accessToken !== "string") {
        return NextResponse.json({ error: "Choose your name and try again." }, { status: 400 });
      }
      const { data: authData, error: authError } = await admin.auth.getUser(accessToken);
      if (authError || !authData.user) return NextResponse.json({ error: "Your sign-in session is invalid. Please try again." }, { status: 401 });

      const { data: member, error: memberError } = await admin
        .from("members").select("id,group_id,display_name,role")
        .eq("id", memberId).eq("group_id", group.id).maybeSingle();
      if (memberError) return NextResponse.json({ error: memberError.message }, { status: 500 });
      if (!member) return NextResponse.json({ error: "That member does not belong to this trip." }, { status: 404 });

      // Each browser/device has its own Supabase anonymous user. Multiple users may
      // map to the same roster member, so member identity is no longer a one-time claim.
      const { error: linkError } = await admin.from("member_sessions").upsert({
        group_id: group.id,
        member_id: member.id,
        user_id: authData.user.id,
      }, { onConflict: "group_id,user_id" });
      if (linkError) return NextResponse.json({ error: linkError.message }, { status: 500 });

      return NextResponse.json({ member });
    }

    return NextResponse.json({ error: "Unsupported request." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
