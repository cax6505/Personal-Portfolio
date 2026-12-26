"use client";

export function ResumeTools() {
  return (
    <div className="resume-tools">
      <button className="press" onClick={() => window.print()}>
        Save as PDF
      </button>
    </div>
  );
}
