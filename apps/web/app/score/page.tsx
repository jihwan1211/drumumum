import NavigationView from "../_components/NavigationView";
import ScoreViewerController from "../_domain/scoreViewer/controller/ScoreViewerController";
import song from "../song.json";
export default function Page() {
  return (
    <>
      <NavigationView />
      <ScoreViewerController song={song} />
    </>
  );
}
