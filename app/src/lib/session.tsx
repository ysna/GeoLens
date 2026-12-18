import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Photo } from './images';
import { EMPTY_OBSERVATIONS } from './observations';
import type { Observations } from './types';

export const MAX_PHOTOS = 3;

type Session = {
  photos: Photo[];
  addPhotos: (p: Photo[]) => void;
  removePhoto: (index: number) => void;
  observations: Observations;
  setObservations: (o: Observations) => void;
  reset: () => void;
};

const Ctx = createContext<Session | null>(null);

/** The specimen being identified (up to 3 photos + observations). */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [observations, setObservations] = useState<Observations>(EMPTY_OBSERVATIONS);

  const addPhotos = useCallback((p: Photo[]) => {
    setPhotos((prev) => [...prev, ...p].slice(0, MAX_PHOTOS));
  }, []);
  const removePhoto = useCallback((index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  }, []);
  const reset = useCallback(() => {
    setPhotos([]);
    setObservations(EMPTY_OBSERVATIONS);
  }, []);

  const value = useMemo(
    () => ({ photos, addPhotos, removePhoto, observations, setObservations, reset }),
    [photos, addPhotos, removePhoto, observations, reset]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('SessionProvider is required');
  return s;
}
