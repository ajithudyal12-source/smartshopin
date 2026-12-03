import { Router } from "express";
import { asyncHandler, HttpError } from "../middleware/errorHandler.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/authMiddleware.js";
import {
  getUserById,
  loginUser,
  registerUser,
  toggleWishlistProduct,
} from "../services/authService.js";
import { getProductByIdOrSlug } from "../services/catalogStore.js";

export const authRouter = Router();

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const result = await registerUser(req.body ?? {});
    res.status(201).json(result);
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const result = await loginUser(req.body ?? {});
    res.json(result);
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = await getUserById(req.authUser!.sub);
    if (!user) {
      throw new HttpError(404, "User account not found.");
    }
    res.json({ user });
  })
);

authRouter.get(
  "/wishlist",
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = await getUserById(req.authUser!.sub);
    if (!user) {
      throw new HttpError(404, "User account not found.");
    }
    const items = (
      await Promise.all(user.wishlist.map((id) => getProductByIdOrSlug(id)))
    ).filter((item): item is NonNullable<typeof item> => item !== null);
    res.json({ wishlist: user.wishlist, items });
  })
);

authRouter.post(
  "/wishlist/:productId",
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await getProductByIdOrSlug(String(req.params.productId));
    if (!product) {
      throw new HttpError(404, `Product "${req.params.productId}" not found.`);
    }
    const user = await toggleWishlistProduct(req.authUser!.sub, product.id);
    res.json({
      user,
      saved: user.wishlist.includes(product.id),
    });
  })
);
