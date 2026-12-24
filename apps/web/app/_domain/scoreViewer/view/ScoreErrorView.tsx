import { CatalogError } from "@/_utils/catalogApi";
export default function ScoreErrorView({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <main className="score-message" role="alert">
      {error instanceof CatalogError
        ? error.message
        : "악보를 불러오지 못했어요."}
      <button type="button" onClick={onRetry}>
        다시 시도
      </button>
      <a href="/">악보 목록으로</a>
    </main>
  );
}
