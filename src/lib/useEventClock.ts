import {useEffect, useState} from "react";

/** Expire RSVP controls in an already-open tab; the server also checks the deadline. */
export function useEventClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => {window.clearInterval(timer); window.removeEventListener("focus", tick);};
  }, []);
  return now;
}
