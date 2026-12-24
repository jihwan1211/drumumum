import { Suspense } from "react";
import NavigationView from "@/_components/NavigationView";
import ScoreViewerController from "@/_domain/scoreViewer/controller/ScoreViewerController";
import ScoreLoadingView from "@/_domain/scoreViewer/view/ScoreLoadingView";
import song from "@/song.json";
export default function Page() {
  return (
    <>
      <NavigationView current="score" />
      <Suspense fallback={<ScoreLoadingView />}>
        <ScoreViewerController song={song} />
      </Suspense>
    </>
  );
}
