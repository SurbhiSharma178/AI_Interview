import express from "express"
import { isAuth } from "../middleware/isAuth.js"
import { analyzeResume, finishInterview, generateQuestions, submitAnswers } from "../controllers/interviewControler.js"
import { upload } from "../middleware/multer.js"

const router = express.Router()

router.post("/analyze-resume", isAuth, upload.single("resume"), analyzeResume)
router.post("/generate-questions", isAuth, generateQuestions)
router.post("/submit-answer", isAuth, submitAnswers)
router.post("/finish", isAuth, finishInterview)


export default router