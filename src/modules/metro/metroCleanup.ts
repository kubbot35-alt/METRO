import {
  abortAllManagedWtpRequests,
  cancelBrowserSpeechSynthesis,
  coreAssetRegistry,
  safeExitPointerLock,
  sharedAudioBus,
} from '../../core';

export function cleanupMetroRuntime(): void {
  safeExitPointerLock();
  cancelBrowserSpeechSynthesis();
  sharedAudioBus.stopAllAudioAndSpeech();
  abortAllManagedWtpRequests();
  coreAssetRegistry.disposeModule('metro');
  if (typeof document !== 'undefined') {
    document.body.dataset.state = 'hub';
  }
}
