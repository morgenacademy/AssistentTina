import React from 'react';
import type { ProjectPlan } from '../types';
import { exportPlanAsTxt, exportPlanToGoogleDrive } from '../utils/export';

interface ProjectPlanViewProps {
  plan: ProjectPlan | null;
  setStatus: (status: string) => void;
}

const ExportIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className}>
        <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
        <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
    </svg>
);

const GoogleDriveIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor" className={className}>
        <path d="M339 39l-118 204h224L339 39z" />
        <path d="M157 401l-59-102 118-204 59 102-118 204z" />
        <path d="M451 401l-59-102-118 204h118l59-102z" />
    </svg>
);

const buttonBaseClasses = "font-bold py-2 px-3 rounded-lg flex items-center gap-2 transition-colors duration-200 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed";
const txtButtonClasses = "bg-[#D8FE56] hover:bg-[#c7ea4e] text-[#591270]";
const driveButtonClasses = "bg-gray-200 hover:bg-gray-300 text-[#591270]";

export const ProjectPlanView: React.FC<ProjectPlanViewProps> = ({ plan, setStatus }) => {

  const handleTxtExport = () => {
    if (plan) {
      exportPlanAsTxt(plan);
    }
  };

  const handleDriveExport = async () => {
    if (plan) {
      try {
        await exportPlanToGoogleDrive(plan, setStatus);
      } catch (error) {
        console.error(error);
        // Status is set by the export function
      }
    }
  };

  return (
    <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-lg p-6 h-full flex flex-col">
      <div className="flex justify-between items-center mb-4 pb-4 border-b border-[#591270]/20">
        <h2 className="text-2xl font-bold text-[#591270] font-['Barlow']">Projectplan</h2>
        <div className="flex gap-2">
            <button
                onClick={handleTxtExport}
                disabled={!plan}
                className={`${buttonBaseClasses} ${txtButtonClasses}`}
                aria-label="Exporteren als tekstbestand"
            >
                <ExportIcon className="w-5 h-5" />
                <span className="hidden sm:inline">Exporteren</span>
            </button>
             <button
                onClick={handleDriveExport}
                disabled={!plan}
                className={`${buttonBaseClasses} ${driveButtonClasses}`}
                aria-label="Opslaan in Google Drive"
            >
                <GoogleDriveIcon className="w-5 h-5" />
                <span className="hidden sm:inline">Drive</span>
            </button>
        </div>
      </div>
      
      <div className="overflow-y-auto pr-2 flex-grow">
        {plan ? (
            <>
                <div className="mb-6">
                <h3 className="text-xl font-semibold text-[#591270] font-['Barlow']">{plan.projectName}</h3>
                </div>

                <div className="mb-6">
                <h4 className="text-lg font-semibold text-[#591270]/90 mb-2 font-['Barlow']">Beschrijving</h4>
                <p className="text-[#591270] bg-[#d5c3dc]/50 p-3 rounded-lg">{plan.description}</p>
                </div>

                <div>
                <h4 className="text-lg font-semibold text-[#591270]/90 mb-2 font-['Barlow']">To-Do Lijst</h4>
                <ul className="space-y-2">
                    {plan.todos.map((todo, index) => (
                    <li key={index} className="flex items-start p-3 bg-[#d5c3dc]/50 rounded-lg">
                        <span className="text-[#591270] font-bold mr-3">{index + 1}.</span>
                        <span className="text-[#591270]">{todo}</span>
                    </li>
                    ))}
                </ul>
                </div>
            </>
        ) : (
            <div className="text-[#591270] h-full pt-4">
                 <div className="space-y-3">
                    <h3 className="text-xl font-semibold text-[#591270] font-['Barlow']">Over Tina</h3>
                    <p>
                        Tina helpt je met je projectplan of idee. Ze geeft je een uitgewerkt projectplan en noemt de ToDo's zodat jij deze kunt exporteren en in kunt zetten. Altijd voor jou beschikbaar.
                    </p>
                    <p className="text-sm text-[#591270]/80 pt-3 border-t border-[#591270]/20">
                        Deze assistent is gebouwd door{' '}
                        <a
                            href="https://www.morgenacademy.nl"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#591270] underline font-semibold"
                        >
                            Morgen Academy
                        </a>
                        . Morgen Academy ziet niet welke data je invoert.
                    </p>
                 </div>
            </div>
        )}
      </div>
    </div>
  );
};
