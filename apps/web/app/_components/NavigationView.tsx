import { AudioLines } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import HelpView from "@/_components/HelpView";
export default function NavigationView({
  fills = false,
  children,
  onBrowse,
}: {
  fills?: boolean;
  children?: ReactNode;
  onBrowse?: () => void;
}) {
  return (
    <header>
      <nav aria-label="주 메뉴">
        <Link className="logo" href="/" aria-label="Drumly 홈">
          <AudioLines size={34} strokeWidth={3} />
          Drumly
        </Link>
        <Link
          href="/#library"
          id="browse"
          onNavigate={
            onBrowse
              ? (event) => {
                  event.preventDefault();
                  onBrowse();
                }
              : undefined
          }
        >
          악보 탐색
        </Link>
        <Link
          href="/score"
          aria-current={!children && !fills ? "page" : undefined}
        >
          악보 뷰어
        </Link>
        <Link href="/fills" aria-current={fills ? "page" : undefined}>
          필인 연습
        </Link>
        <div className="nav-tools">{children ?? <HelpView />}</div>
      </nav>
    </header>
  );
}
