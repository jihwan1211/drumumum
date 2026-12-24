import SavedController from "@/_domain/landing/controller/SavedController";
import "@/_domain/landing/landing.css";
export const metadata = {
  title: "내 악보함 | Drumly",
  description: "저장한 드럼 악보를 모아 보고 바로 연습하세요.",
};
export default function Page() {
  return <SavedController />;
}
