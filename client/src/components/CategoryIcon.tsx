import {
  Camera,
  Footprints,
  Gamepad2,
  Headphones,
  Home,
  Keyboard,
  Laptop,
  Luggage,
  Package,
  Shirt,
  Smartphone,
  Speaker,
  Tablet,
  Tv,
  Watch,
} from "lucide-react";

interface CategoryIconProps {
  category: string;
  className?: string;
}

const ACCENT_MAP: Record<string, string> = {
  televisions: "from-sky-500/30 via-indigo-500/20 to-slate-900 text-sky-300",
  cameras: "from-rose-500/30 via-orange-500/20 to-slate-900 text-rose-300",
  speakers: "from-amber-500/30 via-rose-500/20 to-slate-900 text-amber-300",
  smartphones: "from-indigo-500/30 via-cyan-500/20 to-slate-900 text-indigo-300",
  laptops: "from-violet-500/30 via-fuchsia-500/20 to-slate-900 text-violet-300",
  audio: "from-emerald-500/30 via-teal-500/20 to-slate-900 text-emerald-300",
  wearables: "from-amber-500/30 via-yellow-500/20 to-slate-900 text-amber-300",
  tablets: "from-cyan-500/30 via-blue-500/20 to-slate-900 text-cyan-300",
  gaming: "from-lime-500/30 via-emerald-500/20 to-slate-900 text-lime-300",
  accessories: "from-fuchsia-500/30 via-purple-500/20 to-slate-900 text-fuchsia-300",
  shoes: "from-blue-500/30 via-rose-500/20 to-slate-900 text-blue-300",
  clothing: "from-pink-500/30 via-amber-500/20 to-slate-900 text-pink-300",
  "home & kitchen": "from-teal-500/30 via-emerald-500/20 to-slate-900 text-teal-300",
  "travel & lifestyle": "from-sky-500/30 via-cyan-500/20 to-slate-900 text-sky-300",
};

export function getCategoryGradient(category: string): string {
  return ACCENT_MAP[category.trim().toLowerCase()] ?? "from-slate-700/40 to-slate-900 text-slate-300";
}

export function CategoryIcon({ category, className = "h-6 w-6" }: CategoryIconProps) {
  switch (category.trim().toLowerCase()) {
    case "televisions":
      return <Tv className={className} />;
    case "cameras":
      return <Camera className={className} />;
    case "speakers":
      return <Speaker className={className} />;
    case "smartphones":
      return <Smartphone className={className} />;
    case "laptops":
      return <Laptop className={className} />;
    case "audio":
      return <Headphones className={className} />;
    case "wearables":
      return <Watch className={className} />;
    case "tablets":
      return <Tablet className={className} />;
    case "gaming":
      return <Gamepad2 className={className} />;
    case "accessories":
      return <Keyboard className={className} />;
    case "shoes":
      return <Footprints className={className} />;
    case "clothing":
      return <Shirt className={className} />;
    case "home & kitchen":
      return <Home className={className} />;
    case "travel & lifestyle":
      return <Luggage className={className} />;
    default:
      return <Package className={className} />;
  }
}
