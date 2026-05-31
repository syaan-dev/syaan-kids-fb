import { useState, useEffect } from "react";

interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  className?: string;
}

interface Holiday {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  type: string;
}

interface AttendanceRecord {
  childId: string;
  date: string;
  status: string;
  firstName?: string;
  lastName?: string;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function CalendarPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);

  useEffect(() => {
    loadData();
  }, [year, month]);

  async function loadData() {
    const [evRes, holRes, attRes] = await Promise.all([
      fetch(`/api/events?year=${year}&month=${month}`),
      fetch(`/api/holidays?year=${year}`),
      fetch(`/api/attendance/monthly?year=${year}&month=${month}`),
    ]);
    const evData = await evRes.json();
    const holData = await holRes.json();
    const attData = await attRes.json();
    setEvents(evData.events || []);
    setHolidays(holData.holidays || []);
    setAttendance(attData.attendance || []);
  }

  function prevMonth() {
    if (month === 1) { setMonth(12); setYear(year - 1); }
    else setMonth(month - 1);
  }

  function nextMonth() {
    if (month === 12) { setMonth(1); setYear(year + 1); }
    else setMonth(month + 1);
  }

  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  function getDateStr(day: number) {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function isHoliday(day: number) {
    const dateStr = getDateStr(day);
    return holidays.some((h) => dateStr >= h.startDate.slice(0, 10) && dateStr <= h.endDate.slice(0, 10));
  }

  function eventsOnDay(day: number) {
    const dateStr = getDateStr(day);
    return events.filter((e) => dateStr >= e.startDate.slice(0, 10) && dateStr <= (e.endDate || e.startDate).slice(0, 10));
  }

  function attendanceSummary(day: number) {
    const dateStr = getDateStr(day);
    const records = attendance.filter((a) => a.date.slice(0, 10) === dateStr);
    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    return { present, absent, total: records.length };
  }

  return (
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">📅 Calendar</h1>
          <div className="flex items-center gap-3">
            <button onClick={prevMonth} className="p-2 hover:bg-gray-100 rounded-lg text-lg">←</button>
            <span className="text-lg font-semibold w-48 text-center">
              {MONTHS[month - 1]} {year}
            </span>
            <button onClick={nextMonth} className="p-2 hover:bg-gray-100 rounded-lg text-lg">→</button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-6">
          <div className="grid grid-cols-7 bg-gray-50 border-b">
            {DAYS.map((d) => (
              <div key={d} className="px-2 py-3 text-center text-xs font-semibold text-gray-500 uppercase">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((day, i) => {
              if (day === null) return <div key={`e-${i}`} className="border-b border-r min-h-[90px] bg-gray-50" />;
              const holiday = isHoliday(day);
              const dayEvents = eventsOnDay(day);
              const att = attendanceSummary(day);
              const isToday = day === new Date().getDate() && month === new Date().getMonth() + 1 && year === new Date().getFullYear();

              return (
                <div key={day} className={`border-b border-r min-h-[90px] p-1 ${holiday ? "bg-red-50" : ""} ${isToday ? "ring-2 ring-inset ring-indigo-400" : ""}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${isToday ? "bg-indigo-600 text-white" : "text-gray-600"}`}>{day}</span>
                    {att.total > 0 && (
                      <span className="text-[10px] text-gray-400">✓{att.present}{att.absent > 0 && ` ✗${att.absent}`}</span>
                    )}
                  </div>
                  {holiday && <div className="mt-0.5 px-1 py-0.5 bg-red-100 text-red-600 text-[10px] rounded truncate">🔴 Holiday</div>}
                  {dayEvents.slice(0, 2).map((ev) => (
                    <div key={ev.id} className="mt-0.5 px-1 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] rounded truncate">{ev.title}</div>
                  ))}
                  {dayEvents.length > 2 && <div className="text-[10px] text-gray-400 ml-1">+{dayEvents.length - 2} more</div>}
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border p-4">
            <h2 className="font-semibold text-gray-700 mb-3">Upcoming Events</h2>
            {events.length === 0 ? (
              <p className="text-gray-400 text-sm">No events this month.</p>
            ) : (
              <ul className="space-y-2">
                {events.slice(0, 8).map((ev) => (
                  <li key={ev.id} className="flex items-start gap-2 text-sm">
                    <span className="text-indigo-500 mt-0.5">●</span>
                    <div>
                      <span className="font-medium">{ev.title}</span>
                      <span className="text-gray-400 ml-2">{ev.startDate.slice(0, 10)}</span>
                      {ev.className && <span className="ml-2 text-xs bg-gray-100 px-2 rounded-full">{ev.className}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white rounded-xl border p-4">
            <h2 className="font-semibold text-gray-700 mb-3">Holidays & Closures</h2>
            {holidays.length === 0 ? (
              <p className="text-gray-400 text-sm">No holidays this year.</p>
            ) : (
              <ul className="space-y-2">
                {holidays.slice(0, 8).map((h) => (
                  <li key={h.id} className="flex items-start gap-2 text-sm">
                    <span className="text-red-400 mt-0.5">●</span>
                    <div>
                      <span className="font-medium">{h.title}</span>
                      <span className="text-gray-400 ml-2">{h.startDate.slice(0, 10)} → {h.endDate.slice(0, 10)}</span>
                      <span className="ml-2 text-xs bg-red-50 text-red-600 px-2 rounded-full">{h.type}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
  );
}
