import fs from "fs";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { askAI } from "../services/openRouterService.js";
import User from "../models/userModel.js";
import Interview from "../models/interviewModel.js";
import Interview from "../models/interviewModel.js";

export const analyzeResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No File Found. Please upload a resume file."
      })
    }

    const filePath = req.file.path;
    const fileBuffer = await fs.promises.readFile(filePath);
    const uint8Array = new Uint8Array(fileBuffer);

    const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;

    let resumeText = "";

    // Extract text from each page of the PDF
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();

      const pageText = content.items.map(item => item.str).join(" ");
      resumeText += pageText + "\n";
    }

    resumeText = resumeText.replace(/\s+ /g, " ").trim();

    const messages = [
      {
        role: "system",
        content: `Extract structured data from resume. 

        Return strictly JSON:
        {
        "role":"String",
        "experience":"String",
        "projects":["project1","project2"]
        "skills":["skill1", "skill2"]
        }
 `
      },
      {
        role: "user",
        content: resumeText
      }
    ];

    const aiResponse = await askAI(messages)

    const parsed = JSON.parse(aiResponse)

    fs.unlinkSync(filePath)

    return res.status(200).json({
      success: true,
      message: {
        "role": parsed.role,
        "experience": parsed.experience,
        "projects": parsed.projects,
        "skills": parsed.skills,
        "resumeText": resumeText
      }
    })


  } catch (error) {
    console.error("Error analyzing resume:", error);

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    return res.status(500).json({
      success: false,
      message: error.message || "An error occurred while analyzing the resume."
    });
  }
}




export const generateQuestions = async (req, res) => {
  try {
    const { role, experience, mode, No_of_questions, projects, skills, resumeText } = req.body;
    const userId = req.userID;
    role = role.trim()
    experience = experience.trim()
    mode = mode.trim()
    No_of_questions = No_of_questions.trim()

    if (!role || !experience || !mode || !No_of_questions) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields. Please provide role, experience, mode, and No_of_questions."
      })
    }

    const user = await User.findById(userId)
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      })
    }
    if (No_of_questions == 10) {
      if (user.credits < 50) {
        return res.status(400).json({
          success: false,
          message: "Insufficient credits. You need at least 50 credits to generate 10 questions."
        })
      }
    } else if (No_of_questions == 15) {
      if (user.credits < 75) {
        return res.status(400).json({
          success: false,
          message: "Insufficient credits. You need at least 75 credits to generate 15 questions."
        })
      }
    } else if (No_of_questions == 20) {
      if (user.credits < 100) {
        return res.status(400).json({
          success: false,
          message: "Insufficient credits. You need at least 100 credits to generate 20 questions."
        })
      }
    }

    const projectText = Array.isArray(projects) && projects.length ? projects.join(",") : "None"
    const skillsText = Array.isArray(skills) && skills.length ? skills.join(",") : "None"
    const safeResume = resumeText?.trim() || "None";

    const userPrompt = `
    Role :${role}
    Experience: ${experience}
    Interview Mode:${mode}
    No of Questions:${No_of_questions}
    Projects: ${projectText}
    Skills: ${skillsText}
    Resume: ${safeResume}
    `
    if (!userPrompt) {
      return res.status(400).json({
        success: false,
        message: "Prompt content is empty."
      })
    }

    const messages = [
      {
        role: "system",
        content: `
        You are a real human interviewer conducting a professional interview.
        
        Speak in simple, natural English as if you are directly talking to the canditate.
        
        Generate exactly ${No_of_questions} Questions.
        
        Strict Rules:
        1.Each question must contain between 15 to 25 words.
        2.Each question must be a single complete sentence.
        3.Do not number them.
        4. Do not add explanations.
        5. Do not add extra text before and after .
        6. One question per line Only.
        7. Keep the language simple and conversational.
        8. Question must feel practical and realistic.


        Difficulty Levels:

      Divide the ${No_of_questions} questions into three difficulty levels:

      EASY (First 30% of questions):
      - Ask basic and fundamental questions.
      - Focus on definitions, concepts, and basic understanding.
      - Suitable for checking foundational knowledge.

      MEDIUM (Next 40% of questions):
      - Ask practical and application-based questions.
      - Focus on real-world scenarios and problem-solving.
      - Test the candidate's ability to apply their knowledge.

      HARD (Final 30% of questions):
      - Ask advanced and challenging questions.
      - Focus on complex scenarios, debugging, optimization, and decision-making.
      - Test deep technical understanding and practical experience.

      Important:
      - Start with easy questions and gradually increase difficulty.
      - Maintain the exact question count.
      - Follow the difficulty distribution according to the total number of questions.
      - Do not mention difficulty levels in the output.
      - Do not label questions as Easy, Medium, or Hard.
      - Only generate the interview questions.
        
      
      Make question based on the candidate's role, experience,interview mode, projects, skills and resume details.`
      },
      {
        role: "user",
        content: userPrompt
      }
    ]

    const aiResponse = await askAI(messages)

    if (!aiResponse || !aiResponse.trim()) {
      return res.status(500).json({
        success: false,
        message: "AI response is empty. Please try again."
      })
    }

    const questionsArray = aiResponse.split("\n").map(q => q.trim()).filter(q => q.length > 0).slice(0, ${ No_of_questions });

    if (questionsArray.length === 0) {
      return res.status(500).json({
        success: false,
        message: "No valid questions generated. Please try again."
      })
    }

    user.credits -= No_of_questions * 5;
    await user.save();

    const Interview = await Interview.create({
      userId:
    })

  } catch (error) {

  }
}