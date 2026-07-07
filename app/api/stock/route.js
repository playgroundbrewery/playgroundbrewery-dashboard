import { NextResponse } from "next/server";
import { requireEditor } from "@/lib/auth";
import { replaceSheetData } from "@/lib/googleSheets";

export async function POST(request) {
  const session = requireEditor(request);
  if (!session) {
    return NextResponse.json({ error: "편집 권한이 없습니다. 로그인이 필요해요." }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const { stock } = body || {};
  if (!stock || typeof stock !== "object") {
    return NextResponse.json({ error: "stock 객체가 필요합니다." }, { status: 400 });
  }

  const rows = Object.entries(stock).map(([name, v]) => [name, v.unit, v.currentStock]);

  try {
    await replaceSheetData("Stock", ["name", "unit", "currentStock"], rows);
    return NextResponse.json({ ok: true, by: session.name });
  } catch (err) {
    return NextResponse.json({ error: err.message || "저장에 실패했습니다." }, { status: 500 });
  }
}
