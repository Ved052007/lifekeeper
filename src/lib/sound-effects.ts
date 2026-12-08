export enum SoundEffect {
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
  NOTIFICATION = 'NOTIFICATION',
  FILE_DROP = 'FILE_DROP',
  FOLDER_DELETE = 'FOLDER_DELETE',
}

export function useSoundEffects() {
  return {
    play: (_effect: SoundEffect) => {
      // No-op safe sound player in browser
    },
    enabled: false,
    setEnabled: (_enabled: boolean) => {},
  };
}
