(() => {
  const form = document.getElementById('urlForm');
  const menuToggle = document.getElementById('menuToggle');
  const primaryNav = document.getElementById('primaryNav');
  const uiModeToggle = document.getElementById('uiModeToggle');
  let recentLinks = [];

  if (uiModeToggle) {
    let mode = 'classic';
    try {
      mode = localStorage.getItem('gilink-ui-mode') === 'modern' ? 'modern' : 'classic';
    } catch (error) {
      console.warn('GI LINK could not read the saved interface preference.', error);
    }

    const applyMode = () => {
      document.body.dataset.uiMode = mode;
      uiModeToggle.textContent = mode === 'classic' ? 'Classic UI' : 'Modern UI';
      uiModeToggle.setAttribute('aria-pressed', String(mode === 'classic'));
      uiModeToggle.setAttribute(
        'aria-label',
        `Switch to ${mode === 'classic' ? 'modern' : 'classic'} interface`,
      );
    };

    applyMode();
    uiModeToggle.addEventListener('click', () => {
      mode = mode === 'classic' ? 'modern' : 'classic';
      applyMode();
      try {
        localStorage.setItem('gilink-ui-mode', mode);
      } catch (error) {
        console.warn('GI LINK could not save the interface preference.', error);
      }
    });
  }

  if (menuToggle && primaryNav) {
    menuToggle.addEventListener('click', () => {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!expanded));
      menuToggle.setAttribute('aria-label', expanded ? 'Open menu' : 'Close menu');
      primaryNav.classList.toggle('is-open', !expanded);
    });
    primaryNav.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('a, button')) {
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.setAttribute('aria-label', 'Open menu');
        primaryNav.classList.remove('is-open');
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.setAttribute('aria-label', 'Open menu');
        primaryNav.classList.remove('is-open');
        menuToggle.focus();
      }
    });
  }

  if (form) {
    const urlInput = document.getElementById('urlInput');
    const urlControl = document.getElementById('urlControl');
    const pasteButton = document.getElementById('pasteBtn');
    const fetchButton = document.getElementById('fetchBtn');
    const formError = document.getElementById('formError');
    const mediaCard = document.getElementById('mediaCard');
    const mediaTitle = document.getElementById('mediaTitle');
    const mediaPlatform = document.getElementById('mediaPlatform');
    const mediaByline = document.getElementById('mediaByline');
    const mediaThumb = document.getElementById('mediaThumb');
    const thumbnailFallback = document.getElementById('thumbnailFallback');
    const formatPresets = document.getElementById('formatPresets');
    const formatCount = document.getElementById('formatCount');
    const errorCard = document.getElementById('errorCard');
    const errorMessage = document.getElementById('errorMessage');
    const downloadStatus = document.getElementById('downloadStatus');
    let downloadFrame;
    const useNativeDownload = Boolean(navigator.userAgentData?.mobile)
      || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    const setFormError = (message) => {
      formError.textContent = message;
      formError.hidden = !message;
      urlControl.classList.toggle('invalid', Boolean(message));
      urlInput.setAttribute('aria-invalid', String(Boolean(message)));
    };

    const setLoading = (loading) => {
      fetchButton.disabled = loading;
      fetchButton.classList.toggle('is-loading', loading);
      fetchButton.setAttribute('aria-busy', String(loading));
    };

    const showError = (message) => {
      errorMessage.textContent = message;
      errorCard.hidden = false;
    };

    const renderHistory = () => {
      const historyModal = document.getElementById('historyModal');
      const historyList = document.getElementById('historyList');
      if (!historyModal || !historyList) return;
      historyList.replaceChildren();
      if (!recentLinks.length) {
        const empty = document.createElement('p');
        empty.className = 'history-empty';
        empty.textContent = 'Links you check will appear here until you close or refresh this page.';
        historyList.append(empty);
        return;
      }
      recentLinks.forEach((item) => {
        const button = document.createElement('button');
        button.className = 'history-item';
        button.type = 'button';
        const title = document.createElement('strong');
        title.textContent = item.title;
        const detail = document.createElement('span');
        detail.textContent = `${item.platform} · ${item.url}`;
        button.append(title, detail);
        button.addEventListener('click', () => {
          urlInput.value = item.url;
          historyModal.close();
          form.requestSubmit();
        });
        historyList.append(button);
      });
    };

    const rememberLink = (item) => {
      recentLinks = [item, ...recentLinks.filter((entry) => entry.url !== item.url)].slice(0, 10);
      renderHistory();
    };

    const buildFormatButton = (preset, url, info = null) => {
      const button = document.createElement('button');
      const isAudio = preset.is_audio === true || preset.type === 'audio' || preset.ext === 'mp3';
      button.className = `format-button ${isAudio ? 'is-audio' : 'is-video'}`;
      button.type = 'button';
      const main = document.createElement('span');
      main.className = 'format-main';
      const icon = document.createElement('span');
      icon.className = 'format-icon';
      icon.textContent = isAudio ? 'AUDIO' : 'VIDEO';
      const name = document.createElement('span');
      name.className = 'format-name';
      name.textContent = preset.name || preset.quality || (isAudio ? 'Audio' : 'Video');
      main.append(icon, name);

      const detail = document.createElement('span');
      detail.className = 'format-info';
      const extension = preset.ext?.toUpperCase();
      const sizeLabel = preset.size && preset.size !== 'Unknown size' ? preset.size : '';
      if (extension) {
        const extensionBadge = document.createElement('span');
        extensionBadge.className = 'format-extension';
        extensionBadge.textContent = extension;
        detail.append(extensionBadge);
      }
      if (sizeLabel) {
        const size = document.createElement('span');
        size.className = 'format-size';
        size.textContent = sizeLabel;
        detail.append(size);
      }
      const arrow = document.createElement('span');
      arrow.className = 'format-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↓';
      button.append(main, detail, arrow);
      const accessibleDetails = [extension, sizeLabel].filter(Boolean);
      button.setAttribute(
        'aria-label',
        `Download ${name.textContent}${accessibleDetails.length ? `, ${accessibleDetails.join(', ')}` : ''}`,
      );
      button.addEventListener('click', () => {
        if (
          preset.id === 'playlist_mp3_merged' &&
          Array.isArray(info?.playlist_tracks) &&
          info.playlist_tracks.length > 0
        ) {
          downloadPlaylistTrackByTrack(info.playlist_tracks, info.title || 'Playlist', button);
        } else {
          downloadMedia(url, preset.id, isAudio, button);
        }
      });
      return button;
    };

    const setDownloadStatus = (message, failed = false, retryUrl = '') => {
      downloadStatus.replaceChildren(document.createTextNode(message));
      if (retryUrl) {
        const retryLink = document.createElement('a');
        retryLink.className = 'download-retry';
        retryLink.href = retryUrl;
        retryLink.download = '';
        retryLink.textContent = 'Tap here to retry';
        downloadStatus.append(' ', retryLink);
      }
      downloadStatus.classList.toggle('is-error', failed);
      downloadStatus.hidden = !message;
    };

    const getDownloadFrame = () => {
      if (downloadFrame) return downloadFrame;
      downloadFrame = document.createElement('iframe');
      downloadFrame.title = 'Media download';
      downloadFrame.hidden = true;
      downloadFrame.addEventListener('load', () => {
        if (downloadFrame.dataset.downloadStarted !== 'true') return;
        try {
          const responseDocument = downloadFrame.contentDocument;
          if (!responseDocument?.contentType.includes('application/json')) return;
          downloadFrame.dataset.downloadStarted = 'false';
          const payload = JSON.parse(responseDocument.body.textContent || '{}');
          const message = payload.detail || payload.error;
          if (message) setDownloadStatus(message, true);
        } catch (error) {
          console.warn('GI LINK could not read the download error response.', error);
        }
      });
      document.body.append(downloadFrame);
      return downloadFrame;
    };

    const downloadPlaylistTrackByTrack = async (tracks, playlistTitle, button) => {
      button.disabled = true;
      const chunks = [];
      let skipped = 0;

      try {
        for (let i = 0; i < tracks.length; i += 1) {
          const track = tracks[i];
          setDownloadStatus(
            `Downloading track ${i + 1} / ${tracks.length}: ${track.title || 'Track'}…`,
          );
          const query = new URLSearchParams({
            url: track.url,
            format_spec: 'playlist_track_mp3',
            is_audio: 'true',
          });
          try {
            const resp = await fetch(`/api/download?${query}`);
            if (!resp.ok) {
              skipped += 1;
              continue;
            }
            const buf = await resp.arrayBuffer();
            if (buf.byteLength > 0) {
              chunks.push(buf);
            } else {
              skipped += 1;
            }
          } catch {
            skipped += 1;
          }
        }

        if (!chunks.length) {
          setDownloadStatus('Could not download any tracks from this playlist.', true);
          return;
        }

        setDownloadStatus(`Merging ${chunks.length} tracks into one MP3 file…`);
        const mergedBlob = new Blob(chunks, { type: 'audio/mpeg' });
        const cleanTitle = (playlistTitle || 'Playlist')
          .replace(/\s*\(\d+\s*tracks?\)\s*$/i, '')
          .replace(/[^\w\s.-]/g, '_')
          .trim()
          .replace(/\s+/g, '_')
          .slice(0, 60) || 'Playlist';
        const blobUrl = URL.createObjectURL(mergedBlob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `${cleanTitle}_Playlist.mp3`;
        link.hidden = true;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        setDownloadStatus(
          `Done! Merged ${chunks.length} tracks into one MP3${skipped ? ` (${skipped} unavailable skipped)` : ''}.`,
        );
      } finally {
        button.disabled = false;
      }
    };

    const downloadMedia = (url, formatSpec, isAudio, button) => {
      button.disabled = true;
      const query = new URLSearchParams({
        url,
        format_spec: formatSpec,
        is_audio: String(isAudio),
      });
      const downloadUrl = `/api/download?${query}`;
      const statusMessage =
        formatSpec === 'playlist_mp3_merged'
          ? 'Downloading & merging all playlist tracks into one MP3… Please wait (this may take a few minutes).'
          : 'Starting download… If it does not appear, check Downloads or retry here.';
      setDownloadStatus(
        statusMessage,
        false,
        downloadUrl,
      );
      if (useNativeDownload) {
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = '';
        link.hidden = true;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => { button.disabled = false; }, 5000);
      } else {
        const frame = getDownloadFrame();
        frame.dataset.downloadStarted = 'true';
        frame.src = downloadUrl;
        window.setTimeout(() => { button.disabled = false; }, 1500);
      }
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      setFormError('');
      errorCard.hidden = true;
      mediaCard.hidden = true;
      setDownloadStatus('');
      const url = urlInput.value.trim();
      try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
          throw new Error('Enter a complete link beginning with http:// or https://.');
        }
      } catch {
        setFormError('Enter a valid link beginning with http:// or https://.');
        urlInput.focus();
        return;
      }

      setLoading(true);
      try {
        const response = await fetch('/api/info', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || 'This link could not be checked. Try another public link.');
        }

        const info = result.data;
        mediaTitle.textContent = info.title || 'Untitled media';
        mediaPlatform.textContent = info.platform || 'Media';
        mediaByline.textContent = [info.uploader, info.duration].filter(Boolean).join(' · ');
        mediaThumb.hidden = true;
        thumbnailFallback.hidden = false;
        mediaThumb.removeAttribute('src');
        if (info.thumbnail) {
          try {
            const thumbnailUrl = new URL(info.thumbnail);
            if (['http:', 'https:'].includes(thumbnailUrl.protocol)) {
              mediaThumb.onload = () => {
                mediaThumb.hidden = false;
                thumbnailFallback.hidden = true;
              };
              mediaThumb.onerror = () => {
                mediaThumb.hidden = true;
                thumbnailFallback.hidden = false;
              };
              mediaThumb.src = thumbnailUrl.href;
            }
          } catch {
            // Invalid thumbnail URLs are omitted; media metadata remains available.
          }
        }
        const presets = Array.isArray(info.presets) ? info.presets : [];
        formatPresets.replaceChildren(...presets.map((preset) => buildFormatButton(preset, url, info)));
        formatCount.textContent = presets.length ? `${presets.length} ${presets.length === 1 ? 'option' : 'options'}` : '';
        if (!presets.length) {
          const empty = document.createElement('p');
          empty.className = 'history-empty';
          empty.textContent = 'No downloadable formats were found for this link.';
          formatPresets.append(empty);
        }
        rememberLink({ url, title: info.title || 'Untitled media', platform: info.platform || 'Media' });
        mediaCard.hidden = false;
        mediaCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (error) {
        showError(error instanceof Error ? error.message : 'This link could not be checked. Try another public link.');
      } finally {
        setLoading(false);
      }
    });

    urlInput.addEventListener('input', () => {
      if (!formError.hidden) setFormError('');
    });

    pasteButton.addEventListener('click', async () => {
      if (!navigator.clipboard?.readText) {
        setFormError('Clipboard access is unavailable in this browser. Paste the link into the field.');
        urlInput.focus();
        return;
      }
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          urlInput.value = text.trim();
          setFormError('');
          urlInput.focus();
        }
      } catch {
        setFormError('Clipboard access was denied. Paste the link into the field.');
        urlInput.focus();
      }
    });

    document.getElementById('historyBtn')?.addEventListener('click', () => {
      const modal = document.getElementById('historyModal');
      if (!modal) return;
      renderHistory();
      modal.showModal();
      document.getElementById('closeHistoryBtn')?.focus();
    });
    document.getElementById('closeHistoryBtn')?.addEventListener('click', () => {
      document.getElementById('historyModal').close();
    });
    document.querySelector('[data-history-close]')?.addEventListener('click', () => {
      document.getElementById('historyModal').close();
    });
    document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
      recentLinks = [];
      renderHistory();
    });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((error) => {
        console.warn('GI LINK offline support could not be enabled.', error);
      });
    });
  }
})();
