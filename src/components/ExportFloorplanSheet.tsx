import React from 'react';
import { MapPin } from 'lucide-react';
import { makeSeatKey } from '../engine/seatingSolver';
import { ClassItem, StudentItem } from '../types';
import { getClusterBadgeStyle } from '../utils/clusterColors';

interface ExportFloorplanSheetProps {
  classItem: ClassItem;
  students: StudentItem[];
  assignments: Record<string, string>;
  clusterMap: Record<string, number>;
  planLabel: string;
  printMode?: boolean;
}

export const ExportFloorplanSheet = React.forwardRef<HTMLDivElement, ExportFloorplanSheetProps>(
  ({ classItem, students, assignments, clusterMap, planLabel, printMode = false }, ref) => {
    const studentById = new Map(students.map((s) => [s.student_id, s]));
    const dateText = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    return (
      <div
        ref={ref}
        style={{
          width: printMode ? '100%' : '1600px',
          backgroundColor: '#FFFFFF',
          color: '#0F172A',
          fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
        }}
        className={`${printMode ? 'p-4' : 'p-10'} text-[#0F172A] bg-white`}
      >
        {/* Export Sheet Header */}
        <div className="flex items-end justify-between pb-6 mb-7 border-b-2 border-[#E2E8F0]">
          <div>
            <div className="text-xs font-semibold tracking-wider uppercase text-[#2563EB] mb-1">
              BenchCraft Classroom Seating Chart
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
              {classItem.class_name}
            </h1>
          </div>
          <div className="text-right text-sm text-[#64748B]">
            <div className="font-semibold text-[#0F172A]">{planLabel}</div>
            <div className="font-mono text-xs mt-0.5">
              {students.length} students · Generated {dateText}
            </div>
          </div>
        </div>

        {/* Whiteboard / Teacher Desk Banner */}
        <div className="w-full max-w-3xl mx-auto mb-8 py-3 px-6 rounded-xl bg-[#F8FAFC] border-2 border-[#CBD5E1] text-center text-sm font-bold tracking-widest text-[#334155]">
          WHITEBOARD / TEACHER DESK
        </div>

        {/* Classroom Grid */}
        <div className="space-y-4">
          {Array.from({ length: classItem.rows }).map((_, rIdx) => (
            <div key={rIdx} className="flex items-center justify-center gap-4">
              <div className="w-10 text-right font-mono text-xs font-semibold text-[#64748B] shrink-0">
                Row {rIdx + 1}
              </div>

              <div className="flex items-stretch gap-5">
                {classItem.bench_blocks.map((seatCount, bIdx) => (
                  <React.Fragment key={bIdx}>
                    <div className="flex items-stretch gap-2 p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      {Array.from({ length: seatCount }).map((__, sIdx) => {
                        const key = makeSeatKey(rIdx, bIdx, sIdx);
                        const isDisabled = classItem.disabled_seats.includes(key);
                        const studentId = assignments[key];
                        const student = studentId ? studentById.get(studentId) : undefined;
                        const groupNum = student ? clusterMap[student.student_id] : undefined;
                        const groupStyle = groupNum ? getClusterBadgeStyle(groupNum) : null;

                        if (isDisabled) {
                          return (
                            <div
                              key={key}
                              className="w-[126px] h-[74px] rounded-lg border border-dashed border-[#CBD5E1] bg-[#F1F5F9]/70 flex items-center justify-center text-[11px] font-mono text-[#94A3B8]"
                            >
                              Empty Slot
                            </div>
                          );
                        }

                        if (!student) {
                          return (
                            <div
                              key={key}
                              className="w-[126px] h-[74px] rounded-lg border border-[#E2E8F0] bg-white flex flex-col items-center justify-center text-[11px] font-mono text-[#94A3B8]"
                            >
                              <span>Open</span>
                              <span className="text-[10px]">
                                B{bIdx + 1}·S{sIdx + 1}
                              </span>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={key}
                            className="w-[126px] h-[74px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 flex flex-col justify-between shadow-2xs"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-mono text-[#64748B]">
                                B{bIdx + 1}·S{sIdx + 1}
                              </span>
                              <div className="flex items-center gap-1">
                                {student.pinned_seat === key && (
                                  <span
                                    style={{ color: '#D97706' }}
                                    className="inline-flex items-center"
                                  >
                                    <MapPin className="w-3 h-3" />
                                  </span>
                                )}
                                {groupStyle && (
                                  <span
                                    style={{
                                      backgroundColor: groupStyle.exportBg,
                                      color: groupStyle.exportText,
                                      borderColor: groupStyle.exportBorder,
                                    }}
                                    className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border"
                                  >
                                    {groupStyle.label}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-xs font-bold text-[#0F172A] leading-tight line-clamp-2">
                              {student.student_name}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {bIdx < classItem.bench_blocks.length - 1 && (
                      <div
                        aria-hidden="true"
                        className="w-5 border-x border-dashed border-[#CBD5E1] flex items-center justify-center"
                      >
                        <span className="text-[9px] font-mono uppercase tracking-widest text-[#94A3B8] -rotate-90 whitespace-nowrap">
                          Aisle
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
);

ExportFloorplanSheet.displayName = 'ExportFloorplanSheet';
