import React, { useState } from "react";
import InterviewType from "../components/InterviewType.jsx";
import Interview from "../components/Interview.jsx";
import InterviewReport from "../components/InterviewReport.jsx";

const InterviewPage = () => {
  const [step, setStep] = useState(1);
  const [interviewData, setInterviewData] = useState(null);
  const [error, setError] = useState(null);

  const handleStart = (data) => {
    // console.log("Parent received data:", data);
    setInterviewData(data);
    setStep(2);
  };

 
  console.log("interviewData:", interviewData);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* {step === 1 && (
        <InterviewType
          onStart={(data) => {
            setInterviewData(data);
            setStep(2);
          }}
        />
      )} */}
      {step === 1 && <InterviewType onStart={handleStart} />}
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
