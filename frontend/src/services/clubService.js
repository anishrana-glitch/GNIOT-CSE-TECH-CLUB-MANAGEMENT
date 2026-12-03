/* ============================================================================
   CLUB SERVICE LAYER (FRONTEND DEMO + BACKEND HANDOFF CONTRACT)
   ----------------------------------------------------------------------------
   Currently backed by localStorage seed data so the entire frontend runs
   standalone. Teammates can swap each method to call apiClient endpoints.
   ============================================================================ */

// eslint-disable-next-line no-unused-vars
import apiClient from './apiClient';

export const STORAGE_KEY = 'gniot_cse_tech_club_v1';

export const clubService = {
  // Example backend signature:
  // async fetchEvents() {
  //   const { data } = await apiClient.get('/events');
  //   return data;
  // }

  loadLocalSnapshot(fallbackData) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallbackData;
      const parsed = JSON.parse(raw);
      return {
        ...fallbackData,
        ...parsed,
      };
    } catch {
      return fallbackData;
    }
  },

  saveLocalSnapshot(snapshot) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota / private browsing storage restrictions
    }
  },

  clearLocalSnapshot() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  },
};
