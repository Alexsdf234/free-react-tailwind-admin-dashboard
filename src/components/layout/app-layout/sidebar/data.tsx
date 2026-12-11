import {
  BoxIcon,
  CalendarIcon,
  LayoutGridIcon,
  ListIcon,
  PageIcon,
  UserCircleIcon,
  UsersIcon,
} from "@/icons";
import type { NavItem } from "./types";

export const navItems: NavItem[] = [
  { icon: <LayoutGridIcon className="size-6" />, key: "dashboard", path: "/" },
  { icon: <UserCircleIcon className="size-6" />, key: "pantherUsers", path: "/users" },
  { icon: <UsersIcon className="size-6" />, key: "pantherAdmins", path: "/admins" },
  { icon: <BoxIcon className="size-6" />, key: "pantherGames", path: "/games" },
  { icon: <CalendarIcon className="size-6" />, key: "pantherSessions", path: "/sessions" },
  { icon: <ListIcon className="size-6" />, key: "pantherAudit", path: "/audit" },
  { icon: <PageIcon className="size-6" />, key: "pantherSettings", path: "/settings" },
];

export const othersItems: NavItem[] = [];
export const supportItems: NavItem[] = [];
