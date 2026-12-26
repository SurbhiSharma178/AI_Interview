import axios from "axios";

const backendUrl =
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

const publicApiClient = axios.create({
  baseURL: `${backendUrl}/api`,
  withCredentials: true,
});

const authenticatedApiClient = axios.create({
  baseURL: `${backendUrl}/api`,
  withCredentials: true,
});

export const publicApi = {
  auth: {
    google: (user) => publicApiClient.post("/auth/google", user),
    logout: () => publicApiClient.get("/auth/logout"),
  },
};

export const authenticatedApi = {
  user: {
    getProfile: () => authenticatedApiClient.get("/user/profile"),
  },
  interview: {
    analyzeResume: (formData) =>
      authenticatedApiClient.post("/interview/analyze-resume", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }),

    generateQuestions: (data) => authenticatedApiClient.post("/interview/generate-questions", data, {
      headers: {
        "Content-Type": "application/json",
      }
    }),
    submitAnswer: (answerData) =>
      authenticatedApiClient.post("/interview/submit-answer", answerData),
    finishInterview: () => authenticatedApiClient.post("/interview/finish"),
  },

};

export const logout = async () => {
  try {
    await publicApi.auth.logout();
  } catch (error) {
    console.error("Logout failed:", error);
  }
}