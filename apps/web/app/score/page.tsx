import { Suspense } from "react";
import NavigationView from "@/_components/NavigationView";
import ScoreViewerController from "@/_domain/scoreViewer/controller/ScoreViewerController";
import song from "@/song.json";
export default function Page() {
  return (
    <>
      <NavigationView current="score" />
      <Suspense fallback={<main role="status">악보를 불러오는 중이에요.</main>}>
        <ScoreViewerController song={song} />
      </Suspense>
    </>
  );
}
