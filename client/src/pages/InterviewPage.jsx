import React, { useState } from "react";
import InterviewType from "../components/InterviewType";
import Interview from "../components/Interview";
import InterviewReport from "../components/InterviewReport";

const InterviewPage = () => {
  const [step, setStep] = useState(1);
  const [interviewData, setInterviewData] = useState(null);
  return (
    <div className="min-h-screen bg-gray-50">
      {step === 1 && (
        <InterviewType
          onStart={(data) => {
            setInterviewData(data);
            setStep(2);
          }}
        />
      )}
      {step === 2 && (
        <Interview
          interviewData={interviewData}
          onFinish={(report) => {
            setInterviewData(report);
            setStep(3);
          }}
        />
      )}
      {step === 3 && <InterviewReport report={interviewData} />}
    </div>
  );
};

export default InterviewPage;
