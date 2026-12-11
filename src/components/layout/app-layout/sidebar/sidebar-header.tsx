import { SidebarHeader } from "@/components/ui/sidebar";
import { cn } from "@/utils";
import { Link } from "react-router";

interface AppSidebarHeaderProps {
  showContent: boolean;
}

export default function AppSidebarHeader({ showContent }: AppSidebarHeaderProps) {
  return (
    <SidebarHeader className="px-4 pb-7 pt-5">
      <Link to="/" aria-label="PANTHER CASINO, inicio" className={cn("flex items-center gap-3", !showContent && "justify-center")}>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-lg font-black text-amber-400">P</span>
        {showContent && <span className="min-w-0"><span className="block text-sm font-extrabold tracking-[0.16em] text-gray-950 dark:text-white">PANTHER</span><span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-600 dark:text-amber-400">Casino admin</span></span>}
      </Link>
    </SidebarHeader>
  );
}
