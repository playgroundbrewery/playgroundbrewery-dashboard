import jwt from "jsonwebtoken";

const SECRET = process.env.SESSION_SECRET || "dev-only-change-me";

export function signSession(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: "12h" });
}

export function verifySession(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}

// API 라우트에서 "편집 권한이 있는 요청인지"를 확인할 때 사용.
// 요청 헤더의 Authorization: Bearer <token> 을 검증하고, role이 editor인 경우에만 통과시킨다.
export function requireEditor(request) {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace("Bearer ", "").trim();
  if (!token) return null;
  const session = verifySession(token);
  if (!session || session.role !== "editor") return null;
  return session;
}
