import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import multer from "multer";
import XLSX from "xlsx";
import fs from "fs";

process.on("uncaughtException", err => {
  console.error("UNCAUGHT EXCEPTION:");
  console.error(err);
});

process.on("unhandledRejection", err => {
  console.error("UNHANDLED REJECTION:");
  console.error(err);
});


dotenv.config();
console.log("API KEY:", process.env.GEMINI_API_KEY);

const app = express();

app.use(cors());
app.use(express.json());

const upload = multer({
  dest: "uploads/"
});

function loadProjectData() {
  try {
    return JSON.parse(
      fs.readFileSync(
        "./data/projectData.json",
        "utf8"
      )
    );
  } catch {
    return null;
  }
}

function excelDateToJSDate(excelDate) {
  return new Date(
    (excelDate - 25569) *
    86400 *
    1000
  );
}

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY
);

app.post(
  "/upload",
  upload.single("file"),
  (req, res) => {
    try {

      const workbook =
        XLSX.readFile(req.file.path);

      const sheet =
        workbook.Sheets[
        workbook.SheetNames[0]
        ];

      const rows =
        XLSX.utils.sheet_to_json(sheet);

      console.log("FIRST ROW:");
      console.log(rows[0]);

      console.log("COLUMN NAMES:");
      console.log(Object.keys(rows[0]));

      const today = new Date();

      const pastDueTasks =
        rows.filter(row => {

          if (
            !row.Finish
          ) return false;

          return (
            excelDateToJSDate(
              row.Finish
            ) < today &&
            Number(
              row["% Complete"] || 0
            ) < 100
          );
        });

      const finishingSoon =
        rows.filter(row => {

          if (
            !row.Finish
          ) return false;

          const diff =
            (
              excelDateToJSDate(
                row.Finish
              ) - today
            ) /
            (
              1000 *
              60 *
              60 *
              24
            );

          return (
            diff >= 0 &&
            diff <= 21
          );
        });

      const startingSoon =
        rows.filter(row => {

          if (
            !row.Start
          ) return false;

          const diff =
            (
              excelDateToJSDate(
                row.Start
              ) - today
            ) /
            (
              1000 *
              60 *
              60 *
              24
            );

          return (
            diff >= 0 &&
            diff <= 14
          );
        });

      const inProgress =
        rows.filter(row => {

          const pct =
            Number(
              row["% Complete"] || 0
            );

          return (
            pct > 0 &&
            pct < 100
          );
        });

      const projectData = {

        project:
          "Altroz Master DOT",

        total_tasks:
          rows.length,

        stats: {

          past_due:
            pastDueTasks.length,

          in_progress:
            inProgress.length,

          upcoming:
            startingSoon.length
        },

        past_due_tasks:
          pastDueTasks,

        finishing_soon:
          finishingSoon,

        starting_soon:
          startingSoon
      };

      console.log("PAST DUE:", pastDueTasks.length);
      console.log("IN PROGRESS:", inProgress.length);
      console.log("FINISHING SOON:", finishingSoon.length);
      console.log("STARTING SOON:", startingSoon.length);
      fs.writeFileSync(
        "./data/projectData.json",
        JSON.stringify(
          projectData,
          null,
          2
        )
      );

      res.json({
        success: true,
        count: rows.length
      });

    } catch (err) {

      console.error("CHAT ERROR:");
      console.error(err);

      res.status(500).json({
        error: err.message
      });

    }
  }
);

app.get("/project-data", (req, res) => {

  const data = loadProjectData();

  if (!data) {
    return res.status(404).json({
      error: "No project data found"
    });
  }

  res.json(data);
});

app.post(
  "/api/chat",
  async (req, res) => {

    try {

      console.log("BODY:");
      console.log(req.body);

      const prompt =
        req.body?.prompt || "";

      const history =
        req.body?.history || [];

      const PROJECT_DATA =
        loadProjectData();

      const model =
        genAI.getGenerativeModel({
          model: "gemini-2.5-flash"
        });
      const finalPrompt = `

You are an automotive project planning expert.

Project Data:

${JSON.stringify(PROJECT_DATA, null, 2)}

Previous Conversation:

${history?.map(m =>
        `${m.role}: ${m.content}`
      ).join("\n")}

Current Request:

${prompt}

IMPORTANT:

If the user asks about the uploaded project,
schedule, delays, risks, tasks, milestones,
priorities, dependencies or planning,
use the project data.

If the user asks a completely unrelated
question (math, coding, greetings, general
knowledge etc.), answer normally.

`;

      const result =
        await model.generateContent(
          finalPrompt
        );

      res.json({
        reply:
          result.response.text()
      });

    } catch (err) {

      res.status(500).json({
        error:
          err.message
      });

    }
  }
);

app.listen(
  5000,
  () => {
    console.log(
      "Server running on port 5000"
    );
  }
);