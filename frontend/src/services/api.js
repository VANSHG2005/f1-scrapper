/**
 * F1 API Service
 * Connects frontend to Node.js backend
 */

import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const api = axios.create({ baseURL: `${API_BASE}/api` });

// ─── Championship Data ────────────────────────────────────────────────────────
export const fetchChampionship = async (year) => {
  const { data } = await api.get(`/championship/${year}`);
  return data;
};

export const fetchRaceResult = async (year, raceId) => {
  const { data } = await api.get(`/championship/${year}/race/${raceId}`);
  return data;
};

export const fetchDriverStats = async (year, driverId) => {
  const { data } = await api.get(`/championship/${year}/driver/${driverId}/stats`);
  return data;
};

// ─── Scraper Control ──────────────────────────────────────────────────────────
export const triggerScrape = async (year) => {
  const { data } = await api.post(`/scraper/run/${year}`);
  return data;
};

export const getScrapeStatus = async () => {
  const { data } = await api.get('/scraper/status');
  return data;
};

export const recalculateStandings = async (year) => {
  const { data } = await api.post(`/scraper/recalculate/${year}`);
  return data;
};

// ─── Polling Hook ─────────────────────────────────────────────────────────────
export const pollScrapeStatus = (callback, interval = 3000) => {
  const id = setInterval(async () => {
    try {
      const status = await getScrapeStatus();
      callback(status);
      if (!status.running) clearInterval(id);
    } catch (err) {
      clearInterval(id);
    }
  }, interval);
  return () => clearInterval(id);
};

export default api;
