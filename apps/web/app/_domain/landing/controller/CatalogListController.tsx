import { useCatalog } from "@/_domain/landing/hooks/api/useCatalog";
import type { Track } from "@/_domain/landing/types";
import CatalogErrorView from "@/_domain/landing/view/CatalogErrorView";
import CatalogLoadingView from "@/_domain/landing/view/CatalogLoadingView";
import TrackListView from "@/_domain/landing/view/TrackListView";
export default function CatalogListController({
  query,
  bookmarkIds,
  onToggleBookmark,
  onOpenMetronome,
}: {
  query: string;
  bookmarkIds: string[];
  onToggleBookmark: (songId: string) => void;
  onOpenMetronome: (track: Track) => void;
}) {
  const { songs, hasMore, loadingMore, loadMoreFailed, loadMore } =
    useCatalog(query);
  return (
    <>
      <TrackListView
        songs={songs}
        bookmarkIds={bookmarkIds}
        emptyMessage="조건에 맞는 곡이 없어요. 다른 검색어를 입력해 보세요."
        onToggleBookmark={onToggleBookmark}
        onOpenMetronome={onOpenMetronome}
      >
        {loadingMore && <CatalogLoadingView />}
        {loadMoreFailed && <CatalogErrorView onRetry={loadMore} />}
      </TrackListView>
      {hasMore && !loadingMore && !loadMoreFailed && (
        <button type="button" className="more" onClick={loadMore}>
          악보 더 보기
        </button>
      )}
    </>
  );
}
