"use client";
import type { Difficulty } from "@drumrumrum/contracts";
import { Timer } from "lucide-react";
import { useState } from "react";
import NavigationView from "@/_components/NavigationView";
import { useCatalog } from "@/_domain/landing/hooks/api/useCatalog";
import { useBookmarks } from "@/_domain/landing/hooks/useBookmarks";
import type { Track } from "@/_domain/landing/types";
import MetronomeView from "@/_domain/landing/view/MetronomeView";
import TrackListView from "@/_domain/landing/view/TrackListView";
export default function SavedController() {
  const [level, setLevel] = useState<Difficulty | "">("");
  const [player, setPlayer] = useState<Track | null | undefined>();
  const { page, status, retry } = useCatalog("", level, true);
  const { ids, toggle } = useBookmarks(
    !level && status === "ready" ? page.items : undefined,
  );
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
            <TrackListView
              songs={page.items.filter((song) => ids.includes(song.songId))}
              status={status}
              level={level}
              bookmarkIds={ids}
              emptyMessage={
                level && ids.length
                  ? "이 난이도로 저장한 악보가 없어요."
                  : "저장한 악보가 없어요."
              }
              onSelectLevel={setLevel}
              onToggleBookmark={toggle}
              onOpenMetronome={setPlayer}
              onRetry={retry}
            />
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
