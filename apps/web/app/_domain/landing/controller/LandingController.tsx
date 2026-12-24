"use client";
import { type Difficulty, difficulty } from "@drumrumrum/contracts";
import { Bookmark, Timer } from "lucide-react";
import { useRef, useState } from "react";
import NavigationView from "@/_components/NavigationView";
import { coverPosition } from "@/_domain/landing/catalog";
import { useCatalog } from "@/_domain/landing/hooks/api/useCatalog";
import { useBookmarks } from "@/_domain/landing/hooks/useBookmarks";
import type { Track } from "@/_domain/landing/types";
import MetronomeView from "@/_domain/landing/view/MetronomeView";
import SearchView from "@/_domain/landing/view/SearchView";
import { gradeLabel } from "@/_utils/catalogApi";
import { roundBpm } from "@/_utils/roundBpm";
export default function LandingController() {
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(false);
  const [level, setLevel] = useState<Difficulty | "">("");
  const [player, setPlayer] = useState<Track | null | undefined>();
  const { page, status, tags, loadMore, resetPage, retry, appending } =
    useCatalog(query, level, saved);
  const { ids, toggle } = useBookmarks(
    !level && !query && !page.nextCursor && status === "ready"
      ? page.items
      : undefined,
  );
  const library = useRef<HTMLElement>(null);
  const show = (value = "", onlySaved = false) => {
    setQuery(value.trim());
    setSaved(onlySaved);
    setLevel("");
    resetPage();
    library.current?.scrollIntoView({ behavior: "smooth" });
  };
  const results = page.items.filter((t) => !saved || ids.includes(t.songId));
  const heading = query ? `‘${query}’ 검색 결과` : "전체 악보";
  return (
    <>
      <NavigationView onBrowse={() => show()}>
        <button type="button" onClick={() => setPlayer(null)}>
          <Timer />
          메트로놈
        </button>
        <button type="button" id="saved" onClick={() => show("", true)}>
          <Bookmark />내 악보함
        </button>
      </NavigationView>
      <div className="landing">
        <main>
          <SearchView
            query={query}
            tags={tags}
            key={saved ? "saved" : query}
            onSearch={show}
          />
          <section className="wrap" id="library" ref={library}>
            <div className="row">
              <h2 aria-live="polite">{saved ? "내 악보함" : heading}</h2>
              {(saved || query) && (
                <button type="button" id="reset" onClick={() => show()}>
                  전체 악보 보기
                </button>
              )}
            </div>
            <section id="filters" aria-label="난이도">
              {(["", ...difficulty.options] as const).map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={level === name}
                  onClick={() => {
                    if (name !== level) {
                      resetPage();
                      setLevel(name);
                    }
                  }}
                >
                  {name ? gradeLabel[name] : "전체"}
                </button>
              ))}
            </section>
            <div id="cards">
              {(status === "ready" || appending) &&
                results.map((track) => {
                  const selected =
                    level ||
                    (track.difficulties.includes("middle")
                      ? "middle"
                      : track.difficulties[0]);
                  const cover = Array.from(track.songId).reduce(
                    (n, c) => (31 * n + c.charCodeAt(0)) % 9,
                    0,
                  );
                  return (
                    <article key={track.songId}>
                      <a
                        className="song"
                        href={`/score?id=${track.songId}&difficulty=${selected}`}
                      >
                        <span
                          className="cover"
                          style={{ backgroundPosition: coverPosition(cover) }}
                        />
                        <strong>{track.title}</strong>
                        <small>{track.artist}</small>
                      </a>
                      <span className="meta">
                        {track.difficulties.map((d) => (
                          <a
                            key={d}
                            aria-label={`${track.title} ${gradeLabel[d]} 악보`}
                            aria-current={level === d ? "true" : undefined}
                            href={`/score?id=${track.songId}&difficulty=${d}`}
                          >
                            {gradeLabel[d]}
                          </a>
                        ))}
                      </span>
                      <button
                        className="song-tempo"
                        type="button"
                        aria-label={`${track.title} 메트로놈`}
                        onClick={() =>
                          setPlayer({
                            ...track,
                            cover,
                            level: gradeLabel[selected],
                          })
                        }
                      >
                        <Timer size={16} />
                        {roundBpm(track.bpm)} BPM
                      </button>
                      <button
                        type="button"
                        className="mark"
                        aria-label={`${track.title} 저장`}
                        aria-pressed={ids.includes(track.songId)}
                        onClick={() => toggle(track.songId)}
                      >
                        <Bookmark />
                      </button>
                    </article>
                  );
                })}
              {status === "loading" && (
                <p role="status">악보를 불러오는 중이에요.</p>
              )}
              {status === "error" && (
                <p role="alert">
                  악보 목록을 불러오지 못했어요.{" "}
                  <button type="button" onClick={retry}>
                    다시 시도
                  </button>
                </p>
              )}
              {status === "ready" && !results.length && (
                <p>
                  {saved
                    ? "저장한 악보가 없어요."
                    : "조건에 맞는 곡이 없어요. 다른 검색어나 난이도를 골라 보세요."}
                </p>
              )}
            </div>
            {status === "ready" && page.nextCursor && (
              <button type="button" className="more" onClick={loadMore}>
                악보 더 보기
              </button>
            )}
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
