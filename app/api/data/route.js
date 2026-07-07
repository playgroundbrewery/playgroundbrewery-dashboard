import { NextResponse } from "next/server";
import { batchGetRanges } from "@/lib/googleSheets";

const TANK_FIELDS = ["id", "beer", "stage", "progress", "daysLeft"];
const STOCK_FIELDS = ["name", "unit", "currentStock"];
const RECIPE_FIELDS = ["beer", "name", "qty", "unit"];

function rowsToObjects(rows, fields) {
  const data = rows.slice(1); // 헤더 행 제외
  return data
    .filter((r) => r && r.length && String(r[0] ?? "").trim() !== "")
    .map((r) => {
      const obj = {};
      fields.forEach((f, i) => (obj[f] = r[i] ?? ""));
      return obj;
    });
}

export const dynamic = "force-dynamic"; // 항상 최신 시트 데이터를 읽도록 캐시 방지

export async function GET() {
  try {
    const [tankRows, stockRows, recipeRows] = await batchGetRanges([
      "Tanks!A1:E2000",
      "Stock!A1:C2000",
      "Recipes!A1:D2000",
    ]);

    const tanks = rowsToObjects(tankRows, TANK_FIELDS).map((t) => ({
      id: t.id,
      beer: t.beer,
      stage: t.stage,
      progress: Number(t.progress) || 0,
      daysLeft: Number(t.daysLeft) || 0,
    }));

    const stock = {};
    rowsToObjects(stockRows, STOCK_FIELDS).forEach((s) => {
      stock[s.name] = { unit: s.unit || "kg", currentStock: Number(s.currentStock) || 0 };
    });

    const recipes = {};
    rowsToObjects(recipeRows, RECIPE_FIELDS).forEach((r) => {
      if (!r.beer) return;
      if (!recipes[r.beer]) recipes[r.beer] = [];
      recipes[r.beer].push({ name: r.name, qty: Number(r.qty) || 0, unit: r.unit || "kg" });
    });

    return NextResponse.json({
      tanks,
      stock,
      recipes,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || "데이터를 불러오지 못했습니다." }, { status: 500 });
  }
}
