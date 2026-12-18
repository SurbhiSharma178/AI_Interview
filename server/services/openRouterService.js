import axios from "axios";

export const askAI = async (message) => {
  try {
    if (!message || !Array.isArray(message) || message.length === 0) {
      throw new Error("Invalid message format. Expected a non-empty array.");
    }

    const response = await axios.post("https://openrouter.ai/api/v1/chat/completions", {
      model: "openrouter/free",
      messages: message,
    }, {
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json'
      }
    })

    const content = response.data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content returned from the AI model.");
    }

    return content;
  } catch (error) {
    console.error("Error occurred while fetching AI responsev log :", error);
    throw new Error(`Error occurred while fetching AI response: ${error.message}`);
  }
}