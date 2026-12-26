import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

type PlayZoneMuteValue = {
  muted: boolean;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
};

const defaultValue: PlayZoneMuteValue = {
  muted: false,
  setMuted: () => undefined,
  toggleMute: () => undefined,
};

const PlayZoneMuteContext = createContext<PlayZoneMuteValue>(defaultValue);

export function PlayZoneMuteProvider({ children }: { children: ReactNode }) {
  const [muted, setMuted] = useState(false);

  const value = useMemo<PlayZoneMuteValue>(
    () => ({
      muted,
      setMuted,
      toggleMute: () => setMuted((current) => !current),
    }),
    [muted],
  );

  return <PlayZoneMuteContext.Provider value={value}>{children}</PlayZoneMuteContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayZoneMute() {
  return useContext(PlayZoneMuteContext);
}
