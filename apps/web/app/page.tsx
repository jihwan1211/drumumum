import { Drum } from "lucide-react";
import song from "./song.json";
import HelpView from "./_domain/scoreViewer/view/HelpView";
import ScoreViewerController from "./_domain/scoreViewer/controller/ScoreViewerController";
export default function Page() {
  return (
    <>
      <header>
        <nav>
          <div className="logo">
            <Drum size={32} strokeWidth={2.5} />
            drumrumrum
          </div>
          <b>악보 뷰어</b>

          <HelpView />
        </nav>
      </header>
      <ScoreViewerController song={song} />
    </>
  );
}
