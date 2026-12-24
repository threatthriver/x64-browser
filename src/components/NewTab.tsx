import { ARC_SPACES, useSettingsStore } from '../stores/useSettingsStore';

export function NewTab() {
  const { settings } = useSettingsStore();
  const urlParams = new URLSearchParams(window.location.search);
  const spaceParam = urlParams.get('space');
  const activeSpaceId =
    spaceParam === 'personal' || spaceParam === 'work' || spaceParam === 'build'
      ? spaceParam
      : settings.activeSpaceId;

  const activeSpace =
    ARC_SPACES.find((s) => s.id === activeSpaceId) || ARC_SPACES[0];
  const bg = settings.spaceTints?.[activeSpace.id] || activeSpace.bgGradient;

  return (
    <div
      className="w-screen h-screen transition-colors duration-500"
      style={{ background: bg }}
    />
  );
}
