import { AudioLines, Bookmark } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import HelpView from "@/_components/HelpView";
export default function NavigationView({
  current,
  children,
}: {
  current?: "score" | "fills" | "saved";
  children?: ReactNode;
}) {
  return (
    <header>
      <nav aria-label="주 메뉴">
        <Link className="logo" href="/" aria-label="Drumly 홈">
          <AudioLines size={34} strokeWidth={3} />
          Drumly
        </Link>
        <Link
          href="/score"
          aria-current={current === "score" ? "page" : undefined}
        >
          악보 뷰어
        </Link>
        <Link
          href="/fills"
          aria-current={current === "fills" ? "page" : undefined}
        >
          필인 연습
        </Link>
        <div className="nav-tools">
          {children ?? <HelpView />}
          <Link
            href="/saved"
            aria-current={current === "saved" ? "page" : undefined}
          >
            <Bookmark size={18} />내 악보함
          </Link>
        </div>
      </nav>
    </header>
  );
}
