const express = require("express");

const router = express.Router();

const PRODUCTS = [
  {
    id: 1,
    name: "Mechanical Keyboard",
    price: 129.99,
    category: "electronics",
    stock: 45,
  },
  {
    id: 2,
    name: "Ergonomic Mouse",
    price: 79.99,
    category: "electronics",
    stock: 120,
  },
  {
    id: 3,
    name: "Monitor Stand",
    price: 49.99,
    category: "accessories",
    stock: 200,
  },
  {
    id: 4,
    name: "USB-C Hub",
    price: 39.99,
    category: "electronics",
    stock: 88,
  },
  {
    id: 5,
    name: "Desk Lamp",
    price: 34.99,
    category: "accessories",
    stock: 310,
  },
];

router.get("/", (req, res) => {
  const { category, sort } = req.query;

  let results = [...PRODUCTS];

  if (category) {
    results = results.filter(
      (p) => p.category.toLowerCase() === category.toLowerCase(),
    );
  }

  if (sort && ["price", "name", "stock"].includes(sort)) {
    results.sort((a, b) => {
      if (typeof a[sort] === "string") return a[sort].localeCompare(b[sort]);
      return a[sort] - b[sort];
    });
  }

  res.json({
    success: true,
    count: results.length,
    data: results,
  });
});

router.get("/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);

  if (isNaN(id)) {
    return res.status(400).json({
      success: false,
      error: "Product ID must be a number",
    });
  }

  const product = PRODUCTS.find((p) => p.id === id);

  if (!product) {
    return res.status(404).json({
      success: false,
      error: `Product with id ${id} not found`,
    });
  }

  res.json({
    success: true,
    data: product,
  });
});

module.exports = router;
