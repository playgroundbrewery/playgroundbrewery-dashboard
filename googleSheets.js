import { google } from "googleapis";

// Vercel 무료 플랜은 서버가 상태를 저장하지 않으므로(요청마다 인스턴스가 새로 뜰 수 있음),
// 모든 데이터는 Google Sheets에 저장하고 매 요청마다 다시 읽고/쓴다.

let sheetsClient = null;

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY || "";
  const key = rawKey.replace(/\\n/g, "\n"); // Vercel 환경변수에는 개행이 \n 문자열로 저장되므로 복원

  if (!email || !key) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY 환경변수가 설정되지 않았습니다. README를 참고해 설정해주세요."
    );
  }

  return new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

export function getSheetsClient() {
  if (!sheetsClient) {
    sheetsClient = google.sheets({ version: "v4", auth: getAuth() });
  }
  return sheetsClient;
}

export function getSheetId() {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) {
    throw new Error("GOOGLE_SHEET_ID 환경변수가 설정되지 않았습니다.");
  }
  return id;
}

// 여러 범위를 한 번의 API 호출로 읽어서 할당량을 아낀다.
export async function batchGetRanges(ranges) {
  const sheets = getSheetsClient();
  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: getSheetId(),
    ranges,
  });
  return res.data.valueRanges.map((vr) => vr.values || []);
}

async function clearRange(range) {
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.clear({
    spreadsheetId: getSheetId(),
    range,
  });
}

async function writeRange(range, values) {
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId: getSheetId(),
    range,
    valueInputOption: "USER_ENTERED",
    requestBody: { values },
  });
}

// 탱크/재고/레시피는 데이터 양이 작으므로(수십 행) 매번 시트 전체를 지우고 다시 쓴다.
// -> 행 추가/삭제/순서 변경을 신경 쓸 필요가 없어 로직이 매우 단순해진다.
export async function replaceSheetData(sheetName, headerRow, rows) {
  await clearRange(`${sheetName}!A1:Z2000`);
  await writeRange(`${sheetName}!A1`, [headerRow, ...rows]);
}
