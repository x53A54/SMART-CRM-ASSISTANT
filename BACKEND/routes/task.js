const express = require("express");

const Task = require("../models/Task");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
const VALID_PRIORITIES = new Set(["low", "medium", "high", "urgent"]);

const getCurrentUser = async userId =>
  User.findById(userId).select("companyId role name");

router.post("/create", authMiddleware, async (req, res) => {
  try {
    const { title, description, leadId, assignedTo, priority, dueDate } = req.body;
    const currentUser = await getCurrentUser(req.user.id);

    if (!currentUser || !currentUser.companyId) {
      return res.status(400).json({ message: "User is not linked to a company" });
    }

    const resolvedAssignedTo =
      currentUser.role === "admin" ? assignedTo : req.user.id;

    if (!resolvedAssignedTo) {
      return res.status(400).json({ message: "Assigned user is required" });
    }

    const newTask = new Task({
      title,
      description,
      leadId: leadId || undefined,
      assignedTo: resolvedAssignedTo,
      priority: VALID_PRIORITIES.has(priority) ? priority : "medium",
      dueDate,
      companyId: currentUser.companyId,
      status: "pending"
    });

    await newTask.save();
    await newTask.populate("leadId", "name");
    await newTask.populate("assignedTo", "name email");

    res.status(201).json({
      message: "Task created successfully",
      task: newTask
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/", authMiddleware, async (req, res) => {
  try {
    const currentUser = await getCurrentUser(req.user.id);

    if (!currentUser || !currentUser.companyId) {
      return res.status(400).json({ message: "User is not linked to a company" });
    }

    const query =
      currentUser.role === "admin"
        ? { companyId: currentUser.companyId }
        : { companyId: currentUser.companyId, assignedTo: req.user.id };

    const tasks = await Task.find(query)
      .populate("leadId", "name")
      .populate("assignedTo", "name email")
      .sort({ dueDate: 1, createdAt: -1 });

    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/:id/complete", authMiddleware, async (req, res) => {
  try {
    const currentUser = await getCurrentUser(req.user.id);

    if (!currentUser || !currentUser.companyId) {
      return res.status(400).json({ message: "User is not linked to a company" });
    }

    const task = await Task.findById(req.params.id);

    if (!task || String(task.companyId) !== String(currentUser.companyId)) {
      return res.status(404).json({ message: "Task not found" });
    }

    if (
      currentUser.role !== "admin" &&
      String(task.assignedTo) !== String(req.user.id)
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    task.status = "completed";
    await task.save();
    await task.populate("leadId", "name");
    await task.populate("assignedTo", "name email");

    res.json({
      message: "Task marked as completed",
      task
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
