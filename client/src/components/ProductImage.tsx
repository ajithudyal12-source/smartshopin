import type { Product } from "../types/shop.ts";

interface ProductImageProps {
  product: Pick<Product, "name" | "category" | "images">;
  className?: string;
}

export function resolveProductImageSrc(
  product: Pick<Product, "name" | "category" | "images">
): string {
  if (product.images && product.images.length > 0 && product.images[0]) {
    return product.images[0];
  }
  const cat = product.category.toLowerCase();
  const name = product.name.toLowerCase();
  if (cat === "televisions") return "/products/tv-4k.jpg";
  if (cat === "cameras") return "/products/camera-mirrorless.jpg";
  if (cat === "speakers") return "/products/speaker-bluetooth.jpg";
  if (cat === "smartphones") return "/products/phone-flagship.jpg";
  if (cat === "laptops") return "/products/laptop-pro.jpg";
  if (cat === "audio") {
    return name.includes("bud") || name.includes("pod")
      ? "/products/audio-earbuds.jpg"
      : "/products/audio-headphones.jpg";
  }
  if (cat === "wearables") return "/products/watch-smart.jpg";
  if (cat === "tablets") return "/products/tablet-pro.jpg";
  if (cat === "gaming") {
    return name.includes("mouse")
      ? "/products/accessories-peripherals.jpg"
      : "/products/gaming-console.jpg";
  }
  if (cat === "shoes") {
    if (name.includes("sneaker")) return "/products/shoes-sneakers.jpg";
    if (name.includes("formal")) return "/products/shoes-formal.jpg";
    if (name.includes("boot")) return "/products/shoes-boots.jpg";
    if (name.includes("training") || name.includes("sports")) return "/products/shoes-training.jpg";
    return "/products/shoes-running.jpg";
  }
  if (cat === "clothing") {
    if (name.includes("jean")) return "/products/clothes-jeans.jpg";
    if (name.includes("hoodie")) return "/products/clothes-hoodie.jpg";
    if (name.includes("kurta")) return "/products/clothes-kurta.jpg";
    return "/products/clothes-shirt.jpg";
  }
  if (cat === "home & kitchen") return "/products/home-airfryer.jpg";
  if (cat === "travel & lifestyle") return "/products/travel-luggage.jpg";
  if (name.includes("monitor")) return "/products/monitor-gaming.jpg";
  return "/products/accessories-peripherals.jpg";
}

export function ProductImage({
  product,
  className = "h-full w-full object-contain",
}: ProductImageProps) {
  return (
    <img
      src={resolveProductImageSrc(product)}
      alt={product.name}
      loading="lazy"
      className={className}
    />
  );
}
