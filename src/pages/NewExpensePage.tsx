import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Camera } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAppState } from '@/hooks/useAppState';
import { uid } from '@/lib/store';

export default function NewExpensePage({ header: Header }: any) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [, update] = useAppState();
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const fileRef = useRef<HTMLInputElement>(null);
  const wantsScan = params.get('scan') === '1';

  const save = () => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      alert('Ingresa un monto válido');
      return;
    }
    update((s) => ({
      ...s,
      expenses: [...s.expenses, { id: uid(), vendor, amount: amt, date, notes, photo }],
    }));
    navigate('/expenses');
  };

  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result as string);
    reader.readAsDataURL(f);
  };

  return (
    <div className="pb-10">
      <Header title={wantsScan ? 'Escanear recibo' : 'Registrar recibo'} onBack={() => navigate(-1)} />
      <main className="max-w-lg mx-auto px-3 mt-3 space-y-3">
        <label
          htmlFor="receipt-file"
          className="cursor-pointer w-full bg-card rounded-xl px-4 py-8 flex flex-col items-center gap-2 text-primary active:bg-muted"
        >
          {photo ? (
            <img src={photo} alt="Recibo" className="max-h-48 rounded-lg" />
          ) : (
            <>
              <Camera className="h-10 w-10" />
              <span className="text-[17px] font-medium">Escanear / Adjuntar foto del recibo</span>
              <span className="text-muted-foreground text-sm">Captura la foto y completa los datos</span>
            </>
          )}
        </label>
        <input id="receipt-file" ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={onPhoto} />

        <div className="bg-card rounded-xl divide-y divide-border">
          <div className="px-4 py-3">
            <p className="text-muted-foreground text-sm mb-1">Proveedor</p>
            <Input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Nombre del proveedor" className="border-0 px-0 text-[17px] focus-visible:ring-0" />
          </div>
          <div className="px-4 py-3">
            <p className="text-muted-foreground text-sm mb-1">Monto</p>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="border-0 px-0 text-[17px] focus-visible:ring-0" />
          </div>
          <div className="px-4 py-3">
            <p className="text-muted-foreground text-sm mb-1">Fecha</p>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
          </div>
        </div>

        <div className="bg-card rounded-xl px-4 py-3">
          <p className="text-muted-foreground text-sm mb-1">Notas</p>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notas opcionales" className="border-0 px-0 text-[15px] focus-visible:ring-0" rows={2} />
        </div>

        <button onClick={save} className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium active:opacity-90">
          Guardar egreso
        </button>
      </main>
    </div>
  );
}
