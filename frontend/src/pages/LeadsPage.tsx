import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { leadsApi, type Lead, type LeadInput } from '@/lib/api';

const emptyForm: LeadInput = { name: '', email: '', phone: '', company: '', chat_history: [] };

export function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [companyFilter, setCompanyFilter] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [form, setForm] = useState<LeadInput>(emptyForm);
  const [chatHistoryText, setChatHistoryText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [csvPreview, setCsvPreview] = useState<string[][]>([]);
  const [csvText, setCsvText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadLeads = useCallback(async (company?: string) => {
    setIsLoading(true);
    try {
      const { leads: result } = await leadsApi.list(company ? { company } : undefined);
      setLeads(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los leads');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  function resetForm() {
    setForm(emptyForm);
    setChatHistoryText('');
    setEditingId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!form.name.trim() || !form.email.trim() || !form.company.trim()) {
      setError('Nombre, email y empresa son obligatorios');
      return;
    }

    const payload: LeadInput = {
      ...form,
      chat_history: chatHistoryText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    };

    setIsSubmitting(true);
    try {
      if (editingId) {
        await leadsApi.update(editingId, payload);
        setMessage('Lead actualizado correctamente');
      } else {
        await leadsApi.create(payload);
        setMessage('Lead creado correctamente');
      }
      resetForm();
      await loadLeads(companyFilter || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el lead');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleEdit(lead: Lead) {
    setEditingId(lead.id);
    setForm({
      name: lead.name,
      email: lead.email,
      phone: lead.phone ?? '',
      company: lead.company,
    });
    setChatHistoryText(lead.chat_history.join('\n'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(id: string) {
    if (!window.confirm('¿Eliminar este lead?')) return;

    setError('');
    try {
      await leadsApi.remove(id);
      setMessage('Lead eliminado correctamente');
      await loadLeads(companyFilter || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el lead');
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      setCsvText(text);
      const preview = text
        .split(/\r\n|\n/)
        .filter((line) => line.trim().length > 0)
        .slice(0, 6)
        .map((line) => line.split(','));
      setCsvPreview(preview);
    };
    reader.readAsText(file);
  }

  async function handleCsvUpload() {
    if (!csvText.trim()) return;

    setError('');
    setMessage('');
    setIsUploading(true);
    try {
      const result = await leadsApi.bulkUpload(csvText);
      setMessage(result.message);
      setCsvText('');
      setCsvPreview([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadLeads(companyFilter || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar el CSV');
    } finally {
      setIsUploading(false);
    }
  }

  function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadLeads(companyFilter || undefined);
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-xl font-semibold">Leads</h1>
            <p className="text-sm text-muted-foreground">Cargá y gestioná tus leads</p>
          </div>
          <Button variant="outline" asChild>
            <Link to="/dashboard">Volver al dashboard</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">{error}</p>
        )}
        {message && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{editingId ? 'Editar lead' : 'Cargar lead manualmente'}</CardTitle>
            <CardDescription>Completá los datos del lead</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Nombre</Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Teléfono</Label>
                  <Input
                    id="phone"
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company">Empresa</Label>
                  <Input
                    id="company"
                    value={form.company}
                    onChange={(event) => setForm({ ...form, company: event.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="chat_history">Historial de chat (un mensaje por línea)</Label>
                <Textarea
                  id="chat_history"
                  value={chatHistoryText}
                  onChange={(event) => setChatHistoryText(event.target.value)}
                  placeholder={'Hola, quiero más info\nGracias, lo pienso'}
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear lead'}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancelar
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cargar leads por CSV</CardTitle>
            <CardDescription>
              Columnas esperadas: name, email, phone, company, chat_history (mensajes separados por
              &quot;|&quot;)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="text-sm"
            />

            {csvPreview.length > 0 && (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <tbody>
                    {csvPreview.map((row, index) => (
                      <tr key={index} className={index === 0 ? 'bg-muted font-medium' : 'border-t border-border'}>
                        {row.map((value, cellIndex) => (
                          <td key={cellIndex} className="px-3 py-2">
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Button type="button" onClick={() => void handleCsvUpload()} disabled={!csvText || isUploading}>
              {isUploading ? 'Cargando...' : 'Clasificar todos'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Listado de leads</CardTitle>
            <CardDescription>{leads.length} leads encontrados</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form className="flex gap-2" onSubmit={handleFilterSubmit}>
              <Input
                placeholder="Buscar por empresa..."
                value={companyFilter}
                onChange={(event) => setCompanyFilter(event.target.value)}
              />
              <Button type="submit" variant="outline">
                Buscar
              </Button>
            </form>

            {isLoading ? (
              <p className="text-sm text-muted-foreground">Cargando leads...</p>
            ) : leads.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no cargaste ningún lead.</p>
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-3 py-2">Nombre</th>
                      <th className="px-3 py-2">Empresa</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Teléfono</th>
                      <th className="px-3 py-2">Origen</th>
                      <th className="px-3 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((lead) => (
                      <tr key={lead.id} className="border-t border-border">
                        <td className="px-3 py-2">{lead.name}</td>
                        <td className="px-3 py-2">{lead.company}</td>
                        <td className="px-3 py-2">{lead.email}</td>
                        <td className="px-3 py-2">{lead.phone ?? '-'}</td>
                        <td className="px-3 py-2 capitalize">{lead.source}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => handleEdit(lead)}>
                              Editar
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => void handleDelete(lead.id)}>
                              Eliminar
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
