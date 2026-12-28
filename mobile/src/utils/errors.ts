import axios from 'axios';

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (error.code === 'ECONNABORTED') {
      return 'The server took too long to respond. Please try again.';
    }
    if (error.message === 'Network Error') {
      return 'Unable to reach AttendTrack. Check your connection and server address.';
    }
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}
