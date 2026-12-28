/** Which answers matter most to a health check's model, and what it learned from. */
import React from 'react';
import type { HealthCheck } from '../services/checksApi';
import { Panel, PanelHeader } from './ui';

const ModelFacts: React.FC<{ check: HealthCheck; className?: string }> = ({ check, className = '' }) => {
  const { model, influence } = check;
  const top = influence.slice(0, 6);
  const strongest = top[0]?.points ?? 1;
  return (
    <Panel as="section" className={`@container ${className}`}>
      <PanelHeader title="The model behind it" />
      <div className="space-y-6 px-5 pb-6 sm:px-7 sm:pb-7">
        <p className="max-w-[70ch] text-sm text-ink-soft">
          {model.algorithm}, trained on the answers of {model.trainedOn.toLocaleString('en-IN')} people. Data:{' '}
          <a href={model.source.link} target="_blank" rel="noreferrer" className="link">
            {model.source.title}
          </a>{' '}
          ({model.source.licence}).
        </p>
        <div>
          <h3 className="text-base">What matters most to it</h3>
          <p className="text-xs text-muted">How many points each answer moves the score on average.</p>
          <ul className="mt-3 grid gap-x-12 gap-y-3 @2xl:grid-cols-2">
            {top.map(({ key, name, points }) => (
              <li key={key} className="text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-ink">{name}</span>
                  <span className="tabular font-semibold text-ink">{points.toFixed(1)}</span>
                </div>
                <div className="mt-1 h-2" aria-hidden="true">
                  <div className="h-full rounded-r-sm bg-primary" style={{ width: `${(points / strongest) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
};

export default ModelFacts;
