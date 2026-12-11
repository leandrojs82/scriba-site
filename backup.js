/* O backup permanece no aparelho; nenhum dado é enviado a um servidor. */
const BACKUP_MAX_BYTES = 10 * 1024 * 1024;
function backupData(data) {
  const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const validDay = k => /^(?:[1-9]|[1-9]\d|[12]\d\d|3[0-5]\d|36[0-5])$/.test(k);
  if (!record(data) || data.format !== 'scriba-backup' || data.version !== 1 || !record(data.data)) throw new Error('Este arquivo não é um backup compatível do Scriba.');
  const d = data.data;
  if (!record(d.done) || !record(d.notes) || !Number.isInteger(d.last) || d.last < 1 || d.last > 365 ||
      !Object.entries(d.done).every(([k,v]) => validDay(k) && typeof v === 'boolean') ||
      !Object.entries(d.notes).every(([k,v]) => validDay(k) && typeof v === 'string')) throw new Error('Os dados do backup são inválidos. Nenhuma alteração foi feita.');
  return {done: {...d.done}, notes: {...d.notes}, last: d.last};
}
function backupStatus(message) { const el = document.querySelector('#backup-status'); if (el) el.textContent = message; }
function exportBackup() {
  try {
    const data = {format:'scriba-backup',version:1,exportedAt:new Date().toISOString(),data:{done:state.done,notes:state.notes,last:state.last||1}};
    const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `scriba-backup-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    markBackupSnapshot();
    backupStatus('Backup preparado. Guarde o arquivo em um local seguro.');
  } catch { backupStatus('Não foi possível gerar o backup neste navegador.'); }
}
async function restoreBackup(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    if (file.size > BACKUP_MAX_BYTES) throw new Error('O arquivo é grande demais para ser restaurado.');
    let raw; try { raw = JSON.parse(await file.text()); } catch { throw new Error('Não foi possível ler o arquivo. Escolha um backup válido do Scriba.'); }
    const restored = backupData(raw);
    if (!confirm('Restaurar este backup substituirá todas as anotações e o progresso deste navegador. Deseja continuar?')) { backupStatus('Restauração cancelada. Seus dados não foram alterados.'); return; }
    try { localStorage.setItem(key, JSON.stringify(restored)); } catch { throw new Error('Não foi possível salvar os dados neste navegador. Nenhuma alteração foi feita.'); }
    state = restored; selected = restored.last; month = dates[selected-1].m;
    markBackupSnapshot(); render(); backupStatus('Backup restaurado. Suas anotações e seu progresso estão disponíveis neste navegador.');
  } catch (err) { backupStatus(err.message || 'Não foi possível restaurar o backup.'); }
  finally { input.value = ''; }
}
document.addEventListener('click', e => {
  if (e.target.closest('#backup-export')) exportBackup();
  if (e.target.closest('#backup-restore')) document.querySelector('#backup-file').click();
});
document.addEventListener('change', e => { if (e.target.id === 'backup-file') restoreBackup(e.target); });
