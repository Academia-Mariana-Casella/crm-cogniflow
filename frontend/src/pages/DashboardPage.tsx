import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/AuthContext';
import { leadsApi } from '@/lib/api';

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [leadCount, setLeadCount] = useState<number | null>(null);

  useEffect(() => {
    leadsApi
      .list()
      .then(({ leads }) => setLeadCount(leads.length))
      .catch(() => setLeadCount(null));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-xl font-semibold">CogniFlow Enterprise</h1>
            <p className="text-sm text-muted-foreground">
              {user?.company_name} · {user?.email}
            </p>
          </div>
          <Button variant="outline" onClick={() => void logout()}>
            Cerrar sesión
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Bienvenido, {user?.name}</CardTitle>
            <CardDescription>
              Tenés {leadCount ?? '...'} leads cargados. La clasificación con IA y el dashboard con
              KPIs se implementarán en las próximas semanas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link to="/leads">Ver todos los leads</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
