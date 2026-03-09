console.log("LEAD ROUTES LOADED");

const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const csvParser = require("csv-parser");
const XLSX = require("xlsx");
const { Readable } = require("stream");
const path = require("path");

const Lead = require("../models/Lead");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage()
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_STATUSES = new Set(["new", "in_progress", "closed", "lost"]);
const ALLOWED_PRIORITIES = new Set(["low", "medium", "high", "urgent"]);
const VALID_STAGES = new Set([
  "new",
  "contacted",
  "qualified",
  "proposal",
  "closed_won",
  "closed_lost"
]);

const parseCsvRows = buffer =>
  new Promise((resolve, reject) => {
    const rows = [];

    Readable.from([buffer])
      .pipe(csvParser())
      .on("data", row => rows.push(row))
      .on("end", () => resolve(rows))
      .on("error", reject);
  });

const parseExcelRows = buffer => {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    return [];
  }

  return XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], {
    defval: "",
    raw: false
  });
};

const isCsvUpload = file => {
  const extension = path.extname(file.originalname || "").toLowerCase();
  return file.mimetype === "text/csv" || extension === ".csv";
};

const isExcelUpload = file => {
  const extension = path.extname(file.originalname || "").toLowerCase();

  return (
    file.mimetype ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    file.mimetype === "application/vnd.ms-excel" ||
    extension === ".xlsx" ||
    extension === ".xls"
  );
};

const normalizeCell = value =>
  typeof value === "string" ? value.trim() : "";

const normalizeEmail = value => normalizeCell(value).toLowerCase();

const normalizeHeaderKey = key =>
  String(key || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

const getRowValue = (row, aliases) => {
  const normalizedEntries = Object.entries(row || {}).map(([key, value]) => [
    normalizeHeaderKey(key),
    value
  ]);

  for (const alias of aliases) {
    const match = normalizedEntries.find(([key]) => key === alias);

    if (match) {
      return match[1];
    }
  }

  return "";
};

const normalizeImportedRow = row => ({
  name: getRowValue(row, ["name", "fullname", "leadname"]),
  email: getRowValue(row, ["email", "emailaddress", "mail"]),
  phone: getRowValue(row, ["phone", "phonenumber", "mobile", "mobilenumber"]),
  status: getRowValue(row, ["status", "leadstatus"]),
  priority: getRowValue(row, ["priority", "leadpriority"]),
  value: getRowValue(row, ["value", "amount", "leadvalue"]),
  followUpDate: getRowValue(row, [
    "followupdate",
    "followup",
    "nextfollowupdate"
  ]),
  assignedTo: getRowValue(row, ["assignedto", "owner", "ownerid"]),
  executiveId: getRowValue(row, ["executiveid", "executive", "userid"])
});

const resolveAssignedUserId = (row, req) => {
  const rowAssignedTo = normalizeCell(row.assignedTo);
  const rowExecutiveId = normalizeCell(row.executiveId);
  const requestAssignedTo = normalizeCell(req.body.assignedTo);

  if (req.user.role === "executive") {
    return req.user.id;
  }

  return rowExecutiveId || rowAssignedTo || requestAssignedTo || req.user.id;
};

/*
CREATE LEAD
Admin → assign to anyone
Executive → assigned to themselves
*/
router.post("/create", authMiddleware, async (req, res) => {

  try {

    const {
      name,
      email,
      phone,
      status,
      value,
      assignedTo,
      priority,
      followUpDate
    } = req.body;

    let leadOwner;
    const currentUser = await User.findById(req.user.id).select("companyId");
    const userCompanyId = currentUser ? currentUser.companyId : undefined;

    if (req.user.role === "admin") {
      leadOwner = assignedTo;
    } else {
      leadOwner = req.user.id;
    }

    const newLead = new Lead({
      name,
      email,
      phone,
      status,
      value,
      assignedTo: leadOwner,
      companyId: userCompanyId,
      priority: priority || "medium",
      followUpDate: followUpDate || null,
  activities: [
{
type: "system",
content: "Lead created",
user: req.user.name
}
]
    });

    await newLead.save();

    res.status(201).json({
      message: "Lead created successfully",
      lead: newLead
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }

});

router.post(
  "/bulk-upload",
  authMiddleware,
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          imported: 0,
          skipped: 0,
          errors: ["CSV or Excel file is required"]
        });
      }

      const currentUser = await User.findById(req.user.id).select("companyId");
      const userCompanyId = currentUser ? currentUser.companyId : undefined;

      if (!userCompanyId) {
        return res.status(400).json({
          imported: 0,
          skipped: 0,
          errors: ["User is not linked to a company"]
        });
      }

      let rows;

      if (isCsvUpload(req.file)) {
        rows = await parseCsvRows(req.file.buffer);
      } else if (isExcelUpload(req.file)) {
        rows = parseExcelRows(req.file.buffer);
      } else {
        return res.status(400).json({
          imported: 0,
          skipped: 0,
          errors: ["Only CSV, XLSX, and XLS files are supported"]
        });
      }

      if (!rows.length) {
        return res.json({
          imported: 0,
          skipped: 0,
          errors: []
        });
      }

      const rowEmails = new Set();
      const validLeads = [];
      const errors = [];
      let skipped = 0;

      const normalizedRows = rows.map(normalizeImportedRow);

      const uniqueEmails = [
        ...new Set(normalizedRows.map(row => normalizeEmail(row.email)).filter(Boolean))
      ];

      const existingLeads = await Lead.find({
        companyId: userCompanyId,
        email: { $in: uniqueEmails }
      }).select("email");

      const existingEmailSet = new Set(
        existingLeads
          .map(lead => normalizeEmail(lead.email))
          .filter(Boolean)
      );

      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        const normalizedRow = normalizedRows[index];
        const name = normalizeCell(normalizedRow.name);
        const email = normalizeEmail(normalizedRow.email);
        const phone = normalizeCell(normalizedRow.phone);
        const status = normalizeCell(normalizedRow.status).toLowerCase();
        const priority = normalizeCell(normalizedRow.priority).toLowerCase();
        const followUpDate = normalizeCell(normalizedRow.followUpDate);
        const parsedValue = Number(normalizeCell(normalizedRow.value));
        const parsedFollowUpDate = followUpDate ? new Date(followUpDate) : null;

        if (!name) {
          skipped += 1;
          errors.push("missing name");
          console.log("Skipping row:", row, "Reason:", "missing name");
          continue;
        }

        if (!EMAIL_REGEX.test(email)) {
          skipped += 1;
          errors.push(`invalid email ${email || "(empty)"}`);
          console.log("Skipping row:", row, "Reason:", `invalid email ${email || "(empty)"}`);
          continue;
        }

        if (rowEmails.has(email) || existingEmailSet.has(email)) {
          skipped += 1;
          errors.push(`duplicate email ${email}`);
          console.log("Skipping row:", row, "Reason:", `duplicate email ${email}`);
          continue;
        }

        rowEmails.add(email);

        validLeads.push({
          name,
          email,
          phone,
          status: ALLOWED_STATUSES.has(status) ? status : "new",
          priority: ALLOWED_PRIORITIES.has(priority) ? priority : "medium",
          value: Number.isFinite(parsedValue) ? parsedValue : 0,
          followUpDate:
            parsedFollowUpDate &&
            !Number.isNaN(parsedFollowUpDate.getTime())
              ? parsedFollowUpDate
              : null,
          assignedTo: resolveAssignedUserId(normalizedRow, req),
          companyId: userCompanyId,
          activities: [
            {
              type: "system",
              content: isExcelUpload(req.file)
                ? "Lead imported via Excel"
                : "Lead imported via CSV",
              user: req.user.name || "System"
            }
          ]
        });
      }

      if (!validLeads.length) {
        return res.json({
          imported: 0,
          skipped,
          errors
        });
      }

      const insertedLeads = await Lead.insertMany(validLeads);

      res.json({
        imported: insertedLeads.length,
        skipped,
        errors
      });
    } catch (error) {
      res.status(500).json({
        imported: 0,
        skipped: 0,
        errors: [error.message]
      });
    }
  }
);


/*
GET LEADS
Admin → all
Executive → only theirs
*/
router.get("/", authMiddleware, async (req, res) => {

  try {

    let leads;
    const currentUser = await User.findById(req.user.id).select("companyId");
    const userCompanyId = currentUser ? currentUser.companyId : undefined;
    const companyFilter = {
      companyId: userCompanyId
    };

    if (req.user.role === "admin") {

      leads = await Lead.find(companyFilter)
        .populate("assignedTo", "name email");

    } else {

      leads = await Lead.find({
        assignedTo: new mongoose.Types.ObjectId(req.user.id),
        ...companyFilter
      }).populate("assignedTo", "name email");

    }

    res.json(leads);

  } catch (error) {
    res.status(500).json({ error: error.message });
  }

});

router.get("/stats", authMiddleware, async (req, res) => {

  try {

    const currentUser = await User.findById(req.user.id).select("companyId");
    const userCompanyId = currentUser ? currentUser.companyId : undefined;

    if (!userCompanyId) {
      return res.status(400).json({ message: "User is not linked to a company" });
    }

    const [summary] = await Lead.aggregate([
      {
        $match: {
          companyId: userCompanyId
        }
      },
      {
        $group: {
          _id: null,
          totalLeads: { $sum: 1 },
          wonLeads: {
            $sum: {
              $cond: [{ $eq: ["$stage", "closed_won"] }, 1, 0]
            }
          },
          lostLeads: {
            $sum: {
              $cond: [{ $eq: ["$stage", "closed_lost"] }, 1, 0]
            }
          },
          newCount: {
            $sum: {
              $cond: [{ $eq: ["$stage", "new"] }, 1, 0]
            }
          },
          contactedCount: {
            $sum: {
              $cond: [{ $eq: ["$stage", "contacted"] }, 1, 0]
            }
          },
          qualifiedCount: {
            $sum: {
              $cond: [{ $eq: ["$stage", "qualified"] }, 1, 0]
            }
          },
          proposalCount: {
            $sum: {
              $cond: [{ $eq: ["$stage", "proposal"] }, 1, 0]
            }
          }
        }
      }
    ]);

    const executivePerformance = await Lead.aggregate([
      {
        $match: {
          companyId: userCompanyId,
          assignedTo: { $ne: null }
        }
      },
      {
        $group: {
          _id: "$assignedTo",
          won: {
            $sum: {
              $cond: [{ $eq: ["$stage", "closed_won"] }, 1, 0]
            }
          },
          lost: {
            $sum: {
              $cond: [{ $eq: ["$stage", "closed_lost"] }, 1, 0]
            }
          },
          active: {
            $sum: {
              $cond: [
                {
                  $in: ["$stage", ["new", "contacted", "qualified", "proposal"]]
                },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user"
        }
      },
      {
        $unwind: {
          path: "$user",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          _id: 0,
          name: { $ifNull: ["$user.name", "Unknown"] },
          won: 1,
          lost: 1,
          active: 1
        }
      }
    ]);

    res.json({
      totalLeads: summary?.totalLeads || 0,
      wonLeads: summary?.wonLeads || 0,
      lostLeads: summary?.lostLeads || 0,
      pipeline: {
        new: summary?.newCount || 0,
        contacted: summary?.contactedCount || 0,
        qualified: summary?.qualifiedCount || 0,
        proposal: summary?.proposalCount || 0
      },
      executivePerformance
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }

});


/*
DELETE LEAD
Admin → delete any
Executive → delete only their own
*/
router.delete("/:id", authMiddleware, async (req, res) => {

  try {

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({ message: "Lead not found" });
    }

    if (
      req.user.role !== "admin" &&
      lead.assignedTo.toString() !== req.user.id
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    await Lead.findByIdAndDelete(req.params.id);

    res.json({
      message: "Lead deleted successfully"
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }

});

router.put("/:id/contacted", authMiddleware, async (req, res) => {

  try {

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({ message: "Lead not found" });
    }

    if (
      req.user.role !== "admin" &&
      lead.assignedTo &&
      lead.assignedTo.toString() !== req.user.id
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (!lead.followUpDate) {
      await lead.populate("assignedTo", "name email");
      return res.json({
        message: "Lead already contacted",
        lead
      });
    }

    const user = await User.findById(req.user.id).select("name");

    lead.followUpDate = null;
    lead.stage = "contacted";
    lead.activities = Array.isArray(lead.activities) ? lead.activities : [];
    lead.activities.push({
      type: "system",
      content: "Lead contacted",
      user: user?.name || "System"
    });

    await lead.save();
    await lead.populate("assignedTo", "name email");

    res.json({
      message: "Lead marked as contacted",
      lead
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }

});

router.put("/:id/stage", authMiddleware, async (req, res) => {

  try {

    const { stage } = req.body;

    if (!VALID_STAGES.has(stage)) {
      return res.status(400).json({ message: "Invalid stage" });
    }

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({ message: "Lead not found" });
    }

    if (
      req.user.role !== "admin" &&
      lead.assignedTo &&
      lead.assignedTo.toString() !== req.user.id
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    const user = await User.findById(req.user.id).select("name");

    lead.stage = stage;

    if (stage === "contacted") {
      lead.followUpDate = null;
    }

    lead.activities = Array.isArray(lead.activities) ? lead.activities : [];
    lead.activities.push({
      type: "system",
      content: `Lead moved to ${stage}`,
      user: user?.name || "System"
    });

    await lead.save();
    await lead.populate("assignedTo", "name email");

    res.json(lead);

  } catch (error) {
    res.status(500).json({ error: error.message });
  }

});


module.exports = router;
