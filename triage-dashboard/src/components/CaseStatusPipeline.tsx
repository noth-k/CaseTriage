import { Check } from 'lucide-react';

interface CaseStatusPipelineProps {
  activeStage: number;
  completedStages?: number[];
}

export function CaseStatusPipeline({ activeStage, completedStages = [] }: CaseStatusPipelineProps) {
  const stages = [
    'Submitted via ApplySG',
    'AI Pre-Assessment',
    'Officer Review',
    'Agency Verification',
    'Decision Issued'
  ];

  return (
    <div className="flex items-start justify-between px-10 py-8">
      {stages.map((stage, index) => {
        const stageNumber = index + 1;
        const isCompleted = completedStages.includes(stageNumber);
        const isActive = stageNumber === activeStage;
        const nextCompleted = completedStages.includes(stageNumber + 1);

        return (
          <div key={stageNumber} className="flex items-start flex-1">
            <div className="flex flex-col items-center flex-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                isCompleted ? 'bg-(--success-green) text-white' :
                isActive ? 'bg-(--primary-blue) text-white ring-4 ring-(--primary-blue-light)' :
                'border-2 border-(--border-strong) bg-white text-(--text-disabled)'
              }`}>
                {isCompleted ? (
                  <Check className="w-4 h-4" />
                ) : isActive ? (
                  <div className="w-2 h-2 bg-white rounded-full" />
                ) : (
                  <div className="w-2 h-2 bg-(--border-strong) rounded-full" />
                )}
              </div>
              <span className={`mt-2 text-xs text-center ${
                isActive ? 'font-semibold text-(--primary-blue)' :
                isCompleted ? 'text-(--text-secondary)' :
                'text-(--text-disabled)'
              }`}>
                {stage}
              </span>
            </div>

            {index < stages.length - 1 && (
              <div className={`h-0.5 flex-1 -mx-4 mt-4 ${
                isCompleted && (nextCompleted || stageNumber + 1 === activeStage)
                  ? 'bg-(--success-green)'
                  : isCompleted
                  ? 'bg-(--success-green)'
                  : 'bg-(--border-color)'
              }`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
