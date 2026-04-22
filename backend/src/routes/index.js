// routes index
const express = require("express");
const productRouter = require("./products");
const authRouter = require("./auth");
const cartRouter = require("./cart");

const router = express.Router();

router.use("/products", productRouter);
router.use("/auth", authRouter);
router.use("/cart", cartRouter);

module.exports = router;
