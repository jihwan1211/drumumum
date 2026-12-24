import LandingController from "@/_domain/landing/controller/LandingController";
import "@/_domain/landing/landing.css";
export const metadata = {
  title: "Drumly | 무료 드럼 악보 검색과 인쇄",
  description:
    "원하는 드럼 악보를 무료로 찾아보세요. 바로 출력하거나 악보를 보면서 연습할 수 있어요.",
};
export default function Page() {
  return <LandingController />;
}
