
import React, { useState, useMemo } from 'react';
import { DisputeRecord } from '../types';
import { AlertTriangle, Copy, Check, Download, ArrowUpDown, ArrowUp, ArrowDown, Calendar, FileText, CheckCircle, XCircle, Link as LinkIcon, Ticket, ChevronDown, Clock, Ban, Undo2, Activity, Lock, Banknote, MessageSquare } from 'lucide-react';

// Access the global XLSX variable
declare const XLSX: any;

interface ResultTableProps {
  data: DisputeRecord[];
  canEditTicketing?: boolean;
  canEditRefunds?: boolean;
  onCaseRefClick?: (record: DisputeRecord) => void;
  onUpdateField?: (record: DisputeRecord, field: keyof DisputeRecord, value: string) => void;
}

type SortKey = keyof DisputeRecord | 'importDate' | 'sourceReport';
type SortDirection = 'asc' | 'desc';

const TableDropdown = ({ value, options, onChange, icon: Icon, colorStyles, disabled }: any) => (
  <div className={`relative inline-flex items-center rounded-full border px-3 py-1.5 transition-all min-w-[120px] ${colorStyles} ${disabled ? 'opacity-60 cursor-not-allowed border-slate-200 bg-slate-50' : 'hover:ring-2 hover:ring-indigo-100'}`}>
    <Icon size={10} className="mr-2 shrink-0 opacity-70" />
    <select 
      value={value || ""} 
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`appearance-none bg-transparent outline-none text-[9px] font-black uppercase tracking-tight pr-5 z-10 relative w-full -webkit-appearance-none ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <option value="" disabled className="bg-white text-slate-400">Unset</option>
      {options.map((opt: string) => (
        <option key={opt} value={opt} className="text-slate-900 font-bold bg-white">{opt}</option>
      ))}
    </select>
    <div className="absolute right-2.5 pointer-events-none opacity-60">
      {disabled ? <Lock size={10} className="text-slate-300" /> : <ChevronDown size={10} />}
    </div>
  </div>
);

export const ResultTable: React.FC<ResultTableProps> = ({ 
  data, 
  canEditTicketing = false, 
  canEditRefunds = false,
  onCaseRefClick, 
  onUpdateField 
}) => {
  const [copied, setCopied] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection } | null>(null);

  const isHistoryView = data.length > 0 && 'importDate' in data[0];

  const sortedData = useMemo(() => {
    if (!sortConfig) return data;
    return [...data].sort((a, b) => {
      const aValue = a[sortConfig.key as keyof DisputeRecord];
      const bValue = b[sortConfig.key as keyof DisputeRecord];
      if (sortConfig.key === 'transactionAmount' || sortConfig.key === 'disputeAmount') {
        const aNum = Number(String(aValue).replace(/[^0-9.-]+/g, ""));
        const bNum = Number(String(bValue).replace(/[^0-9.-]+/g, ""));
        return sortConfig.direction === 'asc' ? aNum - bNum : bNum - aNum;
      }
      const strA = String(aValue || '');
      const strB = String(bValue || '');
      if (strA < strB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (strA > strB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortConfig]);

  const handleSort = (key: SortKey) => {
    let direction: SortDirection = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleCopy = async () => {
    try {
      const coreHeaders = [
        'Cycle', 'Merchant', 'Due Date', 'Case Reference', 'Last 4', 
        'Reason Code', 'Reason Category', 'Transaction Date', 'Date Post', 'Transaction Amount', 'Dispute Amount', 
        'Booking Status', 'Schedule Change', 'No Show', 'Cancellation Penalty',
        'Refund Status', 'Remarks',
        'Opayo Match', 'Link Ref', 'Booking Address', 'Trans. Address',
        'Folder Number', 'Travel Date', 'Origin', 'Destination', 'Airline Code', 'Invoice date', 'Return Date', 'Email ID'
      ];
      const headers = isHistoryView ? ['Import Date', 'Source File', ...coreHeaders] : coreHeaders;
      const rows = sortedData.map(row => {
        const coreCells = [
          row.cycle, row.merchant, row.dueDate, row.caseReference, row.cardLast4,
          row.reasonCode, row.reasonCategory, row.transactionDate, row.datePost || '',
          row.transactionAmount, row.disputeAmount || '', row.bookingStatus || 'N/A',
          row.scheduleChange || 'N/A', row.noShow || 'N/A', row.cancellationPenalty || 'N/A',
          row.refundStatus || 'N/A', row.remarks || 'N/A',
          row.opayoMatch, row.opayoReference || '', row.bookingAddress || '', row.transAddress || '',
          row.folderNumber || '', row.travelDate || '', row.origin || '', row.destination || '',
          row.airlineCode || '', row.invoiceDate || '', row.returnDate || '', row.emailId || ''
        ];
        return isHistoryView ? [row.importDate, row.sourceReport, ...coreCells].join('\t') : coreCells.join('\t');
      }).join('\n');
      await navigator.clipboard.writeText(`${headers.join('\t')}\n${rows}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) { console.error('Failed to copy:', err); }
  };

  const handleDownloadExcel = () => {
    if (typeof XLSX === 'undefined') { return; }
    const wsData = sortedData.map(row => {
      const base = {
        'Cycle': row.cycle, 'Merchant': row.merchant, 'Due Date': row.dueDate, 'Case Reference': row.caseReference,
        'Card Last 4': row.cardLast4, 'Reason Code': row.reasonCode, 'Reason Category': row.reasonCategory,
        'Transaction Date': row.transactionDate, 'Date Post': row.datePost || '', 'Transaction Amount': row.transactionAmount,
        'Dispute Amount': row.disputeAmount || '', 'Booking Status': row.bookingStatus || 'N/A',
        'Schedule Change': row.scheduleChange || 'N/A', 'No Show': row.noShow || 'N/A', 'Cancellation Penalty': row.cancellationPenalty || 'N/A',
        'Refund Status': row.refundStatus || 'N/A', 'Remarks': row.remarks || 'N/A',
        'Opayo Status': row.opayoMatch, 'Link Ref': row.opayoReference || '', 'Booking Address': row.bookingAddress || '',
        'Trans. Address': row.transAddress || '', 'Folder Number': row.folderNumber || '', 'Travel Date': row.travelDate || '',
        'Origin': row.origin || '', 'Destination': row.destination || '', 'Airline Code': row.airlineCode || '',
        'Invoice date': row.invoiceDate || '', 'Return Date': row.returnDate || '', 'Email ID': row.emailId || ''
      };
      return isHistoryView ? { 'Import Date': row.importDate, 'Source File': row.sourceReport, ...base } : base;
    });
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Anomalies");
    XLSX.writeFile(wb, `Dispute_Anomalies_${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortConfig?.key !== column) return <ArrowUpDown size={12} className="text-gray-300 opacity-0 group-hover/th:opacity-100 transition-opacity" />;
    return sortConfig.direction === 'asc' ? <ArrowUp size={12} className="text-indigo-600" /> : <ArrowDown size={12} className="text-indigo-600" />;
  };

  const renderHeader = (label: string, key: SortKey, align: 'left' | 'right' = 'left') => (
    <th 
      scope="col" 
      className={`px-6 py-4 text-${align} text-[10px] font-black text-gray-500 uppercase tracking-widest cursor-pointer hover:bg-gray-100 hover:text-indigo-600 transition-colors group/th select-none whitespace-nowrap bg-gray-50/95 backdrop-blur-sm border-b border-gray-200`}
      onClick={() => handleSort(key)}
    >
      <div className={`flex items-center gap-1.5 ${align === 'right' ? 'justify-end' : 'justify-start'}`}>
        {label}
        <SortIcon column={key} />
      </div>
    </th>
  );

  const getStatusStyles = (val?: string) => {
    if (!val || val === 'N/A' || val === 'No') return 'bg-gray-50 text-gray-400 border-gray-200';
    if (val === 'Yes' || val === 'Fully Used' || val === 'Full Refund' || val === 'Refunded') return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    if (val === 'Partially Used' || val === 'Partial Refund') return 'bg-blue-50 text-blue-700 border-blue-100';
    if (val === 'Open') return 'bg-indigo-50 text-indigo-700 border-indigo-100';
    if (val === 'Suspended') return 'bg-amber-50 text-amber-700 border-amber-100';
    if (val === 'TDNF') return 'bg-red-50 text-red-700 border-red-100';
    return 'bg-slate-50 text-slate-700 border-slate-200';
  };

  const refundOptions = ['Fully Used', 'Partially Used', 'Open', 'Suspended', 'Refunded', 'Exchanged', 'Tkt Not Issued', 'Voided', 'TDNF', 'Partial Refund'];

  return (
    <div className={`bg-white ${!isHistoryView ? 'rounded-[2rem] shadow-2xl shadow-slate-200/50 border border-slate-100' : ''} overflow-hidden animate-fade-in flex flex-col`}>
      {!isHistoryView && (
        <div className="p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center space-x-5">
            <div className="bg-indigo-600 p-3 rounded-2xl text-white shadow-lg shadow-indigo-100">
              <Activity size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">Active Dispute Delta</h2>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Found {sortedData.length} records requiring resolution</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleDownloadExcel} className="flex items-center gap-2 px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-indigo-200 transition-all shadow-sm"><Download size={14} /> Export XLSX</button>
            <button onClick={handleCopy} className={`flex items-center gap-2 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all shadow-lg ${copied ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-900 border-transparent text-white hover:bg-indigo-600'}`}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy All Data'}</button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto max-h-[70vh] custom-scrollbar">
        <table className="min-w-full divide-y divide-slate-100 relative">
          <thead className="sticky top-0 z-20">
            <tr>
              {isHistoryView && renderHeader('Import Date', 'importDate')}
              {isHistoryView && renderHeader('Source File', 'sourceReport')}
              {renderHeader('Cycle', 'cycle')}
              {renderHeader('Merchant', 'merchant')}
              {renderHeader('Due Date', 'dueDate')}
              {renderHeader('Case Reference', 'caseReference')}
              
              {/* Resolution Columns */}
              <th className="px-6 py-4 bg-indigo-50/30 text-[10px] font-black text-indigo-700 uppercase tracking-widest border-b border-indigo-100">Booking Status</th>
              <th className="px-6 py-4 bg-indigo-50/30 text-[10px] font-black text-indigo-700 uppercase tracking-widest border-b border-indigo-100">Schedule Change</th>
              <th className="px-6 py-4 bg-indigo-50/30 text-[10px] font-black text-indigo-700 uppercase tracking-widest border-b border-indigo-100">No Show</th>
              <th className="px-6 py-4 bg-indigo-50/30 text-[10px] font-black text-indigo-700 uppercase tracking-widest border-b border-indigo-100">Cancellation / Penalty</th>
              
              {/* Refund Columns */}
              <th className="px-6 py-4 bg-emerald-50/30 text-[10px] font-black text-emerald-700 uppercase tracking-widest border-b border-emerald-100">Refund Status</th>
              <th className="px-6 py-4 bg-emerald-50/30 text-[10px] font-black text-emerald-700 uppercase tracking-widest border-b border-emerald-100">Remarks</th>

              {renderHeader('Last 4', 'cardLast4')}
              {renderHeader('Reason Code', 'reasonCode')}
              {renderHeader('Trans. Amt', 'transactionAmount', 'right')}
              {renderHeader('Opayo Verification', 'opayoMatch', 'right')}
              {renderHeader('Penair Folder', 'folderNumber')}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-50">
            {sortedData.map((row, idx) => (
              <tr key={`${row.caseReference}-${idx}`} className="hover:bg-slate-50/50 transition-colors group">
                {isHistoryView && (
                  <>
                    <td className="px-6 py-4 whitespace-nowrap text-[10px] font-bold text-slate-400">{row.importDate}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-[10px] font-black text-indigo-600 max-w-[150px] truncate">{row.sourceReport}</td>
                  </>
                )}
                <td className="px-6 py-4 whitespace-nowrap text-[10px] font-black text-slate-500">{row.cycle}</td>
                <td className="px-6 py-4 whitespace-nowrap text-xs font-black text-slate-900">{row.merchant}</td>
                <td className="px-6 py-4 whitespace-nowrap text-xs font-black text-red-500">{row.dueDate}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-black text-indigo-600 font-mono tracking-tight cursor-pointer hover:underline" onClick={() => onCaseRefClick?.(row)}>{row.caseReference}</td>
                
                {/* Ticketing Status Dropdowns */}
                <td className="px-6 py-4 whitespace-nowrap">
                  <TableDropdown 
                    value={row.bookingStatus} 
                    options={['Fully Used', 'Partially Used', 'Open', 'Suspended', 'Refunded', 'Exchanged', 'Ticket Not Issued', 'Voided']} 
                    icon={Ticket} 
                    colorStyles={getStatusStyles(row.bookingStatus)}
                    disabled={!canEditTicketing}
                    onChange={(val: string) => onUpdateField?.(row, 'bookingStatus', val)} 
                  />
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <TableDropdown 
                    value={row.scheduleChange} 
                    options={['Yes', 'No', 'N/A']} 
                    icon={Clock} 
                    colorStyles={getStatusStyles(row.scheduleChange)}
                    disabled={!canEditTicketing}
                    onChange={(val: string) => onUpdateField?.(row, 'scheduleChange', val)} 
                  />
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <TableDropdown 
                    value={row.noShow} 
                    options={['Yes', 'No', 'N/A']} 
                    icon={Ban} 
                    colorStyles={getStatusStyles(row.noShow)}
                    disabled={!canEditTicketing}
                    onChange={(val: string) => onUpdateField?.(row, 'noShow', val)} 
                  />
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <TableDropdown 
                    value={row.cancellationPenalty} 
                    options={['Full Refund', 'Partial Refund', 'Unused Taxes as per Collection', 'N/A']} 
                    icon={Undo2} 
                    colorStyles={getStatusStyles(row.cancellationPenalty)}
                    disabled={!canEditTicketing}
                    onChange={(val: string) => onUpdateField?.(row, 'cancellationPenalty', val)} 
                  />
                </td>

                {/* Refund Intelligence Dropdowns */}
                <td className="px-6 py-4 whitespace-nowrap">
                  <TableDropdown 
                    value={row.refundStatus} 
                    options={refundOptions} 
                    icon={Banknote} 
                    colorStyles={getStatusStyles(row.refundStatus)}
                    disabled={!canEditRefunds}
                    onChange={(val: string) => onUpdateField?.(row, 'refundStatus', val)} 
                  />
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <TableDropdown 
                    value={row.remarks} 
                    options={refundOptions} 
                    icon={MessageSquare} 
                    colorStyles={getStatusStyles(row.remarks)}
                    disabled={!canEditRefunds}
                    onChange={(val: string) => onUpdateField?.(row, 'remarks', val)} 
                  />
                </td>

                <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-400">•••• {row.cardLast4}</td>
                <td className="px-6 py-4 whitespace-nowrap"><span className="px-2 py-0.5 rounded text-[10px] font-black bg-slate-100 text-slate-700 border border-slate-200">{row.reasonCode}</span></td>
                <td className="px-6 py-4 whitespace-nowrap text-xs font-black text-right">{Number(String(row.transactionAmount).replace(/[^0-9.-]+/g,"")).toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right">
                  {row.opayoMatch === 'MATCH' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-700 border border-emerald-100 shadow-sm"><CheckCircle size={10} /> Verified</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-50 text-amber-700 border border-amber-100"><XCircle size={10} /> Missing</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-[10px] font-black text-slate-500 font-mono">{row.folderNumber || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
