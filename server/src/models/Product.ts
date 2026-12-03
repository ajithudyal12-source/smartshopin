import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IProductReview {
  userId?: Types.ObjectId;
  userName: string;
  rating: number;
  comment: string;
  createdAt: Date;
}

export interface IProduct extends Document {
  sku: string;
  name: string;
  slug: string;
  brand: string;
  brandRef?: Types.ObjectId;
  category: string;
  categoryRef?: Types.ObjectId;
  description: string;
  price: number;
  originalPrice?: number;
  currency: string;
  rating: number;
  reviewCount: number;
  popularityScore: number;
  stock: number;
  inStock: boolean;
  tags: string[];
  specifications: Map<string, string>;
  images: string[];
  reviews: IProductReview[];
  featured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ProductReviewSchema = new Schema<IProductReview>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    userName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ProductSchema = new Schema<IProduct>(
  {
    sku: {
      type: String,
      required: [true, "SKU is required"],
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: [160, "Product name cannot exceed 160 characters"],
    },
    slug: {
      type: String,
      required: [true, "Product slug is required"],
      trim: true,
      lowercase: true,
    },
    brand: {
      type: String,
      required: [true, "Brand is required"],
      trim: true,
    },
    brandRef: {
      type: Schema.Types.ObjectId,
      ref: "Brand",
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
    },
    categoryRef: {
      type: Schema.Types.ObjectId,
      ref: "Category",
    },
    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
      maxlength: [3000, "Description cannot exceed 3000 characters"],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    originalPrice: {
      type: Number,
      min: [0, "Original price cannot be negative"],
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
    },
    rating: {
      type: Number,
      default: 0,
      min: [0, "Rating cannot be below 0"],
      max: [5, "Rating cannot exceed 5"],
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: [0, "Review count cannot be negative"],
    },
    popularityScore: {
      type: Number,
      default: 0,
      min: [0, "Popularity score cannot be negative"],
    },
    stock: {
      type: Number,
      required: [true, "Stock quantity is required"],
      default: 0,
      min: [0, "Stock cannot be negative"],
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    tags: {
      type: [String],
      default: [],
      set: (values: string[]) =>
        Array.from(
          new Set(values.map((tag) => tag.trim().toLowerCase()).filter(Boolean))
        ),
    },
    specifications: {
      type: Map,
      of: String,
      default: () => new Map<string, string>(),
    },
    images: {
      type: [String],
      default: [],
    },
    reviews: {
      type: [ProductReviewSchema],
      default: [],
    },
    featured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Keep availability flag synchronized with stock count prior to validation.
ProductSchema.pre("validate", function () {
  this.inStock = this.stock > 0;
});

// Unique identifiers
ProductSchema.index({ sku: 1 }, { unique: true });
ProductSchema.index({ slug: 1 }, { unique: true });

// Query & sorting indexes
ProductSchema.index({ category: 1, brand: 1, price: 1 });
ProductSchema.index({ price: 1 });
ProductSchema.index({ rating: -1, reviewCount: -1 });
ProductSchema.index({ popularityScore: -1 });
ProductSchema.index({ createdAt: -1 });
ProductSchema.index({ inStock: 1 });
ProductSchema.index({ tags: 1 });

// Full-text index to complement our Phase 4 in-memory Trie + Inverted Index
ProductSchema.index(
  { name: "text", brand: "text", description: "text", tags: "text" },
  {
    name: "product_text_index",
    weights: { name: 10, brand: 6, tags: 4, description: 2 },
  }
);

export const ProductModel: Model<IProduct> =
  mongoose.models.Product || mongoose.model<IProduct>("Product", ProductSchema);

export { ProductSchema };
