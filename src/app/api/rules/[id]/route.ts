import { NextRequest, NextResponse } from "next/server";
import { rules } from "@/lib/ruleEngine";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!rules.has(id)) {
    return NextResponse.json({ success: false, error: "Rule not found" }, { status: 404 });
  }
  rules.delete(id);
  return NextResponse.json({ success: true, id });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const rule = rules.get(id);
  if (!rule) {
    return NextResponse.json({ success: false, error: "Rule not found" }, { status: 404 });
  }
  const body = await req.json();
  if (typeof body.enabled === "boolean") {
    rule.enabled = body.enabled;
  }
  if (body.name) rule.name = body.name;
  rules.set(id, rule);
  return NextResponse.json({ success: true, rule });
}
