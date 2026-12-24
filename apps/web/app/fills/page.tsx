import NavigationView from "@/_components/NavigationView";
import FillsController from "@/_domain/fills/controller/FillsController";
import { practice } from "@/_domain/fills/practice";
export const metadata = { title: "필인 연습 | Drumly" };
export default function Page() {
  return (
    <>
      <NavigationView current="fills" />
      <FillsController practice={practice} />
    </>
  );
}
