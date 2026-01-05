
import React, { useState, useMemo } from 'react';
import { Search, History, Database, Activity, LayoutGrid, List } from 'lucide-react';
import { SavedReport, DisputeRecord } from '../types';
import { DisputeCard } from './DisputeCard';

interface HistoryArchiveProps {
  reports: SavedReport[];
  isCloudActive: boolean;
  onCardClick: (record: DisputeRecord) => void;
}

export const HistoryArchive: React.FC<HistoryArchiveProps> = ({ reports, isCloudActive, onCardClick }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewType, setViewType] = useState<'sessions' | 'records'>('records');

  const allRecords = useMemo(() => {
    return reports.flatMap(report => 
      report.anomalies.map(record => ({
        ...record,
        importDate: new Date(report.timestamp).toLocaleString(),
        sourceReport: report.name,
        reportId: report.id, // CRITICAL: Ensure reportId is attached for persistence
        _ts: report.timestamp
      }))
    ).sort((a, b) => (b._ts || 0) - (a._ts || 0));
  }, [reports]);

  const filteredRecords = useMemo(() => {
    if (!searchTerm) return allRecords;
    const lower = searchTerm.toLowerCase();
    return allRecords.filter(r => 
      r.caseReference.toLowerCase().includes(lower) ||
      r.merchant.toLowerCase().includes(lower) ||
      r.reasonCode.toLowerCase().includes(lower)
    );
  }, [allRecords, searchTerm]);

  return (
    <div className="p-10 max-w-[1600px] mx-auto w-full space-y-10 animate-fade-in pb-24">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight uppercase">Master Archive</h2>
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1 flex items-center gap-2">
            <Activity size={12} className="text-indigo-500" />
            Aggregated Portal History & Cloud Logs
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-1 flex shadow-sm">
            <button 
              onClick={() => setViewType('sessions')}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${viewType === 'sessions' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <LayoutGrid size={14} /> Sessions
            </button>
            <button 
              onClick={() => setViewType('records')}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${viewType === 'records' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <List size={14} /> Records
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
            <input 
              type="text" 
              placeholder="Search master database..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-11 pr-6 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-bold text-slate-900 w-64 md:w-80 outline-none focus:border-indigo-500 shadow-sm transition-all"
            />
          </div>
        </div>
      </header>

      {viewType === 'records' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
          {filteredRecords.map((record, idx) => (
            <DisputeCard 
              key={`${record.caseReference}-${idx}`} 
              record={record} 
              isCloudActive={isCloudActive} 
              onClick={() => onCardClick(record)}
            />
          ))}
          {filteredRecords.length === 0 && (
            <div className="col-span-full py-20 text-center bg-white rounded-[2.5rem] border-2 border-dashed border-slate-100">
               <p className="text-slate-300 font-black uppercase tracking-widest italic">No matching records identified in central archive</p>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reports.map(report => (
            <div key={report.id} className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/50 hover:border-indigo-200 transition-all group">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform">
                  <History size={24} />
                </div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{new Date(report.timestamp).toLocaleDateString()}</span>
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2 truncate" title={report.name}>{report.name}</h3>
              <p className="text-xs text-slate-500 font-medium mb-6 flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                {report.newFileName}
              </p>
              <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black text-slate-400 uppercase">Volume</span>
                  <span className="text-lg font-black text-indigo-600">{report.summaryStats.count}</span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[9px] font-black text-slate-400 uppercase">Impact</span>
                  <span className="text-lg font-black text-slate-900">£{report.summaryStats.totalValue.toLocaleString()}</span>
                </div>
              </div>
            </div>
          ))}
          {reports.length === 0 && (
             <div className="col-span-full py-20 text-center bg-white rounded-[2.5rem] border-2 border-dashed border-slate-100">
                <p className="text-slate-300 font-black uppercase tracking-widest italic">No session history available</p>
             </div>
          )}
        </div>
      )}
    </div>
  );
};
