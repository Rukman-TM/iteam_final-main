import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type EventsTable = Tables<"events"> & {
  event_time?: string | null;
  location_type?: string | null;
  requirements?: string | null;
  contact_info?: string | null;
};

export interface PublicEvent extends EventsTable {
  eventDate: Date;
  isPast: boolean;
  displayDate: string;
  displayTime: string;
  displayMonth: string;
  displayDay: string;
}

interface UsePublicEventsOptions {
  limit?: number;
  includePast?: boolean;
}

interface UsePublicEventsResult {
  events: PublicEvent[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const formatDateParts = (date: Date) => {
  const month = date.toLocaleString(undefined, { month: "short" });
  const day = date.toLocaleString(undefined, { day: "2-digit" });
  const fullDate = date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const time = date.toLocaleString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });

  return {
    displayMonth: month,
    displayDay: day,
    displayDate: fullDate,
    displayTime: time,
  };
};

export const usePublicEvents = (
  options: UsePublicEventsOptions = {}
): UsePublicEventsResult => {
  const { limit = 3, includePast = false } = options;
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(
    async (showLoading = true) => {
      if (showLoading) {
        setLoading(true);
      }

      try {
        setError(null);

        let query = supabase
          .from("events")
          .select("*")
          .order("event_date", { ascending: true });

        if (!includePast) {
          const nowIso = new Date().toISOString();
          query = query.gte("event_date", nowIso);
        }

        if (limit) {
          query = query.limit(limit);
        }

        const { data, error } = await query;

        if (error) {
          throw error;
        }

        const normalized = (data as EventsTable[] | null)?.map((event) => {
          const eventDate = new Date(event.event_date);
          const hasValidDate = !Number.isNaN(eventDate.getTime());
          const fallbackDate = new Date();
          const derived = hasValidDate
            ? formatDateParts(eventDate)
            : {
                displayDate: "Date to be announced",
                displayDay: "--",
                displayMonth: "",
                displayTime: "Time to be announced",
              };

          return {
            ...event,
            eventDate: hasValidDate ? eventDate : fallbackDate,
            isPast:
              hasValidDate && eventDate.getTime() < Date.now()
                ? true
                : false,
            displayDate: derived.displayDate,
            displayTime: derived.displayTime,
            displayDay: derived.displayDay,
            displayMonth: derived.displayMonth,
          };
        });

        setEvents(normalized ?? []);
      } catch (err: any) {
        console.error("usePublicEvents: Failed to load events", err);
        setError(err.message ?? "Failed to load events");
      } finally {
        setLoading(false);
      }
    },
    [includePast, limit]
  );

  useEffect(() => {
    fetchEvents();

    const channel = supabase
      .channel("public-events-feed")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        () => {
          fetchEvents(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchEvents]);

  return {
    events,
    loading,
    error,
    refresh: () => fetchEvents(),
  };
};

