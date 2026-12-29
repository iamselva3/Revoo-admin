import { useEffect, useState } from 'react';
import { apiClient } from '../../api/client';

function evidencePath(source: string) {
  try {
    const path = new URL(source, 'https://local.invalid').pathname;
    if (/^\/api\/v1\/evidence\/(requests|payments)\/[a-z0-9_-]+\.(jpg|jpeg|png|gif|webp|avif)$/i.test(path)) {
      return path.slice('/api/v1'.length);
    }
    if (/^\/uploads\/(requests|payments)\/[a-z0-9_-]+\.(jpg|jpeg|png|gif|webp|avif)$/i.test(path)) {
      return '/evidence/legacy' + path.slice('/uploads'.length);
    }
  } catch { /* Invalid image references have no preview. */ }
  return undefined;
}

export function EvidencePhoto({ source, label, className, imageClass }: {
  source: string; label: string; className: string; imageClass: string;
}) {
  const path = evidencePath(source);
  const [loaded, setLoaded] = useState<{ path: string; url: string }>();
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    let local: string | undefined;
    apiClient.get<Blob>(path, { responseType: 'blob', signal: abort.signal }).then(({ data }) => {
      if (abort.signal.aborted || !/^image\/(jpeg|png|gif|webp|avif)$/.test(data.type)) return;
      local = URL.createObjectURL(data);
      setLoaded({ path, url: local });
    }).catch(() => {});
    return () => { abort.abort(); if (local) URL.revokeObjectURL(local); };
  }, [path]);
  const url = path ? (loaded?.path === path ? loaded.url : undefined) : /^https:\/\//i.test(source) ? source : undefined;
  return <a href={url} target="_blank" rel="noreferrer" className={className}>
    <img src={url} alt={label} className={imageClass} />
  </a>;
}
