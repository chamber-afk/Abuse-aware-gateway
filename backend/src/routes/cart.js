
const express = require("express");

const router = express.Router();

const carts = new Map();

function getCart(cartKey) {
  if (!carts.has(cartKey)) {
    carts.set(cartKey, { items: [], createdAt: new Date().toISOString() });
  }
  return carts.get(cartKey);
}

router.get("/", (req, res) => {
  const cartKey = req.headers["x-api-key"] || "anonymous";
  const cart = getCart(cartKey);

  const total = cart.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  res.json({
    success: true,
    data: {
      ...cart,
      itemCount: cart.items.length,
      total: parseFloat(total.toFixed(2)),
    },
  });
});


router.post("/", (req, res) => {
  const { productId, quantity } = req.body;
  const cartKey = req.headers["x-api-key"] || "anonymous";
  if (!productId || typeof productId !== "number") {
    return res.status(400).json({
      success: false,
      error: "productId is required and must be a number",
    });
  }

  const qty = parseInt(quantity, 10) || 1;
  if (qty < 1 || qty > 100) {
    return res.status(400).json({
      success: false,
      error: "quantity must be between 1 and 100",
    });
  }

  const cart = getCart(cartKey);

  const existingItem = cart.items.find((item) => item.productId === productId);
  if (existingItem) {
    existingItem.quantity += qty;
  } else {
    cart.items.push({
      productId,
      quantity: qty,
      price: 29.99,
      addedAt: new Date().toISOString(),
    });
  }

  res.status(201).json({
    success: true,
    message: "Item added to cart",
    data: cart,
  });
});

// ─── DELETE /api/cart/:productId ───────────────────────────────────────────
router.delete("/:productId", (req, res) => {
  const productId = parseInt(req.params.productId, 10);
  const cartKey = req.headers["x-api-key"] || "anonymous";

  if (isNaN(productId)) {
    return res.status(400).json({ success: false, error: "Invalid productId" });
  }

  const cart = getCart(cartKey);
  const beforeLength = cart.items.length;
  cart.items = cart.items.filter((item) => item.productId !== productId);

  if (cart.items.length === beforeLength) {
    return res.status(404).json({
      success: false,
      error: "Item not found in cart",
    });
  }

  res.json({ success: true, message: "Item removed", data: cart });
});

module.exports = router;
