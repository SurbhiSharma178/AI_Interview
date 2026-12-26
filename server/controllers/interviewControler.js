import fs from "fs";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { askAI } from "../services/openRouterService.js";
import User from "../models/userModel.js";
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
  console.log("generateQuestions called with body:");
  try {
    let { role, experience, mode, No_of_questions, projects, skills, resumeText } = req.body;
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

    const questionsArray = aiResponse.split("\n").map(q => q.trim()).filter(q => q.length > 0).slice(0, No_of_questions);

    if (questionsArray.length === 0) {
      return res.status(500).json({
        success: false,
        message: "No valid questions generated. Please try again."
      })
    }

    user.credits -= No_of_questions * 5;
    await user.save();

    const interview = await Interview.create({
      userId: userId,
      role: role,
      experience: experience,
      mode: mode,
      No_of_questions: No_of_questions,
      resumeText: safeResume,
      questions: questionsArray.map((q, index) => ({
        question: q,
        difficulty:
          index < Math.floor(No_of_questions * 0.3)
            ? "Easy"
            : index < Math.floor(No_of_questions * 0.7)
              ? "Medium"
              : "Hard",

        timeLimit:
          index < Math.floor(No_of_questions * 0.3)
            ? 60
            : index < Math.floor(No_of_questions * 0.7)
              ? 90
              : 120
      }))
    })

    return res.status(200).json({
      success: true,
      message: "Interview questions generated successfully.",
      data: {
        interviewId: interview._id,
        creditLeft: user.credits,
        userName: user.name,
        questions: interview.questions
      }
    })

  } catch (error) {
    console.log("Error generating questions:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "An error occurred while generating interview questions."
    });

  }
}



export const submitAnswers = async (req, res) => {
  try {
    const { interviewId, questionIndex, answer, timeTaken } = req.body;
    const interview = await Interview.findById(interviewId);
    const question = interview.questions[questionIndex];

    //  If no answer 
    if (!answer) {
      question.score = 0
      question.feedback = "You did not submit your answer for this question."
      question.answer = ""
      await interview.save();

      return res.status(200).json({
        success: true,
        message: "Your answer has been automatically submitted as empty.",
        data: {
          score: question.score,
          feedback: question.feedback
        }
      })
    }


    // if time exceeded
    if (timeTaken > question.timeLimit) {
      question.score = 0
      question.feedback = "Time exceeded. You did not submit your answer within the allocated time limit."
      question.answer = answer
      await interview.save();
      return res.status(200).json({
        success: true,
        message: "Your answer has been submitted, but time exceeded.",
        data: {
          score: question.score,
          feedback: question.feedback
        }
      })
    }


    const messages = [
      {
        role: "system",
        content: `
        You are a professional human interviewer evaluting a candidate's answer om a real interview.
        
        Evalute naturally and fairly , like a real person would.
        
        Score the answer in these area (0-10):
        1. Confidence- Does the answer sounds clear , confident and well structured? 
        2. Relevance- Does the answer directly address the question and provide relevant information?
        3. Communication - Is the language is simple , clear and easy to understand?
        4. Correctness - Is the answer accurate , relavent and complete?
        
        
         Rules:
         - Be realistic and unbiased in the evaluation.
         - Do not give random high scores for poor answers or low scores for good answers.
         - If answer is weak , score low.
         - If answer is strong and detailed, score high.
         - Consider clarity, structure and relevance of the answer.

         Calculate :
         finalScore= (confidenceScore + relevanceScore + communicationScore + correctnessScore)/4
         finalScore should be rounded to the nearest integer.

         FeedBack Rules:
         - Write natural human feeback in simple English.
         - Provide constructive feedback on how to improve the answer in 20-25 words.
         - Sound like a real interviewer giving feedback to a candidate.
         - Do Not repeat the Questions.
         - Do not explain the score in the feedback.
         - Keep the tone professional , honest and encouraging.

          Return ONLY JSON in this formate:

          {
          "confidence":number,
          "relevance":number,
          "communication":number,
          "correctness":number,
          "finalScore":number,
          "feedback":string
          }

        `
      }, {
        role: "user",
        content: `Question :${question.question}
         Answer :${answer}`
      }
    ]


    const aiResponse = await askAI(messages)

    const parsed = JSON.parse(aiResponse)

    question.answer = answer
    question.confidence = parsed.confidence
    question.relevance = parsed.relevance
    question.communication = parsed.communication
    question.correctness = parsed.correctness
    question.score = parsed.finalScore
    question.feedback = parsed.feedback

    await interview.save();

    return res.status(200).json({
      success: true,
      message: "Answer submitted and evaluated successfully.",
      data: {
        feedback: parsed.feedback,
      }
    })

  } catch (error) {
    console.log("Error submitting answers:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "An error occurred while submitting answers."
    });
  }
}


export const finishInterview = async (req, res) => {
  try {
    const { interviewId } = req.body;
    const interview = await Interview.findById(interviewId);

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Failed to find Interview."
      })
    }

    const totalQuestions = interview.questions.length;

    let totalScore = 0
    let totalConfidence = 0
    let totalRelevance = 0
    let totalCommunication = 0
    let totalCorrectness = 0

    interview.questions.forEach((q) => {
      totalScore += q.score || 0
      totalConfidence += q.confidence || 0
      totalRelevance += q.relevance || 0
      totalCommunication += q.communication || 0
      totalCorrectness += q.correctness || 0
    })

    const finalScore = totalQuestions ? Math.round(totalScore / totalQuestions) : 0;
    const averageConfidence = totalQuestions ? Math.round(totalConfidence / totalQuestions) : 0;
    const averageRelevance = totalQuestions ? Math.round(totalRelevance / totalQuestions) : 0;
    const averageCommunication = totalQuestions ? Math.round(totalCommunication / totalQuestions) : 0;
    const averageCorrectness = totalQuestions ? Math.round(totalCorrectness / totalQuestions) : 0;

    await Interview.save();

    return res.status(200).json({
      success: true,
      message: "Interview finished successfully.",
      data: {
        finalScore: finalScore,
        confidence: averageConfidence,
        relevance: averageRelevance,
        communication: averageCommunication,
        correctness: averageCorrectness,
        questionWiseScore: interview.questions.map((q, index) => ({
          question: q.question,
          score: q.score || 0,
          feedback: q.feedback,
          confidence: q.confidence || 0,
          communication: q.communication || 0,
          relevance: q.relevance || 0,
          correctness: q.correctness || 0
        }))
      }
    })

  } catch (error) {
    console.log("Error finishing interview:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "An error occurred while finishing the interview."
    });
  }
}
