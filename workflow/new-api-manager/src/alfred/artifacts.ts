import type { ScriptFilter } from 'alfred-types';
import type { ArtifactData } from '../api/artifacts.ts';

const typeLabels: Record<string, string> = { video: 'Video', audio: 'Audio', image: 'Image', file: 'File' };

export function artifactFeedback(data: ArtifactData): ScriptFilter {
  const artifacts = data.artifacts.map((artifact) => ({
    key: artifact.key,
    title: `${typeLabels[artifact.type] ?? artifact.type} · ${artifact.key}`,
    mimeType: artifact.mime_type,
    url: artifact.content_url,
  }));
  if (data.legacy_content_url && !artifacts.some((artifact) => artifact.url === data.legacy_content_url)) {
    artifacts.push({ key: 'legacy-video', title: 'Video', mimeType: 'video/mp4', url: data.legacy_content_url });
  }
  for (const [index, clip] of (data.legacy_audio_clips ?? []).entries()) {
    if (artifacts.some((artifact) => artifact.url === clip.audio_url)) continue;
    artifacts.push({ key: `legacy-audio-${index + 1}`, title: clip.title || `Audio · ${index + 1}`, mimeType: undefined, url: clip.audio_url });
  }
  if (!artifacts.length) {
    return {
      cache: { seconds: 0 },
      items: [{ title: 'No artifacts available', subtitle: 'The task may be unfinished or its results were not retained.', valid: false }],
    };
  }
  return {
    skipknowledge: true,
    cache: { seconds: 0 },
    items: artifacts.map((artifact) => ({
      uid: `artifact-${data.task_id}-${artifact.key}`,
      title: artifact.title,
      subtitle: [artifact.mimeType, 'Press Return to open'].filter(Boolean).join(' · '),
      arg: artifact.url,
      quicklookurl: artifact.url,
    })),
  };
}
