import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/AuthContext';

export function DashboardPage() {
  const { user, logout } = useAuth();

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
              Tu sesión está activa. El dashboard con KPIs se implementará en las próximas semanas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Desde acá vas a poder cargar leads, clasificarlos con IA y enviar mensajes personalizados.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
