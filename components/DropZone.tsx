
import React, { useCallback, useRef } from 'react';
import { FileSpreadsheet, Check, X, FilePlus, Cloud, RefreshCw, Settings, AlertCircle } from 'lucide-react';

interface DropZoneProps {
  label: string;
  file: File | null;
  onFileSelect: (file: File) => void;
  onClear?: () => void;
  disabled?: boolean;
  isSecondary?: boolean;
  isDriveSynced?: boolean;
  isSyncing?: boolean;
  isSyncError?: boolean;
  onOpenSettings?: () => void;
}

export const DropZone: React.FC<DropZoneProps> = ({ 
  label, 
  file, 
  onFileSelect, 
  onClear, 
  disabled, 
  isSecondary, 
  isDriveSynced, 
  isSyncing,
  isSyncError,
  onOpenSettings 
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  }, [onFileSelect, disabled]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.preventDefault(); 
    e.stopPropagation(); 
    
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    
    if (onClear) onClear();
  };

  const baseClasses = "relative group rounded-xl transition-all duration-300 ease-out flex flex-col items-center justify-center cursor-pointer overflow-hidden";
  
  const activeClasses = file
    ? "bg-emerald-50/50 border-2 border-emerald-400"
    : disabled
      ? "bg-gray-50 border-2 border-dashed border-gray-200 opacity-60 cursor-not-allowed"
      : isSyncError
        ? "bg-red-50/50 border-2 border-red-300"
        : isDriveSynced
          ? "bg-indigo-50/30 border-2 border-dashed border-indigo-300"
          : isSecondary
            ? "bg-white border-2 border-dashed border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/30"
            : "bg-white border-2 border-dashed border-indigo-200 hover:border-indigo-500 hover:bg-indigo-50/30 hover:shadow-md";

  const sizeClasses = isSecondary ? "min-h-[140px] p-6" : "min-h-[200px] p-8";

  return (
    <div 
      className={`${baseClasses} ${activeClasses} ${sizeClasses}`}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleChange}
        disabled={disabled}
      />

      {isDriveSynced && (
        <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
           {isSyncing ? (
             <div className="bg-indigo-100 text-indigo-600 px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow-sm border border-indigo-200">
               <RefreshCw size={10} className="animate-spin" /> Fetching
             </div>
           ) : isSyncError ? (
             <div className="bg-red-500 text-white px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow-md border border-red-400 animate-fade-in">
               <AlertCircle size={10} /> Sync Error
             </div>
           ) : (
             <div className="bg-emerald-500 text-white px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow-md border border-emerald-400 animate-fade-in">
               <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div> Live Watch
             </div>
           )}
           {onOpenSettings && (
             <button 
               onClick={(e) => { e.stopPropagation(); onOpenSettings(); }}
               className="p-1.5 bg-white border border-gray-100 rounded-full text-gray-400 hover:text-indigo-600 shadow-sm transition-colors"
             >
               <Settings size={12} />
             </button>
           )}
        </div>
      )}
      
      {file ? (
        <div className="flex flex-col items-center text-center animate-fade-in relative z-10 w-full">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3 shadow-sm border border-emerald-200">
             <Check size={24} strokeWidth={3} />
          </div>
          <p className="font-bold text-gray-800 text-sm truncate max-w-[90%] px-2">
            {file.name}
          </p>
          <p className="text-[10px] text-emerald-600 font-black uppercase tracking-widest mt-1">Ready for Analysis</p>
          
          {onClear && !disabled && (
            <button
              onClick={handleClear}
              className="mt-4 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 text-gray-400 hover:text-red-500 bg-white border border-gray-200 hover:border-red-200 px-3 py-1.5 rounded-full transition-all shadow-sm"
            >
              <X size={12} />
              Remove Local
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center text-center pointer-events-none">
          <div className={`
             rounded-2xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110 duration-300
             ${isSyncError 
                ? 'w-16 h-16 bg-red-50 text-red-500 shadow-xl shadow-red-100/50'
                : isDriveSynced
                  ? 'w-16 h-16 bg-indigo-50 text-indigo-500 shadow-xl shadow-indigo-100/50'
                  : isSecondary 
                    ? 'w-10 h-10 bg-gray-50 text-gray-400 group-hover:bg-indigo-50 group-hover:text-indigo-500' 
                    : 'w-16 h-16 bg-indigo-50 text-indigo-500 shadow-indigo-100 shadow-lg'
             }
          `}>
             {isSyncError ? <AlertCircle size={32}/> : isDriveSynced ? <Cloud size={32} /> : isSecondary ? <FilePlus size={20} /> : <FileSpreadsheet size={32} />}
          </div>
          
          <div>
            <p className={`font-black uppercase tracking-tight ${isSecondary ? 'text-xs text-gray-400' : 'text-sm text-gray-800'}`}>
              {label}
            </p>
            <p className="text-[10px] text-gray-400 mt-2 font-medium">
              {isSyncError ? 'Watch failed - check Bridge' : isDriveSynced ? 'Automatic sync active' : 'Drag & drop Excel file'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
