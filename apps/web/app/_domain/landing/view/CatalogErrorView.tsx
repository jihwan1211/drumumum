export default function CatalogErrorView({ onRetry }: { onRetry: () => void }) {
  return (
    <p role="alert">
      악보 목록을 불러오지 못했어요.{" "}
      <button type="button" onClick={onRetry}>
        다시 시도
      </button>
    </p>
  );
}
