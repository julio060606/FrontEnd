export const stops = [
  { title: 'Entra a ChasquiFly', text: 'Encuentra el buscador en la página de inicio. Desde allí puedes planear tu viaje y comparar vuelos de LATAM, SKY Airline y JetSMART.' },
  { title: 'Indica adónde y cuándo viajas', text: 'Elige el origen, el destino y la fecha de salida. Si vas y vuelves, añade la fecha de regreso. Pulsa «Buscar vuelos».' },
  { title: 'Elige tu vuelo', text: 'Compara los horarios y precios. Cuando encuentres el vuelo que te conviene, pulsa «Ver detalles».' },
  { title: 'Continúa con la aerolínea', text: 'Pulsa «Ir al sitio de la aerolínea». La web oficial de LATAM, SKY o JetSMART se abrirá en otra pestaña. Confirma allí la ruta y la fecha.' },
  { title: 'Elige tu tarifa', text: 'Compara el equipaje incluido y las condiciones de cambio. Escoge la tarifa que se ajuste a lo que necesitas para este viaje.' },
  { title: 'Revisa tu asiento', text: 'Consulta cuánto cuesta elegir ubicación. Si quieres ahorrar y la aerolínea ofrece asignación automática, puedes continuar con esa opción.' },
  { title: 'Decide si necesitas extras', text: 'Para mantener la tarifa base, omite los servicios opcionales que no necesites. Revisa el total antes de continuar.' },
  { title: 'Completa tus datos', text: 'En la web de la aerolínea, escribe tus nombres y apellidos tal como figuran en tu documento. Comprueba el correo donde recibirás la confirmación.' },
  { title: 'Elige cómo pagar', text: 'Selecciona tu método de pago, verifica el importe y confirma la compra. Guarda el número de vuelo que aparece en tu itinerario, por ejemplo LA2010.' },
  { title: 'Sigue tu vuelo en ChasquiFly', text: 'Vuelve a «Live Tracker» con tu número de vuelo y la fecha de salida. En «Notificaciones», activa los avisos de cambios de estado, retrasos o llegada que quieras recibir.' },
] as const;

// -1 is the apron, 0…9 are the seat rows, and stops.length is the farewell.
export const exterior = -1;
export const farewell = stops.length;
export interface Journey { position: number; destination: number }
export const initialJourney: Journey = { position: exterior, destination: exterior };
export type Action = { type: 'next' | 'back' | 'replay' } | { type: 'arrive'; at: number };

export function journeyReducer(state: Journey, action: Action): Journey {
  if (action.type === 'arrive') {
    return action.at === state.destination && state.position !== action.at
      ? { position: action.at, destination: action.at } : state;
  }
  if (state.position !== state.destination) return state;
  if (action.type === 'replay') return state.position === farewell ? initialJourney : state;
  const destination = state.position + (action.type === 'next' ? 1 : -1);
  if (destination < exterior || destination > farewell) return state;
  return { ...state, destination };
}
