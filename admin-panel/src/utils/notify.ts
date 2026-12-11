import toast from 'react-hot-toast';

/** Extract a user-facing Persian message from an API/unknown error. */
export function getErrorMessage(
  error: unknown,
  fallback = 'خطایی رخ داد. دوباره تلاش کنید.'
): string {
  if (error && typeof error === 'object') {
    const e = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    if (e.response?.data?.message) return e.response.data.message;
    if (typeof error === 'string') return error;
  }
  if (typeof error === 'string' && error) return error;
  return fallback;
}

/** Surface an error to the user via toast (replaces console-only failures). */
export function notifyError(error: unknown, fallback?: string): void {
  toast.error(getErrorMessage(error, fallback));
}

export { toast };
