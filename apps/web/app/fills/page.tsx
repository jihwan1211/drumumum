import FillsController from "../_domain/fills/controller/FillsController";
import NavigationView from "../_components/NavigationView";
import { practice } from "../_domain/fills/practice";
export const metadata = { title: "필인 연습 | drumrumrum" };
export default function Page() {
  return (
    <>
      <NavigationView fills />
      <FillsController practice={practice} />
    </>
  );
}
