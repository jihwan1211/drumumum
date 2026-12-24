"use client";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { catchError, type ErrorInfo } from "next/error";
import type { ReactNode } from "react";

interface Props {
  renderError: (error: unknown, onRetry: () => void) => ReactNode;
}
const ErrorBoundary = catchError(
  ({ renderError }: Props, { error, reset }: ErrorInfo) =>
    renderError(error, reset),
);
export default function QueryErrorBoundary({
  renderError,
  children,
}: Props & { children: ReactNode }) {
  const { reset: resetQueries } = useQueryErrorResetBoundary();
  return (
    <ErrorBoundary
      renderError={(error, reset) =>
        renderError(error, () => {
          resetQueries();
          reset();
        })
      }
    >
      {children}
    </ErrorBoundary>
  );
}
