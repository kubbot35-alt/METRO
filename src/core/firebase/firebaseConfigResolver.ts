export interface IFirebaseClientConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly storageBucket: string;
  readonly messagingSenderId: string;
  readonly appId: string;
  readonly firestoreDatabaseId: string;
}

export type FirebaseConfigSource = 'secrets_env' | 'applet_config' | 'hybrid';

export interface IResolvedFirebaseConfig {
  readonly config: IFirebaseClientConfig;
  readonly source: FirebaseConfigSource;
  readonly overriddenKeysCount: number;
}

const REQUIRED_KEYS: readonly (keyof IFirebaseClientConfig)[] = [
  'apiKey',
  'authDomain',
  'projectId',
  'storageBucket',
  'messagingSenderId',
  'appId',
  'firestoreDatabaseId',
];

function cleanNonEmpty(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Resolves public Firebase client configuration by preferring values injected
 * from AI Studio Secrets / `.env` over the provisioned `firebase-applet-config.json`.
 * Never reads or returns private server secrets.
 */
export function resolveFirebaseClientConfig(
  fallbackConfig: Partial<IFirebaseClientConfig>,
  envOverrides?: Partial<IFirebaseClientConfig> | null,
): IResolvedFirebaseConfig {
  let overriddenKeysCount = 0;

  const pick = (key: keyof IFirebaseClientConfig): string => {
    const fromEnv = cleanNonEmpty(envOverrides?.[key]);
    if (fromEnv.length > 0) {
      overriddenKeysCount += 1;
      return fromEnv;
    }
    return cleanNonEmpty(fallbackConfig[key]);
  };

  const config: IFirebaseClientConfig = {
    apiKey: pick('apiKey'),
    authDomain: pick('authDomain'),
    projectId: pick('projectId'),
    storageBucket: pick('storageBucket'),
    messagingSenderId: pick('messagingSenderId'),
    appId: pick('appId'),
    firestoreDatabaseId: pick('firestoreDatabaseId'),
  };

  const source: FirebaseConfigSource =
    overriddenKeysCount === 0
      ? 'applet_config'
      : overriddenKeysCount >= REQUIRED_KEYS.length
        ? 'secrets_env'
        : 'hybrid';

  return {
    config,
    source,
    overriddenKeysCount,
  };
}
