const express = require("express");
const { loginRateLimit } = require("../middleware/rateLimiter");

const router = express.Router();

const USERS = [
  { id: 1, username: "alice", password: "password123", role: "admin" },
  { id: 2, username: "bob", password: "securepass", role: "user" },
  { id: 3, username: "charlie", password: "mypassword", role: "user" },
];

router.post("/login", ...loginRateLimit, (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      error: "username and password are required",
    });
  }

  const user = USERS.find(
    (u) => u.username === username && u.password === password,
  );

  if (!user) {
    return res.status(401).json({
      success: false,
      error: "Invalid credentials",
      attemptedUsername: username,
    });
  }

  res.json({
    success: true,
    data: {
      token: `fake-jwt-${user.id}-${Date.now()}`,
      expiresIn: 3600,
      user: { id: user.id, username: user.username, role: user.role },
    },
  });
});

router.post("/logout", (req, res) => {
  res.json({ success: true, message: "Logged out successfully" });
});

module.exports = router;
