import { type ReactNode, Suspense } from "react";
import QueryErrorBoundary from "@/_components/QueryErrorBoundary";
import CatalogErrorView from "@/_domain/landing/view/CatalogErrorView";
import CatalogLoadingView from "@/_domain/landing/view/CatalogLoadingView";
export default function CatalogBoundaryView({
  resetKey,
  children,
}: {
  resetKey?: string;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div id="cards">
          <CatalogLoadingView />
        </div>
      }
    >
      <QueryErrorBoundary
        key={resetKey}
        renderError={(_error, onRetry) => (
          <div id="cards">
            <CatalogErrorView onRetry={onRetry} />
          </div>
        )}
      >
        {children}
      </QueryErrorBoundary>
    </Suspense>
  );
}
