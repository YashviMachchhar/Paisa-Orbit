import {
  ArrowLeftRight,
  BadgeIndianRupee,
  Car,
  CreditCard,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  MoreHorizontal,
  Plane,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { CategoryName } from "./types";

export const CATEGORY_ICON_MAP: Record<CategoryName, LucideIcon> = {
  "Food & Dining": Utensils,
  Groceries: ShoppingCart,
  "Rent & Housing": Home,
  "Utilities & Bills": Zap,
  "Transport & Fuel": Car,
  Shopping: ShoppingBag,
  "Health & Medical": HeartPulse,
  Subscriptions: Repeat,
  Travel: Plane,
  Education: GraduationCap,
  Entertainment: Film,
  "Salary & Income": BadgeIndianRupee,
  "Investments & SIP": TrendingUp,
  "Self-Transfer": ArrowLeftRight,
  "Credit Card Bill": CreditCard,
  Other: MoreHorizontal,
};

export function getCategoryIcon(category: CategoryName): LucideIcon {
  return CATEGORY_ICON_MAP[category] ?? MoreHorizontal;
}
