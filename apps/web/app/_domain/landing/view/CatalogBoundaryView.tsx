import { type ReactNode, Suspense } from "react";
import QueryErrorBoundary from "@/_components/QueryErrorBoundary";
import CatalogErrorView from "@/_domain/landing/view/CatalogErrorView";
import CatalogLoadingView from "@/_domain/landing/view/CatalogLoadingView";
export default function CatalogBoundaryView({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <QueryErrorBoundary
      renderError={(_error, onRetry) => (
        <div id="cards">
          <CatalogErrorView onRetry={onRetry} />
        </div>
      )}
    >
      <Suspense
        fallback={
          <div id="cards">
            <CatalogLoadingView />
          </div>
        }
      >
        {children}
      </Suspense>
    </QueryErrorBoundary>
  );
}
