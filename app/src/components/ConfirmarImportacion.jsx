// Importar reemplaza todo: antes se ve cuánto hay y cuánto trae el archivo.
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { comparacionDeImportacion } from '../lib/importar-datos.js';
import './confirmar-importacion.css';

export default function ConfirmarImportacion({ nombre, actuales, nuevos, conEquipo, onCerrar, onConfirmar }) {
  return (
    <ConfirmActionDialog
      title="Importar datos"
      subtitle={nombre ?? undefined}
      eyebrow="Se reemplaza todo"
      tone="destructive"
      confirmLabel="Reemplazar los datos"
      cuerpo={(
        <table className="importacion-tabla">
          <thead><tr><td /><th scope="col">Ahora</th><th scope="col">En el archivo</th></tr></thead>
          <tbody>
            {comparacionDeImportacion(actuales, nuevos).map(({ label, ahora, archivo }) => (
              <tr key={label}><th scope="row">{label}</th><td>{ahora}</td><td>{archivo}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      onClose={onCerrar}
      onConfirm={onConfirmar}
    >
      {conEquipo ? 'Queda solo lo que trae el archivo, para todo el equipo.' : 'Queda solo lo que trae el archivo.'}
    </ConfirmActionDialog>
  );
}
