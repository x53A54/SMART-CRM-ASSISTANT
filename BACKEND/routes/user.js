const express = require("express");

const authMiddleware = require("../middleware/authMiddleware");
const User = require("../models/User");

const router = express.Router();

router.get("/executives", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Access denied" });
    }

    const currentUser = await User.findById(req.user.id).select("companyId");

    if (!currentUser || !currentUser.companyId) {
      return res.status(400).json({ message: "User is not linked to a company" });
    }

    const executives = await User.find({
      companyId: currentUser.companyId,
      role: "executive"
    }).select("name email");

    res.json(executives);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
