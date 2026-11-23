import { useState, useEffect, useCallback, useRef } from 'react';

const useFetch = (fetcher, options = {}) => {
  const { initialData = null, immediate = true } = options;
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState('');

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const execute = useCallback(async (isCancelledRef = { current: false }) => {
    setLoading(true);
    setError('');
    try {
      const result = await fetcherRef.current();
      if (!isCancelledRef.current) {
        setData(result);
      }
      return result;
    } catch (err) {
      if (!isCancelledRef.current) {
        setError(err?.data?.error || err?.message || 'Đã xảy ra lỗi');
      }
      return null;
    } finally {
      if (!isCancelledRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!immediate) return;
    const isCancelledRef = { current: false };
    execute(isCancelledRef);
    return () => {
      isCancelledRef.current = true;
    };
  }, [execute, immediate]);

  return { data, loading, error, refetch: () => execute({ current: false }) };
};

export default useFetch;