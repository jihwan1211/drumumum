import "pretendard/dist/web/variable/pretendardvariable.css";
import "./style.css";
export const metadata = {
  title: "Drumrumrum | 드럼 악보 뷰어",
  description: "난이도별 드럼 악보를 연습하고 인쇄하세요.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
