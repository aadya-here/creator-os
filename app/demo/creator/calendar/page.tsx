import { CalendarView } from "@/components/app/calendar";
import { todayIST } from "@/lib/app/dates";
import { blocks, calendarItems } from "@/lib/demo/creator";

export default function DemoCalendar() {
  return <CalendarView items={calendarItems()} today={todayIST()} blocks={blocks()} />;
}
