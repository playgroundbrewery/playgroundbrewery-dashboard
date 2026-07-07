import { NextResponse } from "next/server";
import { signSession } from "@/lib/auth";

// EDITOR_PASSCODES 환경변수 예시(Vercel/​.env.local에 문자열 그대로 저장):
// {"홍길동":"3781","김철수":"9042","양조팀장":"5510"}
// -> 여기 등록된 이름+코드 조합을 아는 사람만 "편집 모드"로 로그인할 수 있다.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const { name, passcode } = body || {};

  let editors = {};
  try {
    editors = JSON.parse(process.env.EDITOR_PASSCODES || "{}");
  } catch {
    return NextResponse.json(
      { error: "서버의 EDITOR_PASSCODES 환경변수 형식이 올바르지 않습니다." },
      { status: 500 }
    );
  }

  if (!name || !passcode || editors[name] !== passcode) {
    return NextResponse.json({ error: "이름 또는 편집 코드가 올바르지 않습니다." }, { status: 401 });
  }

  const token = signSession({ name, role: "editor" });
  return NextResponse.json({ token, name, role: "editor" });
}
