import { Drum } from "lucide-react";
import Link from "next/link";
import HelpView from "./HelpView";

export default function NavigationView({ fills = false }: { fills?: boolean }) {
  return (
    <header>
      <nav aria-label="주 메뉴">
        <div className="logo">
          <Drum size={32} strokeWidth={2.5} />
          drumrumrum
        </div>
        <Link href="/" aria-current={!fills ? "page" : undefined}>
          악보 뷰어
        </Link>
        <Link href="/fills" aria-current={fills ? "page" : undefined}>
          필인 연습
        </Link>
        <HelpView />
      </nav>
    </header>
  );
}
