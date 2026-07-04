import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { leadsApi } from '@/lib/api';

export function useDashboard() {
  const { user, logout } = useAuth();
  const [leadCount, setLeadCount] = useState<number | null>(null);

  useEffect(() => {
    leadsApi
      .list()
      .then(({ leads }) => setLeadCount(leads.length))
      .catch(() => setLeadCount(null));
  }, []);

  return { user, logout, leadCount };
}
