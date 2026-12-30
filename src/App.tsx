import { useState } from 'react';
import { setUI, useUI } from './store/game';
import { TitleScreen } from './ui/TitleScreen';
import { GameScreen } from './ui/GameScreen';
import { BattleScreen } from './ui/BattleScreen';
import { DiceOverlay } from './ui/DiceOverlay';
import { HelpSheet } from './ui/Help';
import { SettingsModal } from './ui/SettingsModal';
import { AttackModal, EndingModal, EventModal, ReportModal, SceneModal } from './ui/Modals';

export function App() {
  const ui = useUI();
  const [settings, setSettings] = useState(false);
  const g = ui.game;
  return (
    <div className="stage">
      <div className="phone">
        {!g ? <TitleScreen onSettings={() => setSettings(true)} />
          : g.battle ? <BattleScreen key={g.battle.id} onSettings={() => setSettings(true)} />
            : <GameScreen onSettings={() => setSettings(true)} />}
        {g && !g.battle && (ui.report ? <ReportModal report={ui.report} />
          : ui.scene ? <SceneModal key={ui.scene.log} scene={ui.scene} />
          : g.ending ? <EndingModal />
            : g.pendingAttack ? <AttackModal />
              : g.pendingEvent ? <EventModal /> : null)}
        {ui.help && <HelpSheet onClose={() => setUI({ help: false })} />}
        {settings && <SettingsModal onClose={() => setSettings(false)} />}
        {ui.dice && <DiceOverlay key={`${ui.dice.d1}${ui.dice.d2}${ui.dice.reason}`} dice={ui.dice} />}
        <div className="toast-wrap" role="status" aria-live="polite">{ui.toast && <div className="toast" key={ui.toast.id}>{ui.toast.text}</div>}</div>
      </div>
    </div>
  );
}
