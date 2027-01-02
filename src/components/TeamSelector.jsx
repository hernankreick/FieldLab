import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Users, Check, Pencil } from 'lucide-react';
import { useTeam } from '../context/TeamContext';
import { countPlayers } from '../lib/db';

const PRESET_COLORS = ['#3b82f6', '#8b5cf6', '#22c55e', '#f59e0b', '#ef4444', '#ec4899'];
const SPORTS       = ['football', 'rugby', 'hockey'];
const CATEGORIES   = ['senior', 'sub20', 'sub18', 'sub16'];
const SPORT_LABEL  = { football: 'Fútbol', rugby: 'Rugby', hockey: 'Hockey' };
const CAT_LABEL    = { senior: 'Senior', sub20: 'Sub 20', sub18: 'Sub 18', sub16: 'Sub 16' };

function Dot({ color, size = 10 }) {
  return (
    <span
      className="rounded-full flex-shrink-0 inline-block"
      style={{ width: size, height: size, background: color }}
    />
  );
}

// onDeleted: avisa cuando se borró un equipo, por si se estaba viendo a un jugador suyo.
export default function TeamSelector({ onDeleted }) {
  const { teams, activeTeam, switchTeam, addTeam, editTeam, removeTeam } = useTeam();
  const [open,      setOpen]      = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [newName,   setNewName]   = useState('');
  const [newSport,  setNewSport]  = useState('football');
  const [newCat,    setNewCat]    = useState('senior');
  const [newColor,  setNewColor]  = useState(PRESET_COLORS[2]);
  const [saving,    setSaving]    = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [editing,   setEditing]   = useState(null);  // equipo en edición; null = alta
  const [confirmDel, setConfirmDel] = useState(null); // { count } | null
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  function openModal(team) {
    setEditing(team);
    setNewName(team?.name ?? '');
    setNewSport(team?.sport ?? 'football');
    setNewCat(team?.category ?? 'senior');
    setNewColor(team?.color ?? PRESET_COLORS[2]);
    setConfirmDel(null);
    setSaveError(null);
    setShowModal(true);
    setOpen(false);
  }

  async function handleSave() {
    if (!newName.trim() || saving) return;
    setSaving(true);
    setSaveError(null);
    const values = { name: newName.trim(), sport: newSport, category: newCat, color: newColor };
    try {
      // Sin id en el alta: lo genera la base (uuid).
      if (editing) await editTeam(editing.id, values);
      else         await addTeam({ ...values, sex: 'male' });
      setShowModal(false);
    } catch (err) {
      console.error('saveTeam error:', err);
      setSaveError(`No se pudo ${editing ? 'guardar' : 'crear'} el equipo. Intentá de nuevo.`);
    } finally {
      setSaving(false);
    }
  }

  // Se cuentan los jugadores antes de confirmar, para mostrar qué se pierde.
  async function askDelete() {
    setSaving(true);
    setSaveError(null);
    try {
      setConfirmDel({ count: await countPlayers(editing.id) });
    } catch (err) {
      console.error('countPlayers error:', err);
      setSaveError('No se pudo consultar el equipo. Revisá la conexión.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await removeTeam(editing.id);
      setShowModal(false);
      onDeleted?.();
    } catch (err) {
      console.error('deleteTeam error:', err);
      setSaveError('No se pudo borrar el equipo. Intentá de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative" ref={ref}>
      {/* Trigger */}
      <button
        data-testid="team-selector"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface border border-white/10
          hover:border-white/20 transition-colors text-sm"
      >
        <Dot color={activeTeam?.color ?? '#475569'} />
        <span className="font-semibold text-slate-200 max-w-[140px] truncate">{activeTeam?.name ?? 'Crear equipo'}</span>
        <ChevronDown size={13} className="text-slate-500" />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-64 rounded-xl bg-slate-800 border border-white/10
          shadow-2xl z-50 overflow-hidden">
          <div className="p-1">
            {teams.map(t => (
              <div key={t.id} className="flex items-center">
              <button
                onClick={() => { switchTeam(t.id); setOpen(false); }}
                className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-slate-700 transition-colors text-left"
              >
                <Dot color={t.color} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-200 truncate">{t.name}</p>
                  <p className="text-[10px] text-slate-500">{SPORT_LABEL[t.sport] ?? t.sport} · {CAT_LABEL[t.category] ?? t.category}</p>
                </div>
                {t.id === activeTeam?.id && <Check size={14} className="text-accent flex-shrink-0" />}
              </button>
              <button
                onClick={() => openModal(t)}
                aria-label={`Editar ${t.name}`}
                className="w-11 h-11 flex items-center justify-center flex-shrink-0 rounded-lg text-slate-500
                  hover:text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <Pencil size={14} />
              </button>
              </div>
            ))}
          </div>

          <div className="border-t border-white/5 p-1">
            <button
              onClick={() => openModal(null)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-700
                transition-colors text-sm text-slate-400 hover:text-slate-200"
            >
              <Users size={14} />
              Nuevo equipo
            </button>
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)' }}
          onClick={e => { if (e.target === e.currentTarget && !saving) setShowModal(false); }}
        >
          <div className="bg-slate-800 rounded-2xl p-5 w-full max-w-sm border border-white/10 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-100">{editing ? 'Editar equipo' : 'Nuevo equipo'}</h3>

            <div>
              <label className="text-xs text-slate-400 mb-1 block">Nombre</label>
              <input
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="Ej: Reserva"
                className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm
                  text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Deporte</label>
                <select
                  value={newSport}
                  onChange={e => setNewSport(e.target.value)}
                  className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm
                    text-slate-100 focus:outline-none focus:border-accent"
                >
                  {SPORTS.map(s => <option key={s} value={s}>{SPORT_LABEL[s]}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Categoría</label>
                <select
                  value={newCat}
                  onChange={e => setNewCat(e.target.value)}
                  className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm
                    text-slate-100 focus:outline-none focus:border-accent"
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-2 block">Color</label>
              <div className="flex gap-2">
                {PRESET_COLORS.map(c => (
                  <button
                    key={c}
                    onClick={() => setNewColor(c)}
                    className="w-7 h-7 rounded-full transition-transform hover:scale-110 flex-shrink-0"
                    style={{
                      background: c,
                      outline: newColor === c ? `2px solid ${c}` : 'none',
                      outlineOffset: 2,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowModal(false)}
                disabled={saving}
                className="flex-1 py-2 rounded-xl text-sm font-semibold text-slate-400
                  bg-slate-700 hover:bg-slate-600 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !newName.trim()}
                className="flex-1 py-2 rounded-xl text-sm font-bold text-white transition-colors"
                style={{ background: newColor }}
              >
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
            {editing && !confirmDel && (
              <button
                onClick={askDelete}
                disabled={saving}
                className="w-full py-2 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
              >
                Borrar equipo
              </button>
            )}
            {editing && confirmDel && (
              <div className="p-3 rounded-xl border border-red-500/30 bg-slate-900 space-y-2">
                <p className="text-sm text-slate-200">
                  ¿Borrar <b>{editing.name}</b>?{' '}
                  {confirmDel.count > 0
                    ? <>Se {confirmDel.count === 1 ? 'borra también su jugador' : `borran también sus ${confirmDel.count} jugadores`}, con todas las cargas, reportes de wellness y evaluaciones.</>
                    : 'No tiene jugadores.'}{' '}
                  No se puede deshacer.
                </p>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmDel(null)} disabled={saving}
                    className="flex-1 py-2 rounded-lg text-sm font-semibold text-slate-300 bg-slate-700">
                    No borrar
                  </button>
                  <button onClick={handleDelete} disabled={saving}
                    className="flex-1 py-2 rounded-lg text-sm font-bold text-white bg-red-600 disabled:opacity-60">
                    {saving ? 'Borrando…' : 'Borrar definitivamente'}
                  </button>
                </div>
              </div>
            )}
            {saveError && <p role="alert" className="text-xs text-red-400 text-center">{saveError}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
