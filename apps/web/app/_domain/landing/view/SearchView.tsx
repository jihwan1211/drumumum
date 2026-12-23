import { Search } from "lucide-react";
import { useRef } from "react";

const waves = Array.from(
  { length: 34 },
  (_, n) =>
    `M-20 ${180 + n * 5} C240 ${200 - n * 4} 328 ${495 + n * 2} 722 ${390 - n * 1.4} S1190 ${110 + n * 7} 1460 ${174 + n * 3}`,
);
export default function SearchView({
  query,
  tags,
  onSearch,
}: {
  query: string;
  tags: string[];
  onSearch: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <section className="hero">
      <svg
        id="waves"
        viewBox="0 0 1440 410"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {waves.map((d) => (
          <path key={d} d={d} stroke="#80b6ff" opacity=".21" fill="none" />
        ))}
      </svg>
      <h1>
        오늘은 어떤 곡을 <br />
        연주해 볼까요?
      </h1>
      <p>
        원하는 드럼 악보를 무료로 찾아보세요.
        <span style={{ display: "block" }}>
          바로 출력하거나 악보를 보면서 연습할 수 있어요.
        </span>
      </p>
      <search>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSearch(input.current?.value ?? "");
          }}
        >
          <input
            ref={input}
            defaultValue={query}
            type="search"
            maxLength={100}
            id="query"
            placeholder="곡 제목이나 아티스트를 검색해 보세요"
            aria-label="곡 제목이나 아티스트"
            autoComplete="off"
          />
          <button type="submit" aria-label="검색">
            <Search />
          </button>
        </form>
      </search>
      <div className="tags">
        {tags.length > 0 && "추천 검색어"}
        {Array.from(new Set(tags)).map((tag) => (
          <button
            type="button"
            key={tag}
            onClick={() => {
              if (input.current) input.current.value = tag;
              onSearch(tag);
            }}
          >
            {tag}
          </button>
        ))}
      </div>
    </section>
  );
}
