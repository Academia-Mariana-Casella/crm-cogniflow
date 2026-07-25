import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { leadsApi, type Lead, type LeadInput } from '@/lib/api';

const emptyForm: LeadInput = { name: '', email: '', phone: '', company: '', chat_history: [] };

export function useLeadsPage() {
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

  const [classifyingId, setClassifyingId] = useState<string | null>(null);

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

  async function handleClassify(id: string) {
    setError('');
    setMessage('');
    setClassifyingId(id);
    try {
      await leadsApi.classify(id);
      await loadLeads(companyFilter || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo clasificar el lead');
    } finally {
      setClassifyingId(null);
    }
  }

  return {
    leads,
    isLoading,
    companyFilter,
    setCompanyFilter,
    error,
    message,
    form,
    setForm,
    chatHistoryText,
    setChatHistoryText,
    editingId,
    isSubmitting,
    csvPreview,
    csvText,
    isUploading,
    fileInputRef,
    classifyingId,
    resetForm,
    handleSubmit,
    handleEdit,
    handleDelete,
    handleFileChange,
    handleCsvUpload,
    handleFilterSubmit,
    handleClassify,
  };
}
