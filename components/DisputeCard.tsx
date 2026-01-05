
import React from 'react';
import { CreditCard, Plane, Mail, Cloud, FileText, Ticket } from 'lucide-react';
import { DisputeRecord } from '../types';

interface DisputeCardProps {
  record: DisputeRecord;
  isCloudActive: boolean;
  className?: string;
  onClick?: () => void;
}

export const DisputeCard: React.FC<DisputeCardProps> = ({ record, isCloudActive, className, onClick }) => {
  const formatCurrency = (amount: any) => {
    const num = Number(String(amount).replace(/[^0-9.-]+/g, ""));
    return isNaN(num) ? '£0.00' : num.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' });
  };

  const DataPoint = ({ label, value, icon, className, truncate }: any) => (
    <div className={`flex flex-col ${className || ''}`}>
      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">{label}</span>
      <div className={`flex items-center gap-1.5 text-xs font-medium text-gray-700 ${truncate ? 'overflow-hidden' : ''}`}>
        {icon}
        <span className={truncate ? 'truncate' : ''} title={typeof value === 'string' ? value : undefined}>{value || '-'}</span>
      </div>
    </div>
  );

  const getBookingStatusStyles = (status?: string) => {
    if (!status) return 'bg-gray-100 text-gray-400 border-gray-200';
    switch (status) {
      case 'Fully Used': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Partially Used': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Open': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Suspended': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Refunded': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Exchanged': return 'bg-cyan-50 text-cyan-700 border-cyan-200';
      case 'Ticket Not Issued': return 'bg-slate-100 text-slate-700 border-slate-300';
      case 'Voided': return 'bg-red-50 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  return (
    <div 
        className={`bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col overflow-hidden group ${className || ''} cursor-pointer`}
        onClick={onClick}
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
        <div className="flex justify-between items-start mb-3">
          <div className="flex flex-col overflow-hidden pr-2">
            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">MERCHANT</span>
            <span className="text-xs font-semibold text-gray-800 truncate" title={record.merchant}>{record.merchant}</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">CYCLE</span>
            <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 rounded border border-gray-200">{record.cycle}</span>
          </div>
        </div>

        <div className="flex justify-between items-end mb-4">
          <div>
            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-0.5">CASE REFERENCE</span>
            <h3 className="text-lg font-bold text-indigo-600 font-mono tracking-tight group-hover:text-indigo-700">{record.caseReference}</h3>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-0.5">TRANS AMOUNT</span>
            <span className="text-lg font-bold text-gray-900 leading-none">{formatCurrency(record.transactionAmount)}</span>
          </div>
        </div>
        
        <div className="flex justify-between text-xs pt-3 border-t border-dotted border-gray-200">
            <div>
                <span className="text-[10px] text-gray-400 font-bold uppercase block mb-0.5">DISPUTE</span>
                <span className="text-red-600 font-bold font-mono">{record.disputeAmount ? formatCurrency(record.disputeAmount) : '-'}</span>
            </div>
            <div className="text-right">
                <span className="text-[10px] text-gray-400 font-bold uppercase block mb-0.5">DATE</span>
                <span className="text-gray-600 font-medium">{record.datePost || 'N/A'}</span>
            </div>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4 flex-1 bg-white">
        <div className="flex justify-between border-b border-gray-50 pb-3 mb-1">
            <DataPoint label="VERIFICATION" value={
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${record.opayoMatch === 'MATCH' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-700 border-orange-200'}`}>
                  {record.opayoMatch === 'MATCH' ? 'VERIFIED' : 'UNVERIFIED'}
                </span>
            } />
            <div className="text-right">
              <DataPoint className="items-end" label="LAST 4" icon={<CreditCard size={12}/>} value={<span className="font-mono">•••• {record.cardLast4}</span>} />
            </div>
        </div>

        <div className="flex justify-between items-start gap-4">
          <DataPoint className="flex-1" label="REASON" value={<span className="bg-gray-100 px-2 py-0.5 rounded border border-gray-200 font-mono text-xs whitespace-nowrap overflow-hidden text-ellipsis">{record.reasonCode}</span>} />
          <DataPoint className="flex-1 items-end" label="STATUS" value={
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tight border ${getBookingStatusStyles(record.bookingStatus)}`}>
              <Ticket size={10} />
              {record.bookingStatus || 'Unset'}
            </span>
          } />
        </div>
        
        {/* Enriched Data */}
        {(record.penairMatch === 'MATCH' || record.emailId) && (
          <div className="mt-2 pt-3 border-t border-dashed border-gray-200 bg-gray-50/50 -mx-4 px-4 pb-2">
            <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest mb-2 block text-center">— Travel & Contact —</span>
            {record.penairMatch === 'MATCH' && (
              <div className="grid grid-cols-2 gap-3 mb-2">
                <DataPoint label="AIRLINE" value={record.airlineCode} icon={<Plane size={12} />} />
                <DataPoint label="DESTINATION" value={record.destination} />
              </div>
            )}
            {record.emailId && <DataPoint label="EMAIL" icon={<Mail size={12}/>} truncate value={record.emailId} />}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="bg-gray-50 px-4 py-2 border-t border-gray-200 flex justify-between items-center">
        <div className="flex flex-col">
            <span className="text-[9px] font-bold text-gray-400 uppercase">SOURCE</span>
            <div className="flex items-center gap-1.5 truncate max-w-[150px]">
              {isCloudActive ? <Cloud size={10} className="text-emerald-500"/> : <FileText size={10} className="text-gray-400"/>}
              <span className="truncate text-[10px] text-gray-500" title={record.sourceReport}>{record.sourceReport}</span>
            </div>
        </div>
        <div className="flex flex-col items-end">
            <span className="text-[9px] font-bold text-gray-400 uppercase">IMPORTED</span>
            <span className="text-[10px] text-gray-500">{record.importDate ? record.importDate.split(' ')[0] : '-'}</span>
        </div>
      </div>
    </div>
  );
};
