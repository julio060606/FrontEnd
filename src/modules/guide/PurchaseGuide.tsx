import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Button, useMediaQuery } from '@mui/material';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, MapPin, Plane, RotateCcw, Ticket } from 'lucide-react';
import { exterior, farewell, initialJourney, journeyReducer, stops } from './journey';
import type { mountScene } from './scene';
import './guide.css';

const stills = import.meta.glob<string>('./stills/*.webp', { eager: true, import: 'default' });
const stillFor = (at: number) => stills[`./stills/${at === exterior ? 'exterior' : at === farewell ? 'despedida' : 'fila-' + (at + 1)}.webp`];

export default function PurchaseGuide() {
  const [journey, dispatch] = useReducer(journeyReducer, initialJourney);
  const [mode, setMode] = useState<'loading' | 'live' | 'still'>('loading');
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountScene>>();
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { position, destination } = journey;
  const moving = position !== destination;
  const intro = position === exterior, end = position === farewell;
  const advance = useCallback(() => dispatch({ type: 'next' }), []);
  const back = () => dispatch({ type: 'back' });
  useEffect(() => {
    let active = true;
    window.scrollTo(0, 0);
    const fallback = () => {
      if (!active) return;
      engine.current?.dispose(); engine.current = undefined; setMode('still');
    };
    import('./scene').then(({ mountScene }) => {
      if (!active || !host.current) return;
      engine.current = mountScene(host.current,advance,fallback);
      setMode('live');
    }).catch(fallback);
    return () => { active = false; engine.current?.dispose(); engine.current = undefined; };
  }, [advance]);
  useEffect(() => { engine.current?.setReduced(reduced); }, [mode,reduced]);
  useEffect(() => {
    if (mode === 'loading') return;
    const arrive = () => dispatch({ type: 'arrive', at: destination });
    if (mode === 'live') engine.current?.move(destination,reduced,arrive);
    else arrive();
  }, [mode,destination,reduced]);
  const previousPosition = useRef(position);
  useEffect(() => {
    if (previousPosition.current !== position && (end || intro)) title.current?.focus({ preventScroll: true });
    previousPosition.current = position;
  }, [position,end,intro]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
      if (e.target !== document.body && !section.current?.contains(e.target as Node)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        dispatch({ type: e.key === 'ArrowRight' ? 'next' : 'back' });
      }
    }
    window.addEventListener('keydown',key);
    return () => window.removeEventListener('keydown',key);
  }, []);
  const stop = stops[position];
  const phase = intro ? 'Guía de compra' : end ? 'Recorrido completo' : position < 4 ? 'En ChasquiFly' : position < 9 ? 'En la aerolínea' : 'Live Tracker';
  const location = intro ? 'Plataforma de embarque' : end ? 'Fin del recorrido' : `Interior de cabina · Fila ${String(position + 1).padStart(2,'0')}`;
  return (
    <section className="purchase-guide" ref={section} aria-label="Guía de compra de ChasquiFly">
      <div className="guide-top">
        <span><Ticket size={18} aria-hidden="true"/> Guía de compra</span>
        <Link to="/"><ChevronLeft size={16} aria-hidden="true"/> Salir de la guía</Link>
      </div>
      <div className="guide-stage">
        <div className="guide-view" ref={host} data-scene={mode}>
          {mode !== 'live' && stillFor(position) && <img src={stillFor(position)} alt="" />}
          {mode === 'still' && !intro && !end && <button className="guide-photo-next" onClick={advance} aria-label="Avanzar por el pasillo"/>}
        </div>
        <div className="guide-shade" aria-hidden="true"/>
        <div className="guide-location" aria-hidden="true"><MapPin size={14}/> {location}</div>
        <article className={'guide-ticket' + (moving ? ' in-transit' : '')}>
          <div className="guide-ticket-top"><span><Plane size={16} aria-hidden="true"/> CHASQUIFLY</span><Ticket size={21} aria-hidden="true"/></div>
          <div className="guide-story" aria-live="polite" aria-atomic="true">
            <div className="guide-page" key={position}>
              <p className="guide-phase">{phase}</p>
              <h1 ref={title} tabIndex={-1}>{intro ? <>Tu pasaje,<br/><em>paso a paso.</em></> : end ? '¡Buen viaje!' : stop.title}</h1>
              <p className="guide-copy">{intro ? 'Sube a bordo y descubre cómo elegir, comprar y seguir tu vuelo con LATAM, SKY Airline o JetSMART.' :
                end ? 'Gracias por confiar en Chasquifly, tu mejor aliado en cada vuelo!' : stop.text}</p>
            </div>
          </div>
          <div className="guide-actions">
            {end ? <>
              <Button component={Link} variant="contained" to="/flights" endIcon={<ArrowRight size={17}/>}>Buscar vuelos</Button>
              <Button component={Link} variant="outlined" to="/tracker">Abrir Live Tracker</Button>
              <button className="guide-repeat" onClick={() => dispatch({ type: 'replay' })}><RotateCcw size={15}/> Repetir el recorrido</button>
            </> : <>
              {!intro && <button type="button" className="guide-back" onClick={back} aria-disabled={moving} aria-label="Anterior" title="Anterior"><ArrowLeft size={19}/></button>}
              <Button variant="contained" onClick={event => { if (event.detail < 2) advance(); }} aria-disabled={moving} endIcon={<ArrowRight size={17}/>}>
                {intro ? 'Empezar tutorial' : position === farewell - 1 ? 'Finalizar' : 'Siguiente'}
              </Button>
            </>}
          </div>
        </article>
      </div>
      <div className="guide-progress">
        <span className="guide-counter">{end ? <Check size={16}/> : <Plane size={16}/>}
          {intro ? 'Embarque' : end ? 'Completado' : `Paso ${position + 1} de ${stops.length}`}</span>
        <div className="guide-track" role="progressbar" aria-label="Progreso del recorrido" aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={Math.min(position + 1, stops.length)}>
          {stops.map((s,i) => <i key={s.title} className={i <= position ? 'passed' : ''}/>)}
        </div>
        <span className="guide-count">{stops.length} paradas</span>
      </div>
    </section>
  );
}
