"use client";
import type { Difficulty } from "@drumrumrum/contracts";
import { Timer } from "lucide-react";
import { useRef, useState } from "react";
import NavigationView from "@/_components/NavigationView";
import CatalogListController from "@/_domain/landing/controller/CatalogListController";
import { useCatalogPreview } from "@/_domain/landing/hooks/api/useCatalogPreview";
import { useBookmarks } from "@/_domain/landing/hooks/useBookmarks";
import type { Track } from "@/_domain/landing/types";
import CatalogBoundaryView from "@/_domain/landing/view/CatalogBoundaryView";
import DifficultyFilterView from "@/_domain/landing/view/DifficultyFilterView";
import MetronomeView from "@/_domain/landing/view/MetronomeView";
import SearchView from "@/_domain/landing/view/SearchView";
export default function LandingController() {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<Difficulty | "">("");
  const [player, setPlayer] = useState<Track | null | undefined>();
  const { tags, completeCatalog } = useCatalogPreview();
  const { ids, toggle } = useBookmarks(completeCatalog);
  const library = useRef<HTMLElement>(null);
  const show = (value = "") => {
    setQuery(value.trim());
    setLevel("");
    library.current?.scrollIntoView({ behavior: "smooth" });
  };
  return (
    <>
      <NavigationView>
        <button type="button" onClick={() => setPlayer(null)}>
          <Timer />
          메트로놈
        </button>
      </NavigationView>
      <div className="landing">
        <main>
          <SearchView query={query} tags={tags} key={query} onSearch={show} />
          <section className="wrap library" ref={library}>
            <div className="row">
              <h2 aria-live="polite">
                {query ? `‘${query}’ 검색 결과` : "전체 악보"}
              </h2>
              {query && (
                <button type="button" id="reset" onClick={() => show()}>
                  전체 악보 보기
                </button>
              )}
            </div>
            <DifficultyFilterView level={level} onSelectLevel={setLevel} />
            <CatalogBoundaryView key={`${level}:${query}`}>
              <CatalogListController
                query={query}
                level={level}
                bookmarkIds={ids}
                onToggleBookmark={toggle}
                onOpenMetronome={setPlayer}
              />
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
