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
  finalCompositeUrl: string | null;
  galleryToken: string | null;
  errorMessage: string | null;

  // Actions
  setStationAndEvent: (stationId: string, eventId: string) => void;
  startSession: (sessionId: string, sessionCode: string) => void;
  setCountdown: (seconds: number) => void;
  setIsCountingDown: (active: boolean) => void;
  addPhoto: (slotIndex: number, dataUrl: string) => void;
  retakeSlot: (slotIndex: number) => void;
  confirmPhotos: () => void;
  setProcessing: () => void;
  setPrinting: (compositeUrl: string, galleryToken: string) => void;
  completeSession: () => void;
  failSession: (reason: string) => void;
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
  finalCompositeUrl: null,
  galleryToken: null,
  errorMessage: null,

  setStationAndEvent: (stationId, eventId) => set({ stationId, eventId }),

  startSession: (sessionId, sessionCode) => set({
    sessionId,
    sessionCode,
    state: SessionState.READY,
    activeSlotIndex: 0,
    photos: [],
    errorMessage: null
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
    const isDone = nextSlot >= state.totalSlots;
    return {
      photos: updatedPhotos,
      activeSlotIndex: nextSlot,
      state: isDone ? SessionState.PREVIEW : SessionState.SHOOTING
    };
  }),

  retakeSlot: (slotIndex) => set((state) => ({
    activeSlotIndex: slotIndex,
    photos: state.photos.filter((p) => p.slotIndex !== slotIndex),
    state: SessionState.SHOOTING
  })),

  confirmPhotos: () => set({ state: SessionState.CONFIRMED }),

  setProcessing: () => set({ state: SessionState.PROCESSING }),

  setPrinting: (finalCompositeUrl, galleryToken) => set({
    finalCompositeUrl,
    galleryToken,
    state: SessionState.PRINTING
  }),

  completeSession: () => set({ state: SessionState.COMPLETED }),

  failSession: (errorMessage) => set({ state: SessionState.FAILED, errorMessage }),

  resetBooth: () => set({
    sessionId: null,
    sessionCode: null,
    state: SessionState.READY,
    activeSlotIndex: 0,
    photos: [],
    countdown: 3,
    isCountingDown: false,
    finalCompositeUrl: null,
    galleryToken: null,
    errorMessage: null
  })
}));
