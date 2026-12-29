"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

// Discard searches and filters when the authorized shell unmounts.
const Views = createContext<Map<string, unknown> | null>(null);

export function ViewMemory({ children }: { children: ReactNode }) {
  const [values] = useState(() => new Map<string, unknown>());
  return <Views.Provider value={values}>{children}</Views.Provider>;
}

export function useViewState<T>(key: string, initial: T) {
  const values = useContext(Views);
  const [value, set] = useState<T>(() =>
    values?.has(key) ? (values.get(key) as T) : initial,
  );
  useEffect(() => {
    values?.set(key, value);
  }, [values, key, value]);
  return [value, set] as const;
}

export function ViewScroll({ view }: { view: string }) {
  const values = useContext(Views);
  useEffect(() => {
    if (!values) return;
    const key = "scroll:" + view;
    const top = Number(values.get(key)) || 0;
    let restoring = top > 0;
    const observer = new ResizeObserver(() => {
      if (
        !restoring ||
        document.documentElement.scrollHeight < top + innerHeight
      )
        return;
      restoring = false;
      window.scrollTo(0, top);
    });
    if (restoring) observer.observe(document.body);
    function remember() {
      if (!restoring) values?.set(key, window.scrollY);
    }
    function cancel() {
      restoring = false;
    }
    const timer = setTimeout(cancel, 3000);
    window.addEventListener("scroll", remember);
    window.addEventListener("wheel", cancel);
    window.addEventListener("touchstart", cancel);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("scroll", remember);
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchstart", cancel);
    };
  }, [view, values]);
  return null;
}
