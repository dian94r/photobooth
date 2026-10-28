import { create } from 'zustand';
import { SessionState } from '@photobooth/shared';

export interface PhotoCapture {
  slotIndex: number;
  dataUrl: string;
  confirmed: boolean;
}

export interface BoothStoreState {
  stationId: string | null;
  eventId: string | null;
  sessionId: string | null;
  sessionCode: string | null;
  state: SessionState;
  activeSlotIndex: number;
  totalSlots: number;
  photos: PhotoCapture[];
  countdown: number;
  isCountingDown: boolean;
  galleryToken: string | null;

  // Actions
  setStationAndEvent: (stationId: string, eventId: string) => void;
  startSession: (sessionId: string, sessionCode: string) => void;
  setCountdown: (seconds: number) => void;
  setIsCountingDown: (active: boolean) => void;
  addPhoto: (slotIndex: number, dataUrl: string) => void;
  resetBooth: () => void;
}

export const useBoothStore = create<BoothStoreState>((set) => ({
  stationId: null,
  eventId: null,
  sessionId: null,
  sessionCode: null,
  state: SessionState.CREATED,
  activeSlotIndex: 0,
  totalSlots: 3,
  photos: [],
  countdown: 3,
  isCountingDown: false,
  galleryToken: null,

  setStationAndEvent: (stationId, eventId) => set({ stationId, eventId }),

  startSession: (sessionId, sessionCode) => set({
    sessionId,
    sessionCode,
    state: SessionState.CREATED,
    activeSlotIndex: 0,
    photos: [],
    galleryToken: null
  }),

  setCountdown: (countdown) => set({ countdown }),
  setIsCountingDown: (isCountingDown) => set({ isCountingDown }),

  addPhoto: (slotIndex, dataUrl) => set((state) => {
    const updatedPhotos = [...state.photos.filter((p) => p.slotIndex !== slotIndex), {
      slotIndex,
      dataUrl,
      confirmed: true
    }];
    const nextSlot = slotIndex + 1;
    return {
      photos: updatedPhotos,
      activeSlotIndex: nextSlot
    };
  }),

  resetBooth: () => set({
    sessionId: null,
    sessionCode: null,
    state: SessionState.CREATED,
    totalSlots: 3,
    activeSlotIndex: 0,
    photos: [],
    countdown: 3,
    isCountingDown: false,
    galleryToken: null
  })
}));
