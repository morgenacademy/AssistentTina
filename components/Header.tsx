import React from 'react';

export const Header: React.FC = () => {
  return (
    <header className="text-center p-6 border-b border-[#591270]/20">
      <div className="inline-flex items-center" aria-label="Morgen">
        <h1 className="text-5xl font-bold text-[#591270] font-['Barlow'] tracking-wider">
          MORGEN
        </h1>
        <div className="w-4 h-4 bg-[#D8FE56] ml-2"></div>
      </div>
    </header>
  );
};
