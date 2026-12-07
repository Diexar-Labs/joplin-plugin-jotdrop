// One file URL decides whether this board view can load Joplin resource paths.
// Covers created while it loads wait for the same result.
export function createCoverFilePolicy(probe) {
  let filePathsWork = null;
  let pendingProbe = null;

  return {
    async route(url) {
      if (!url) return 'fallback';
      if (!url.startsWith('file:')) return 'direct';
      if (filePathsWork === null) {
        if (!pendingProbe) {
          pendingProbe = Promise.resolve().then(() => probe(url)).then(
            () => { filePathsWork = true; },
            () => { filePathsWork = false; },
          );
        }
        await pendingProbe;
      }
      return filePathsWork ? 'file' : 'fallback';
    },
    failed(url) {
      if (url?.startsWith('file:')) filePathsWork = false;
    },
  };
}
