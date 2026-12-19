import { type App, TFile, requestUrl } from 'obsidian';
import { NoteRepository } from '../../../src/adapters/repositories/note-repository';
import { AIService } from '../../../src/core/application/services/ai-service';
import { GrokProvider } from '../../../src/adapters/llm/grok-provider';
import { AI_PROVIDERS } from '../../../src/core/domain/constants/model-configs';

jest.mock('obsidian', () => ({
  TFile: class {},
  normalizePath: (path: string) => path,
  requestUrl: jest.fn(),
}), { virtual: true });

test('one backlink scan preserves external sources, order and per-call freshness', async () => {
  const files = Array.from({ length: 200 }, (_, i) =>
    Object.assign(new TFile(), { path: i + '.md', basename: String(i) }));
  files.push(Object.assign(new TFile(), { path: 'Archive/old.md', basename: 'old' }));
  const links = Object.fromEntries(files.map(f => [f.path, { '0.md': 2 }]));
  let scans = 0;
  const repo = new NoteRepository({
    vault: {
      getMarkdownFiles: () => files, read: async () => 'body',
      getAbstractFileByPath: (path: string) => files.find(f => f.path === path),
    },
    metadataCache: { getFileCache: () => null, get resolvedLinks() { scans++; return links; } },
  } as unknown as App);
  const notes = await repo.getAllNotes({ excludeFolders: ['Archive'] });
  expect(notes).toHaveLength(200);
  expect(notes[0].metadata.backlinks).toEqual(files.map(f => f.basename));
  expect(notes[1].metadata.backlinks).toEqual([]);
  expect(scans).toBe(1);
  delete links['0.md'];
  expect((await repo.getAllNotes({ excludeFolders: ['Archive'] }))[0].metadata.backlinks).toHaveLength(200);
  expect(scans).toBe(2);
});

test('stale Grok selection falls back, and clearing the key stops generation', async () => {
  const settings = {
    provider: 'grok' as const, models: { grok: 'retired' },
    apiKeys: { grok: 'fixture' }, enabled: true,
  };
  const service = new AIService(settings);
  service.registerProvider('grok', new GrokProvider());
  const send = jest.mocked(requestUrl);
  send.mockResolvedValue({
    json: { choices: [{ message: { content: 'ok' } }] },
    status: 200, text: '', headers: {}, arrayBuffer: new ArrayBuffer(0),
  });
  expect((await service.simpleGenerate('hello')).content).toBe('ok');
  const request = send.mock.calls[0][0];
  expect(typeof request === 'object' && JSON.parse(String(request.body)).model).toBe(AI_PROVIDERS.grok.defaultModel);
  service.updateSettings({ ...settings, enabled: false });
  expect((await service.simpleGenerate('hello')).success).toBe(false);
  expect((await service.analyzeDependencies('hello', [])).success).toBe(false);
  service.updateSettings({ ...settings, apiKeys: {} });
  expect(service.isAvailable()).toBe(false);
  expect((await service.simpleGenerate('hello')).success).toBe(false);
  expect(send).toHaveBeenCalledTimes(1);
});
