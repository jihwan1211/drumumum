"use client";
import type { Difficulty } from "@drumrumrum/contracts";
import { Timer } from "lucide-react";
import { useRef, useState } from "react";
import NavigationView from "@/_components/NavigationView";
import { useCatalog } from "@/_domain/landing/hooks/api/useCatalog";
import { useBookmarks } from "@/_domain/landing/hooks/useBookmarks";
import type { Track } from "@/_domain/landing/types";
import MetronomeView from "@/_domain/landing/view/MetronomeView";
import SearchView from "@/_domain/landing/view/SearchView";
import TrackListView from "@/_domain/landing/view/TrackListView";
export default function LandingController() {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<Difficulty | "">("");
  const [player, setPlayer] = useState<Track | null | undefined>();
  const { page, status, tags, loadMore, resetPage, retry, appending } =
    useCatalog(query, level, false);
  const { ids, toggle } = useBookmarks(
    !level && !query && !page.nextCursor && status === "ready"
      ? page.items
      : undefined,
  );
  const library = useRef<HTMLElement>(null);
  const show = (value = "") => {
    setQuery(value.trim());
    setLevel("");
    resetPage();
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
            <TrackListView
              songs={page.items}
              status={status}
              appending={appending}
              level={level}
              bookmarkIds={ids}
              emptyMessage="조건에 맞는 곡이 없어요. 다른 검색어나 난이도를 골라 보세요."
              onSelectLevel={(next) => {
                resetPage();
                setLevel(next);
              }}
              onToggleBookmark={toggle}
              onOpenMetronome={setPlayer}
              onRetry={retry}
              onLoadMore={page.nextCursor ? loadMore : undefined}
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
