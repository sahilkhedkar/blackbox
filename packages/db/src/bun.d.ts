declare const Bun: {
  env: Record<string, string | undefined>;
  file(path: string | URL): { text(): Promise<string> };
};
