import { useEffect, useMemo, useState } from 'react';
import { apiJson, authHeaders, getStoredSession } from '@lib/api';
import { withToast } from '@lib/withToast';
import { getTodayStr, getCalendarMonthGrid } from '@lib/date';
import { surfaces } from '@lib/styles';
import { EventCalendarPanel } from './events/EventCalendarPanel';
import { SelectedDateAgenda } from './events/SelectedDateAgenda';
import { EventFormPanel } from './events/EventFormPanel';
import { AllAgendaPanel } from './events/AllAgendaPanel';
import type { Dispatch, SetStateAction } from 'react';
import type { AdminEvent } from '@lib/adminTypes';

type EventForm = {
  title: string;
  event_date: string;
  time_start: string;
  time_end: string;
  location: string;
  location_name: string;
  maps_url: string;
  category: string;
  description: string;
  organizer: string;
  broadcast_notification: boolean;
};
type Props = {
  events: AdminEvent[];
  eventForm: EventForm;
  setEventForm: Dispatch<SetStateAction<EventForm>>;
  isSavingEvent: boolean;
  submitEvent: (event: React.FormEvent<HTMLFormElement>) => void;
  deleteEvent: (event: AdminEvent) => void;
  currentCalDate: Date;
  setCurrentCalDate: Dispatch<SetStateAction<Date>>;
  selectedCalDate: string;
  setSelectedCalDate: Dispatch<SetStateAction<string>>;
  agendaFilter: string;
  setAgendaFilter: Dispatch<SetStateAction<string>>;
  editingEventId: string | null;
  editEvent: (event: AdminEvent) => void;
  cancelEditEvent: () => void;
};

export const EventsTab = ({
  events,
  eventForm,
  setEventForm,
  isSavingEvent,
  submitEvent,
  deleteEvent,
  currentCalDate,
  setCurrentCalDate,
  selectedCalDate,
  setSelectedCalDate,
  agendaFilter,
  setAgendaFilter,
  editingEventId,
  editEvent,
  cancelEditEvent,
}: Props) => {
  const [pushStatus, setPushStatus] = useState({ enabled: false, subscribers: 0 });
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (apiJson('/api/notifications/status') as Promise<{ enabled?: unknown; subscribers?: unknown }>)
      .then((data) => {
        if (!cancelled) {
          setPushStatus({
            enabled: data.enabled === true,
            subscribers: typeof data.subscribers === 'number' ? data.subscribers : 0,
          });
        }
      })
      .catch(() => {
        /* status opsional — jangan ganggu tampilan agenda */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sendReminder = (eventId: string) => {
    setSendingId(eventId);
    return withToast(
      () =>
        apiJson(`/api/events/${eventId}/send-reminder`, {
          method: 'POST',
          headers: authHeaders(getStoredSession()?.token),
        }) as Promise<{ message?: string; sent?: number }>,
      'Pengumuman gagal disiarkan.',
      (result) => result.message || `Pengumuman terkirim ke ${result.sent} perangkat.`,
    ).finally(() => setSendingId(null));
  };

  const calYear = currentCalDate.getFullYear();
  const calMonth = currentCalDate.getMonth();

  const prevCalMonth = () => {
    setCurrentCalDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const nextCalMonth = () => {
    setCurrentCalDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const goToTodayCal = () => {
    const now = new Date();
    setCurrentCalDate(now);
    const today = getTodayStr();
    setSelectedCalDate(today);
    setEventForm((prev) => ({ ...prev, event_date: today }));
  };

  const onSelectDate = (ymd: string) => {
    if (!ymd) return;
    setSelectedCalDate(ymd);
    setEventForm((prev) => ({ ...prev, event_date: ymd }));
  };

  const handleEventDateChange = (val: string) => {
    setEventForm((prev) => ({ ...prev, event_date: val }));
    if (val && !Number.isNaN(new Date(val).getTime())) {
      setSelectedCalDate(val);
      const d = new Date(val);
      setCurrentCalDate(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  };

  const calendarGrid = useMemo(() => {
    return getCalendarMonthGrid(calYear, calMonth);
  }, [calYear, calMonth]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, AdminEvent[]>();
    events.forEach((evt) => {
      const d = String(evt.date || '').slice(0, 10);
      if (!d) return;
      map.set(d, [...(map.get(d) ?? []), evt]);
    });
    return map;
  }, [events]);

  const selectedDateEvents = useMemo(() => {
    return eventsByDate.get(selectedCalDate) || [];
  }, [eventsByDate, selectedCalDate]);

  const filteredAllEvents = useMemo(() => {
    return events.filter((e) => {
      if (agendaFilter === 'Semua') return true;
      return e.category === agendaFilter;
    });
  }, [events, agendaFilter]);

  const jumpToEventDate = (evt: AdminEvent) => {
    const dStr = String(evt.date || '').slice(0, 10);
    if (!dStr) return;
    const d = new Date(dStr);
    if (!Number.isNaN(d.getTime())) {
      setCurrentCalDate(new Date(d.getFullYear(), d.getMonth(), 1));
      setSelectedCalDate(dStr);
      setEventForm((prev) => ({ ...prev, event_date: dStr }));
    }
  };

  const addForSelectedDate = () => {
    setEventForm((prev) => ({ ...prev, event_date: selectedCalDate }));
  };

  return (
    <section className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)] items-start">
        <div className="space-y-5">
          <div className={surfaces.panel}>
            <EventCalendarPanel
              calMonth={calMonth}
              calYear={calYear}
              calendarGrid={calendarGrid}
              eventsByDate={eventsByDate}
              selectedCalDate={selectedCalDate}
              onSelectDate={onSelectDate}
              onPrevMonth={prevCalMonth}
              onNextMonth={nextCalMonth}
              onGoToday={goToTodayCal}
            />
          </div>

          <SelectedDateAgenda
            selectedCalDate={selectedCalDate}
            events={selectedDateEvents}
            pushEnabled={pushStatus.enabled}
            subscribers={pushStatus.subscribers}
            sendingId={sendingId}
            onSendReminder={sendReminder}
            onEdit={editEvent}
            onDelete={deleteEvent}
            onAddForDate={addForSelectedDate}
          />
        </div>

        <div className="space-y-5">
          <EventFormPanel
            eventForm={eventForm}
            setEventForm={setEventForm}
            editingEventId={editingEventId}
            isSavingEvent={isSavingEvent}
            submitEvent={submitEvent}
            cancelEditEvent={cancelEditEvent}
            handleEventDateChange={handleEventDateChange}
          />

          <AllAgendaPanel
            events={filteredAllEvents}
            filter={agendaFilter}
            setFilter={setAgendaFilter}
            onJumpToDate={jumpToEventDate}
            onDelete={deleteEvent}
          />
        </div>
      </div>
    </section>
  );
};
