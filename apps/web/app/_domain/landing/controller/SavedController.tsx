"use client";
import type { Difficulty } from "@drumrumrum/contracts";
import { Timer } from "lucide-react";
import { useState } from "react";
import NavigationView from "@/_components/NavigationView";
import SavedListController from "@/_domain/landing/controller/SavedListController";
import type { Track } from "@/_domain/landing/types";
import CatalogBoundaryView from "@/_domain/landing/view/CatalogBoundaryView";
import DifficultyFilterView from "@/_domain/landing/view/DifficultyFilterView";
import MetronomeView from "@/_domain/landing/view/MetronomeView";
export default function SavedController() {
  const [level, setLevel] = useState<Difficulty | "">("");
  const [player, setPlayer] = useState<Track | null | undefined>();
  return (
    <>
      <NavigationView current="saved">
        <button type="button" onClick={() => setPlayer(null)}>
          <Timer />
          메트로놈
        </button>
      </NavigationView>
      <div className="landing">
        <main>
          <section className="wrap library">
            <div className="row">
              <h1>내 악보함</h1>
            </div>
            <DifficultyFilterView level={level} onSelectLevel={setLevel} />
            <CatalogBoundaryView>
              <SavedListController level={level} onOpenMetronome={setPlayer} />
            </CatalogBoundaryView>
          </section>
        </main>
        <footer className="wrap">
          내 악보함은 이 브라우저에만 저장돼요. 커버는 예시 이미지예요.
        </footer>
        {player !== undefined && (
          <MetronomeView track={player} onClose={() => setPlayer(undefined)} />
        )}
      </div>
    </>
  );
}
