'use client';
// src/components/layout/SaveLoadModal.tsx
import { useState } from 'react';
import { Save, Upload, Trash2, Download, Cloud } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useGameStore } from '../../store/gameStore';
import { useAuthStore } from '../../store/authStore';
import { useTranslation } from '../../lib/i18n';
import {
  listSaveSlots,
  saveGameToSlot,
  loadGameFromSlot,
  deleteSaveSlot,
  exportSaveJson,
  importSaveJson,
} from '../../lib/saveGame';
import { formatCurrency } from '../../lib/utils';

interface SaveLoadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SaveLoadModal({ isOpen, onClose }: SaveLoadModalProps) {
  const gameState = useGameStore();
  const { user, saveToCloud, loadFromCloud, openAuthModal } = useAuthStore();
  const { t, language } = useTranslation();
  const [refreshTick, setRefreshTick] = useState(0);
  const [importError, setImportError] = useState('');
  const [cloudStatus, setCloudStatus] = useState('');

  const slots = listSaveSlots();
  const slotMap = new Map(slots.map(s => [s.slot, s]));

  const handleSave = (slot: number) => {
    saveGameToSlot(gameState, slot);
    setRefreshTick(t => t + 1);
  };

  const handleLoad = (slot: number) => {
    const loaded = loadGameFromSlot(slot);
    if (loaded) {
      gameState.loadSaveState(loaded);
      onClose();
    }
  };

  const handleDelete = (slot: number) => {
    deleteSaveSlot(slot);
    setRefreshTick(t => t + 1);
  };

  const handleExport = () => {
    const json = exportSaveJson(gameState);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(gameState.airline?.iataCode || 'airline').toLowerCase()}-empire-save.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = importSaveJson(String(reader.result || ''));
      if (parsed) {
        gameState.loadSaveState(parsed);
        setImportError('');
        onClose();
      } else {
        setImportError('Invalid save JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Save & Load Empire" size="md" key={refreshTick}>
      <div className="space-y-4">
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map(slot => {
            const info = slotMap.get(slot);
            return (
              <div key={slot} className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-400">Slot {slot}</p>
                  {info ? (
                    <>
                      <p className="text-sm font-semibold text-slate-100 truncate">{info.airlineName}</p>
                      <p className="text-xs text-slate-500 capitalize">
                        {info.stage} · {info.fleetSize} ac · {info.routeCount} routes · {formatCurrency(info.cash, 'USD', true)}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-600 italic">Empty slot</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button size="xs" variant="primary" onClick={() => handleSave(slot)}>
                    <Save size={12} /> Save
                  </Button>
                  {info && (
                    <>
                      <Button size="xs" variant="outline" onClick={() => handleLoad(slot)}>
                        <Upload size={12} /> Load
                      </Button>
                      <Button size="xs" variant="ghost" onClick={() => handleDelete(slot)}>
                        <Trash2 size={12} className="text-red-400" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-[#1e293b] flex items-center justify-between gap-2 bg-[#0a0f1e] rounded-xl p-3 border">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Cloud size={14} className="text-cyan-400" />
              {user
                ? `${language === 'id' ? 'Cloud Akun' : 'Account Cloud'}: ${user.email}`
                : (language === 'id' ? 'Masuk untuk Save Cloud' : 'Sign in for Cloud Save')}
            </p>
            {cloudStatus && <p className="text-[11px] text-emerald-400 mt-0.5">{cloudStatus}</p>}
          </div>
          {user ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="xs"
                variant="primary"
                onClick={async () => {
                  const ok = await saveToCloud(gameState);
                  setCloudStatus(ok ? (language === 'id' ? 'Tersimpan di cloud!' : 'Saved to cloud!') : 'Failed');
                }}
              >
                <Cloud size={12} /> {t('saveToCloud')}
              </Button>
              <Button
                size="xs"
                variant="outline"
                onClick={async () => {
                  const data = await loadFromCloud();
                  if (data) {
                    gameState.loadSaveState(data);
                    onClose();
                  } else {
                    setCloudStatus(language === 'id' ? 'Belum ada save cloud.' : 'No cloud save yet.');
                  }
                }}
              >
                <Upload size={12} /> {t('loadFromCloud')}
              </Button>
            </div>
          ) : (
            <Button size="xs" variant="primary" onClick={() => { onClose(); openAuthModal('login'); }}>
              {t('signInRegister')}
            </Button>
          )}
        </div>

        <div className="pt-3 border-t border-[#1e293b] flex items-center justify-between gap-3">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download size={14} /> Export JSON Save
          </Button>
          <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700">
            <Upload size={14} /> Import JSON
            <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </label>
        </div>
        {importError && <p className="text-xs text-red-400">{importError}</p>}
      </div>
    </Modal>
  );
}
