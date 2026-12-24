import "pretendard/dist/web/variable/pretendardvariable.css";
import QueryProvider from "@/_components/QueryProvider";
import "@/style.css";
export const metadata = {
  title: "악보 뷰어 | Drumly",
  description: "난이도별 드럼 악보를 연습하고 인쇄하세요.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
