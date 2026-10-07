import { PageHeadingArt } from "@/components/page-heading-art";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canViewAllTasks, canViewTask } from "@/lib/permissions";
import { canViewMeeting } from "@/lib/meeting-perms";
import { Icon } from "@/components/icon";
import { getT } from "@/lib/i18n";
import { calendarSelection } from "@/lib/calendar-selection";

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const WEEKDAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
const EN_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const { y, m, day } = await searchParams;
  const session = await auth();
  if (!session) return null; // proxy already guards this route
  const { t, locale } = await getT();
  const weekdays = locale === "en" ? WEEKDAYS_EN : WEEKDAYS;
  const months = locale === "en" ? EN_MONTHS : THAI_MONTHS;

  const now = new Date();
  const { year, month, selectedDay } = calendarSelection({ y, m, day }, now);

  const firstOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingBlanks = firstOfMonth.getDay(); // 0 = Sunday
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

  const rangeStart = new Date(year, month, 1);
  const rangeEnd = new Date(year, month + 1, 1);

  const user = { orgRole: session.user.orgRole, departmentIds: session.user.departmentIds, projectIds: session.user.projectIds };
  // Org-wide tasks (no project link) appear on everyone's calendar; a
  // member with no project memberships sees everything, same as an admin.
  const viewAllTasks = canViewAllTasks(user) || user.projectIds.length === 0;
  const taskWhere = viewAllTasks
    ? { deadline: { gte: rangeStart, lt: rangeEnd } }
    : {
        deadline: { gte: rangeStart, lt: rangeEnd },
        OR: [{ projectId: null }, { projectId: { in: user.projectIds } }, { isPublic: true }],
      };

  const tasks = await db.task.findMany({
    where: taskWhere,
    include: { project: true },
  });

  const visibleTasks = tasks.filter((task) =>
    canViewTask(user, {
      projectId: task.projectId,
      isPublic: task.isPublic,
    }),
  );

  // Meetings bounce onto the calendar (requested): ALL + HEADS meetings are
  // org-visible; DEPARTMENT meetings only to that department's members.
  const allMeetings = await db.meeting.findMany({
    where: { meetingAt: { gte: rangeStart, lt: rangeEnd } },
    include: { departments: { select: { departmentId: true } } },
  });
  const visibleMeetings = allMeetings.filter((m) =>
    canViewMeeting(user, m.scope, m.departments.map((d) => d.departmentId)),
  );

  const tasksByDay = new Map<string, typeof visibleTasks>();
  for (const task of visibleTasks) {
    if (!task.deadline) continue;
    const key = dayKey(task.deadline);
    const list = tasksByDay.get(key) ?? [];
    list.push(task);
    tasksByDay.set(key, list);
  }
  const meetingsByDay = new Map<string, typeof visibleMeetings>();
  for (const m of visibleMeetings) {
    const key = dayKey(m.meetingAt);
    const list = meetingsByDay.get(key) ?? [];
    list.push(m);
    meetingsByDay.set(key, list);
  }

  const prevMonth = month === 0 ? { y: year - 1, m: 12 } : { y: year, m: month };
  const nextMonth = month === 11 ? { y: year + 1, m: 1 } : { y: year, m: month + 2 };

  const cells: (number | null)[] = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const selectedDayTasks = selectedDay ? (tasksByDay.get(`${year}-${month}-${selectedDay}`) ?? []) : [];
  const selectedDayMeetings = selectedDay ? (meetingsByDay.get(`${year}-${month}-${selectedDay}`) ?? []) : [];

  return (
    <div className="app-page">
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.75fr)]">
        <section className="rounded-3xl border border-app-border bg-app-surface p-4 shadow-sm lg:p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-extrabold text-app-text lg:text-2xl worky-illustrated-title"><PageHeadingArt scene="calendar" />{t("ปฏิทิน", "Calendar")}</h1>
            <p className="text-[13px] font-bold text-app-text-sub">
              {months[month]} {locale === "en" ? year : year + 543}
            </p>
          </div>
          <div className="mt-2 flex justify-between">
            <Link href={`/calendar?y=${prevMonth.y}&m=${prevMonth.m}`} className="text-xs font-bold text-app-text-sub hover:text-app-accent">
              {t("← เดือนก่อน", "← Previous month")}
            </Link>
            <Link href={`/calendar?y=${nextMonth.y}&m=${nextMonth.m}`} className="text-xs font-bold text-app-text-sub hover:text-app-accent">
              {t("เดือนถัดไป →", "Next month →")}
            </Link>
          </div>

          <div className="worky-calendar-grid mt-5 grid grid-cols-7 gap-1 lg:gap-2">
        {weekdays.map((d) => (
          <div key={d} className="pb-1 text-center text-[11px] font-bold text-app-text-sub">
            {d}
          </div>
        ))}
        {cells.map((dayNum, i) => {
          if (dayNum === null) return <div key={`b${i}`} className="aspect-square" />;
          const key = `${year}-${month}-${dayNum}`;
          const dayTasks = tasksByDay.get(key) ?? [];
          const dayMeetings = meetingsByDay.get(key) ?? [];
          const hasContent = dayTasks.length > 0 || dayMeetings.length > 0;
          const isToday = isCurrentMonth && dayNum === now.getDate();
          const cellContent = (
            <div
              className={`flex aspect-square flex-col items-center justify-center rounded-xl transition-colors hover:bg-app-surface-2 ${
                isToday ? "bg-app-accent-soft" : ""
              }`}
            >
              <span className={`text-[13px] font-bold ${isToday ? "text-app-accent" : "text-app-text"}`}>{dayNum}</span>
              <span className="mt-0.5 flex gap-0.5">
                {dayTasks.length > 0 && <span className="h-[5px] w-[5px] rounded-full bg-app-accent" />}
                {dayMeetings.length > 0 && <span className="h-[5px] w-[5px] rounded-full bg-app-success" />}
                {!hasContent && <span className="h-[5px] w-[5px] rounded-full bg-transparent" />}
              </span>
            </div>
          );
          return hasContent ? (
            <Link key={key} href={`/calendar?y=${year}&m=${month + 1}&day=${dayNum}`} aria-current={isToday ? "date" : undefined} aria-label={`${dayNum} ${months[month]} ${year} · ${dayTasks.length} ${t("งาน", "tasks")} · ${dayMeetings.length} ${t("ประชุม", "meetings")}`}>
              {cellContent}
            </Link>
          ) : (
            <div key={key}>{cellContent}</div>
          );
        })}
          </div>
        </section>

      {selectedDay && (selectedDayTasks.length > 0 || selectedDayMeetings.length > 0) && (
        <aside className="rounded-[22px] border border-app-border bg-app-surface p-5 shadow-sm xl:sticky xl:top-24">
          <div className="flex items-center justify-between">
            <p className="text-base font-extrabold text-app-text">{t("วันที่", "Day")} {selectedDay}</p>
            <Link href={`/calendar?y=${year}&m=${month + 1}`} className="text-app-text-sub">
              <Icon name="close" size={22} />
            </Link>
          </div>
          {selectedDayMeetings.map((m) => (
            <div
              key={m.id}
              className="mt-2.5 flex items-center gap-2.5 rounded-2xl bg-app-success-soft px-3.5 py-3"
            >
              <Icon name="groups" size={18} className="text-app-success" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-app-text">{m.title}</p>
                <p className="text-[11px] font-bold text-app-success">
                  {t("ประชุม", "Meeting")} · {m.meetingAt.toLocaleTimeString(locale === "en" ? "en-US" : "th-TH", { timeStyle: "short" })}
                  {m.location ? ` · ${m.location}` : ""}
                </p>
              </div>
            </div>
          ))}
          {selectedDayTasks.map((task) => (
            <Link
              key={task.id}
              href={`/tasks/${task.id}`}
              className="hover-lift mt-2.5 flex items-center gap-2.5 rounded-2xl bg-app-surface-2 px-3.5 py-3"
            >
              <span className="h-[9px] w-[9px] flex-shrink-0 rounded-full bg-app-accent" />
              <span className="text-sm font-bold text-app-text">{task.title}</span>
            </Link>
          ))}
        </aside>
      )}
      </div>
    </div>
  );
}
