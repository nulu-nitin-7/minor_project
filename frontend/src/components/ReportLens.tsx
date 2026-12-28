/**
 * What MedLens does, shown rather than described: hold the lens over a line of a
 * sample report and read what it says. Works with a pointer, touch or keyboard.
 * The 3D code is loaded separately, and a still picture stands in without WebGL.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { SAMPLE_ROWS, STATUS_TEXT } from '../three/sampleReport';
import type { LensScene } from '../three/lensScene';
import still from '../assets/medlens-report.webp';

const STATUS_CLASS = { in: 'text-normal', high: 'text-high', low: 'text-low' } as const;

const ReportLens: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<LensScene | null>(null);
  const darkRef = useRef(theme === 'dark');
  const [row, setRow] = useState(1);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    let observer: ResizeObserver | null = null;
    // A browser can take the graphics context away; show the still picture if it does.
    const lost = () => setReady(false);
    canvas.addEventListener('webglcontextlost', lost);
    import('../three/lensScene')
      .then(({ createLensScene }) => {
        if (!active) return;
        const scene = createLensScene(canvas, {
          dark: darkRef.current,
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onRow: setRow,
        });
        sceneRef.current = scene;
        observer = new ResizeObserver(() => scene.resize());
        observer.observe(canvas);
        setReady(true);
      })
      .catch(() => {
        /* No WebGL here: the still picture stays in place. */
      });
    return () => {
      active = false;
      canvas.removeEventListener('webglcontextlost', lost);
      observer?.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    darkRef.current = theme === 'dark';
    sceneRef.current?.setDark(theme === 'dark');
  }, [theme]);

  const current = SAMPLE_ROWS[row]!;

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="relative min-h-72 flex-1">
        {!ready && <img src={still} alt="" className="absolute inset-0 h-full w-full object-contain" />}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            sceneRef.current?.point(
              ((event.clientX - box.left) / box.width) * 2 - 1,
              -(((event.clientY - box.top) / box.height) * 2 - 1)
            );
          }}
        />
      </div>

      <div className="rounded-3xl bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pick a line of the sample report">
          {SAMPLE_ROWS.map((r, i) => (
            <button
              key={r.test}
              type="button"
              aria-pressed={i === row}
              onClick={() => {
                setRow(i);
                sceneRef.current?.focusRow(i);
              }}
              className={`pressable cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold ${
                i === row ? 'bg-primary text-on-primary' : 'bg-sunken text-ink-soft hover:bg-primary-soft'
              }`}
            >
              {r.test}
            </button>
          ))}
        </div>
        <div className="mt-4 min-h-[5.5rem] sm:min-h-0">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="tabular text-2xl font-semibold text-ink">
              {current.value} <span className="text-sm font-normal text-muted">{current.unit}</span>
            </span>
            <span className={`text-sm font-semibold ${STATUS_CLASS[current.status]}`}>{STATUS_TEXT[current.status]}</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">{current.plain}</p>
        </div>
      </div>
    </div>
  );
};

export default ReportLens;
