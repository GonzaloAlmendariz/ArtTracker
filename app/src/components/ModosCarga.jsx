import { useNavigate } from 'react-router-dom';
import { ViewSwitch } from './ui.jsx';

// Vistas por rol (16 dic, A3): Carga es un solo lugar con tres modos. Cada
// modo conserva su ruta de siempre, así los enlaces viejos siguen sirviendo.
const MODOS = [
  { id: 'carga-actual', label: 'Esta semana' },
  { id: 'proyeccion-carga', label: 'Próximas semanas' },
  { id: 'disponibilidad', label: 'Disponibilidad' },
];

export default function ModosCarga({ actual }) {
  const navigate = useNavigate();
  return <ViewSwitch value={actual} onChange={(id) => navigate(`/equipo/${id}`)} options={MODOS} label="Vista de la carga" />;
}
