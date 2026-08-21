import { useState } from 'react';
import { AI_ROSTER, sanitizeName, DEFAULT_NAME } from './profile.js';
import type { ClientSettings } from './app-settings.js';

export interface SettingsProps {
  settings: ClientSettings;
  onChange: (next: ClientSettings) => void;
  onResetCoaching: () => void;
  onResetAll: () => void;
  onBack: () => void;
}

const DIFFICULTIES = ['guided', 'recommended', 'competitive'] as const;

export function Settings({ settings, onChange, onResetCoaching, onResetAll, onBack }: SettingsProps) {
  const [name, setName] = useState(settings.profile.displayName);
  const [confirmReset, setConfirmReset] = useState(false);

  const applyName = () => {
    const cleaned = sanitizeName(name);
    onChange({ ...settings, profile: { ...settings.profile, displayName: cleaned } });
    return cleaned;
  };

  return (
    <div className="settings">
      <div className="settings-title">Settings</div>

      <section className="settings-section">
        <div className="settings-section-label">Profile</div>
        <label htmlFor="settings-name">Display name</label>
        <div className="settings-name-row">
          <input
            id="settings-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => applyName()}
            placeholder={DEFAULT_NAME}
          />
          <button className="settings-mini" onClick={() => applyName()}>
            Save
          </button>
        </div>

        <div className="settings-section-label">Preferred opponent</div>
        <div role="radiogroup" aria-label="Settings opponent">
          {AI_ROSTER.map((ai) => {
            const checked = settings.profile.aiId === ai.id;
            return (
              <button
                key={ai.id}
                type="button"
                role="radio"
                aria-checked={checked}
                className={`settings-opponent ${checked ? 'selected' : ''}`}
                onClick={() => onChange({ ...settings, profile: { ...settings.profile, aiId: ai.id } })}
              >
                {ai.name} <span className="opponent-epithet">{ai.epithet}</span>
              </button>
            );
          })}
        </div>

        <div className="settings-section-label">Difficulty</div>
        <div className="difficulty-row" role="radiogroup" aria-label="Settings difficulty">
          {DIFFICULTIES.map((d) => {
            const checked = settings.profile.difficulty === d;
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={checked}
                className={`difficulty-option ${checked ? 'selected' : ''}`}
                onClick={() => onChange({ ...settings, profile: { ...settings.profile, difficulty: d } })}
              >
                {d.charAt(0).toUpperCase() + d.slice(1)}
              </button>
            );
          })}
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-label">Audio</div>
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={settings.sound.muted}
            onChange={(e) => onChange({ ...settings, sound: { muted: e.target.checked } })}
          />
          Mute sound
        </label>
      </section>

      <section className="settings-section">
        <div className="settings-section-label">Motion</div>
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={settings.accessibility.reducedMotion}
            onChange={(e) => onChange({ ...settings, accessibility: { reducedMotion: e.target.checked } })}
          />
          Reduce motion
        </label>
      </section>

      <section className="settings-section">
        <div className="settings-section-label">Data</div>
        <div className="settings-data-actions">
          <button className="settings-mini" onClick={onResetCoaching}>
            Reset coaching tips
          </button>
          <button className="settings-mini danger" onClick={() => setConfirmReset(true)}>
            Clear all local data
          </button>
        </div>
        {confirmReset && (
          <div className="settings-confirm">
            <p>This clears your profile and settings on this device. Continue?</p>
            <div className="settings-confirm-row">
              <button className="settings-mini danger" onClick={onResetAll}>
                Confirm clear
              </button>
              <button className="settings-mini" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <button className="settings-back" onClick={onBack}>
        Back
      </button>
    </div>
  );
}