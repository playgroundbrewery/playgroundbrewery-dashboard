import "./globals.css";

export const metadata = {
  title: "Playground Brewery Dashboard",
  description: "양조장 생산 및 재고 관리 대시보드",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
