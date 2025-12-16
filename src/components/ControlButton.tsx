import React from 'react';

interface ControlButtonProps {
  isActive: boolean;
  onClick: () => void;
}

const MicrophoneIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Zm0 12.5a3.5 3.5 0 0 1-3.5-3.5h2a1.5 1.5 0 0 0 3 0h2a3.5 3.5 0 0 1-3.5 3.5Z" />
        <path d="M10.153 17.514C7.83 17.159 6 15.062 6 12.5H4c0 3.29 2.54 6 5.68 6.476v2.024h2.64v-2.024C15.46 18.5 18 15.79 18 12.5h-2c0 2.562-1.83 4.659-4.153 5.014Z" />
    </svg>
);

const StopIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M4 4h16v16H4V4Z" />
    </svg>
);


export const ControlButton: React.FC<ControlButtonProps> = ({ isActive, onClick }) => {
  const buttonClasses = `
    w-20 h-20 rounded-full flex items-center justify-center
    transition-all duration-300 ease-in-out
    focus:outline-none focus:ring-4 focus:ring-opacity-50
    shadow-lg hover:shadow-2xl
    ${isActive 
        ? 'bg-[#D8FE56] hover:bg-[#c7ea4e] focus:ring-[#c7ea4e] text-[#591270]' 
        : 'bg-[#591270] hover:bg-[#4a0f5c] focus:ring-[#4a0f5c] text-white'
    }
  `;

  return (
    <button onClick={onClick} className={buttonClasses} aria-label={isActive ? 'Sessie stoppen' : 'Sessie starten'}>
      {isActive ? <StopIcon className="w-8 h-8"/> : <MicrophoneIcon className="w-8 h-8"/>}
    </button>
  );
};