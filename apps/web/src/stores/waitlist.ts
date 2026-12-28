import { useState } from 'react';
import type { FormEvent } from 'react';

const WAITLIST_URL = import.meta.env['VITE_WAITLIST_URL'];
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] ||
  'sb_publishable_f29w821nYY1Ziv6UdRzYZA_PvhHlNj5';

/**
 * Tracks waitlist form state and submits signups to the Supabase edge function.
 *
 * @returns Email field, status flags, setter, and submit handler.
 */
export const useWaitlistStore = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  /**
   * Validates the email and posts it to the waitlist endpoint.
   *
   * @param event - Native submit event from the waitlist form.
   */
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email');
      return;
    }
    if (!WAITLIST_URL) {
      setError('Waitlist not configured');
      return;
    }
    setError('');
    setLoading(true);
    try {
      // POST the email to the Supabase waitlist edge function
      const res = await fetch(WAITLIST_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
          apikey: SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ email, action: 'subscribe' }),
      });
      if (!res.ok) {
        // Read the error payload returned by the edge function
        const errorBody = await res.json().catch(() => ({}));
        throw new Error(errorBody.error || 'Submission failed');
      }
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return { email, setEmail, submitted, error, submit, loading };
};
