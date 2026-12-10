export interface IFirebaseClientConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly storageBucket: string;
  readonly messagingSenderId: string;
  readonly appId: string;
  readonly firestoreDatabaseId: string;
}

export type FirebaseConfigSource = 'secrets_env' | 'unconfigured';

export interface IResolvedFirebaseConfig {
  readonly config: IFirebaseClientConfig;
  readonly isConfigured: boolean;
  readonly source: FirebaseConfigSource;
}

// Non-secret mapping for projects whose Firestore instance uses a named database rather than '(default)'.
const PROVISIONED_NAMED_DATABASES: Readonly<Record<string, string>> = {
  'gen-lang-client-0373945504': 'ai-studio-metrom1symulator-9751f3d3-0a8e-42a6-8b25-1398cc3d4ebe',
};

function cleanNonEmpty(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Resolves Firebase Web Client configuration strictly from environment variables / AI Studio Secrets.
 * Zero credentials or API keys are ever stored in source files.
 */
export function resolveFirebaseClientConfig(
  envOverrides?: Partial<IFirebaseClientConfig> | null,
): IResolvedFirebaseConfig {
  const apiKey = cleanNonEmpty(envOverrides?.apiKey);
  const authDomain = cleanNonEmpty(envOverrides?.authDomain);
  const projectId = cleanNonEmpty(envOverrides?.projectId);
  const storageBucket = cleanNonEmpty(envOverrides?.storageBucket);
  const messagingSenderId = cleanNonEmpty(envOverrides?.messagingSenderId);
  const appId = cleanNonEmpty(envOverrides?.appId);
  const rawDatabaseId = cleanNonEmpty(envOverrides?.firestoreDatabaseId);

  const provisionedNamedDb = PROVISIONED_NAMED_DATABASES[projectId] ?? '';
  const firestoreDatabaseId =
    rawDatabaseId.length > 0 && !(provisionedNamedDb && rawDatabaseId === '(default)')
      ? rawDatabaseId
      : provisionedNamedDb;

  const isConfigured = apiKey.length > 0 && projectId.length > 0 && appId.length > 0;

  return {
    config: {
      apiKey,
      authDomain,
      projectId,
      storageBucket,
      messagingSenderId,
      appId,
      firestoreDatabaseId,
    },
    isConfigured,
    source: isConfigured ? 'secrets_env' : 'unconfigured',
  };
}
