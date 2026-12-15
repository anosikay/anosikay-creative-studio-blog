(function () {
  const form = document.getElementById('postEditorForm');
  const titleInput = document.getElementById('postTitleInput');
  const editor = document.getElementById('richBodyEditor');
  const hiddenContent = document.getElementById('hiddenContentInput');
  const charCounter = document.getElementById('editorCharCounter');
  const blockFormatSelect = document.getElementById('blockFormatSelect');

  const stockSearchInput = document.getElementById('stockPhotoSearch');
  const stockPhotoGrid = document.getElementById('stockPhotoGrid');
  const stockSearchStatus = document.getElementById('stockSearchStatus');
  const selectedPhotoUrl = document.getElementById('selectedPhotoUrl');
  const selectedPhotoCredit = document.getElementById('selectedPhotoCredit');

  const coverPreviewImg = document.getElementById('coverPreviewImg');
  const coverPreviewPlaceholder = document.getElementById('coverPreviewPlaceholder');
  const coverFileInput = document.getElementById('coverFileInput');
  const browseFilesBtn = document.getElementById('browseFilesBtn');
  const coverDropzone = document.getElementById('coverDropzone');
  const selectedFileName = document.getElementById('selectedFileName');

  const inlinePopover = document.getElementById('editorInlinePopover');
  const popoverLinkFields = document.getElementById('popoverLinkFields');
  const popoverImageFields = document.getElementById('popoverImageFields');
  const popoverEmbedFields = document.getElementById('popoverEmbedFields');
  const popoverFeedback = document.getElementById('popoverFeedback');
  const popoverCancelBtn = document.getElementById('popoverCancelBtn');
  const popoverApplyBtn = document.getElementById('popoverApplyBtn');

  const popoverLinkUrl = document.getElementById('popoverLinkUrl');
  const popoverLinkText = document.getElementById('popoverLinkText');
  const popoverImageFile = document.getElementById('popoverImageFile');
  const popoverImageUrl = document.getElementById('popoverImageUrl');
  const popoverImageAlt = document.getElementById('popoverImageAlt');
  const popoverEmbedUrl = document.getElementById('popoverEmbedUrl');

  let activePopoverMode = null;
  let savedRange = null;

  function setPopoverFeedback(msg) {
    if (popoverFeedback) popoverFeedback.textContent = msg || '';
  }

  function escapeAttr(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function setCoverPreview(url) {
    if (!coverPreviewImg) return;
    if (url) {
      coverPreviewImg.src = url;
      coverPreviewImg.hidden = false;
      if (coverPreviewPlaceholder) coverPreviewPlaceholder.hidden = true;
    } else {
      coverPreviewImg.src = '';
      coverPreviewImg.hidden = true;
      if (coverPreviewPlaceholder) coverPreviewPlaceholder.hidden = false;
    }
  }

  function bindStockThumbClicks() {
    if (!stockPhotoGrid) return;
    stockPhotoGrid.querySelectorAll('.stock-thumb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        stockPhotoGrid
          .querySelectorAll('.stock-thumb-btn')
          .forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');

        const fullUrl = btn.dataset.url || '';
        const credit = btn.dataset.credit || '';
        if (selectedPhotoUrl) selectedPhotoUrl.value = fullUrl;
        if (selectedPhotoCredit) selectedPhotoCredit.value = credit;
        if (coverFileInput) coverFileInput.value = '';
        if (selectedFileName) selectedFileName.textContent = '';

        setCoverPreview(fullUrl);
      });
    });
  }

  bindStockThumbClicks();

  let searchTimeout = null;
  if (stockSearchInput && stockPhotoGrid) {
    stockSearchInput.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      const query = stockSearchInput.value.trim();

      if (!query) {
        if (stockSearchStatus) stockSearchStatus.textContent = '';
        return;
      }

      searchTimeout = setTimeout(async () => {
        if (stockSearchStatus) stockSearchStatus.textContent = 'Searching photos...';
        try {
          const res = await fetch(`/studio/api/photos?q=${encodeURIComponent(query)}`);
          const data = await res.json();

          if (!res.ok || !Array.isArray(data.photos)) {
            if (stockSearchStatus) {
              stockSearchStatus.textContent =
                data.error || "Couldn't load stock photos right now.";
            }
            return;
          }

          if (data.photos.length === 0) {
            if (stockSearchStatus) stockSearchStatus.textContent = 'No stock photos found.';
            return;
          }

          if (stockSearchStatus) stockSearchStatus.textContent = '';
          stockPhotoGrid.innerHTML = data.photos
            .slice(0, 6)
            .map(
              (photo) => `
              <button
                type="button"
                class="stock-thumb-btn"
                data-url="${escapeAttr(photo.full)}"
                data-credit="${escapeAttr(photo.photographer)}"
              >
                <img src="${escapeAttr(photo.thumb)}" alt="${escapeAttr(photo.alt)}" />
              </button>
            `
            )
            .join('');

          bindStockThumbClicks();
        } catch (err) {
          if (stockSearchStatus) {
            stockSearchStatus.textContent =
              "Couldn't load stock photos right now. You can still upload from your device.";
          }
        }
      }, 350);
    });
  }

  // File upload trigger & preview
  if (browseFilesBtn && coverFileInput) {
    browseFilesBtn.addEventListener('click', () => coverFileInput.click());
  }

  function handleUploadedFile(file) {
    if (!file) return;
    if (selectedFileName) selectedFileName.textContent = file.name;
    if (selectedPhotoUrl) selectedPhotoUrl.value = '';
    if (selectedPhotoCredit) selectedPhotoCredit.value = '';
    if (stockPhotoGrid) {
      stockPhotoGrid
        .querySelectorAll('.stock-thumb-btn')
        .forEach((b) => b.classList.remove('selected'));
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target && typeof e.target.result === 'string') {
        setCoverPreview(e.target.result);
      }
    };
    reader.readAsDataURL(file);
  }

  if (coverFileInput) {
    coverFileInput.addEventListener('change', () => {
      if (coverFileInput.files && coverFileInput.files[0]) {
        handleUploadedFile(coverFileInput.files[0]);
      }
    });
  }

  if (coverDropzone && coverFileInput) {
    coverDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      coverDropzone.classList.add('drag-over');
    });

    coverDropzone.addEventListener('dragleave', () => {
      coverDropzone.classList.remove('drag-over');
    });

    coverDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      coverDropzone.classList.remove('drag-over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        const dt = new DataTransfer();
        dt.items.add(e.dataTransfer.files[0]);
        coverFileInput.files = dt.files;
        handleUploadedFile(e.dataTransfer.files[0]);
      }
    });
  }

  // Category pill active toggle
  document.querySelectorAll('.cat-radio-pill input[type="radio"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      document
        .querySelectorAll('.cat-radio-pill')
        .forEach((pill) => pill.classList.remove('selected'));
      const parentPill = radio.closest('.cat-radio-pill');
      if (parentPill) parentPill.classList.add('selected');
    });
  });

  // Rich-text toolbar commands & counter
  function updateCounter() {
    if (!editor || !charCounter) return;
    const text = (editor.innerText || '').trim();
    charCounter.textContent = `${text.length.toLocaleString()} / 2,000`;
  }

  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editor && editor.contains(sel.anchorNode)) {
      savedRange = sel.getRangeAt(0).cloneRange();
    } else {
      savedRange = null;
    }
  }

  function insertHtmlAtCursor(html) {
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();

    if (savedRange && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRange);
    }

    if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const temp = document.createElement('div');
      temp.innerHTML = html;
      const frag = document.createDocumentFragment();
      let lastNode = null;
      while (temp.firstChild) {
        lastNode = frag.appendChild(temp.firstChild);
      }
      range.insertNode(frag);

      if (lastNode) {
        const afterRange = document.createRange();
        afterRange.setStartAfter(lastNode);
        afterRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(afterRange);
        savedRange = afterRange.cloneRange();
      }
    } else {
      editor.insertAdjacentHTML('beforeend', html);
    }

    updateCounter();
  }

  function openInlinePopover(mode) {
    if (!inlinePopover) return;
    saveSelection();
    activePopoverMode = mode;
    setPopoverFeedback('');

    if (popoverLinkFields) popoverLinkFields.hidden = mode !== 'link';
    if (popoverImageFields) popoverImageFields.hidden = mode !== 'image';
    if (popoverEmbedFields) popoverEmbedFields.hidden = mode !== 'embed';

    if (popoverLinkUrl) popoverLinkUrl.value = '';
    if (popoverLinkText) popoverLinkText.value = '';
    if (popoverImageFile) popoverImageFile.value = '';
    if (popoverImageUrl) popoverImageUrl.value = '';
    if (popoverImageAlt) popoverImageAlt.value = '';
    if (popoverEmbedUrl) popoverEmbedUrl.value = '';

    inlinePopover.hidden = false;
  }

  function closeInlinePopover() {
    if (inlinePopover) inlinePopover.hidden = true;
    setPopoverFeedback('');
    activePopoverMode = null;
  }

  document.querySelectorAll('.rt-btn[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editor) return;
      editor.focus();
      const cmd = btn.dataset.cmd;
      const val = btn.dataset.value || null;
      document.execCommand(cmd, false, val);
      updateCounter();
    });
  });

  if (blockFormatSelect && editor) {
    blockFormatSelect.addEventListener('change', () => {
      editor.focus();
      document.execCommand('formatBlock', false, blockFormatSelect.value);
      updateCounter();
    });
  }

  const insertQuoteBtn = document.getElementById('insertQuoteBtn');
  if (insertQuoteBtn && editor) {
    insertQuoteBtn.addEventListener('click', () => {
      editor.focus();
      document.execCommand('formatBlock', false, 'BLOCKQUOTE');
      updateCounter();
    });
  }

  const insertCodeBtn = document.getElementById('insertCodeBtn');
  if (insertCodeBtn && editor) {
    insertCodeBtn.addEventListener('click', () => {
      editor.focus();
      document.execCommand('formatBlock', false, 'PRE');
      updateCounter();
    });
  }

  const insertLinkBtn = document.getElementById('insertLinkBtn');
  if (insertLinkBtn) {
    insertLinkBtn.addEventListener('click', () => openInlinePopover('link'));
  }

  const insertImageBtn = document.getElementById('insertImageBtn');
  if (insertImageBtn) {
    insertImageBtn.addEventListener('click', () => openInlinePopover('image'));
  }

  const insertEmbedBtn = document.getElementById('insertEmbedBtn');
  if (insertEmbedBtn) {
    insertEmbedBtn.addEventListener('click', () => openInlinePopover('embed'));
  }

  if (popoverCancelBtn) {
    popoverCancelBtn.addEventListener('click', closeInlinePopover);
  }

  if (popoverApplyBtn) {
    popoverApplyBtn.addEventListener('click', async () => {
      if (!activePopoverMode || !editor) return;
      setPopoverFeedback('');

      try {
        if (activePopoverMode === 'link') {
          const url = (popoverLinkUrl?.value || '').trim();
          const label = (popoverLinkText?.value || '').trim() || url;
          if (!url) {
            setPopoverFeedback('Please enter a link URL.');
            return;
          }
          insertHtmlAtCursor(
            `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeAttr(label)}</a>`
          );
          closeInlinePopover();
          return;
        }

        if (activePopoverMode === 'image') {
          const altText = (popoverImageAlt?.value || '').trim() || 'Inline image';
          let finalSrc = (popoverImageUrl?.value || '').trim();
          const file = popoverImageFile?.files?.[0];

          if (file) {
            setPopoverFeedback('Uploading image...');
            const fd = new FormData();
            fd.append('image', file);
            const res = await fetch('/studio/api/upload-image', {
              method: 'POST',
              body: fd,
            });
            const data = await res.json();
            if (!res.ok || !data.url) {
              setPopoverFeedback(data.error || 'Could not upload inline image.');
              return;
            }
            finalSrc = data.url;
          }

          if (!finalSrc) {
            setPopoverFeedback('Select a file from your device or paste an image URL.');
            return;
          }

          insertHtmlAtCursor(
            `<figure class="inline-media-block" contenteditable="false"><img src="${escapeAttr(finalSrc)}" alt="${escapeAttr(altText)}" /><div class="inline-media-controls"><button type="button" class="inline-ctrl-btn" data-inline-action="replace">Replace</button><button type="button" class="inline-ctrl-btn" data-inline-action="alt">Alt text</button><button type="button" class="inline-ctrl-btn" data-inline-action="layout">Layout &#9662;</button><button type="button" class="inline-ctrl-delete" data-inline-action="remove" title="Remove image">&#128465;</button></div><figcaption class="inline-media-caption" contenteditable="true">${escapeAttr(altText)}</figcaption></figure><p><br /></p>`
          );
          closeInlinePopover();
          return;
        }

        if (activePopoverMode === 'embed') {
          const url = (popoverEmbedUrl?.value || '').trim();
          if (!url) {
            setPopoverFeedback('Please enter an embed or article URL.');
            return;
          }
          insertHtmlAtCursor(
            `<p><a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeAttr(url)}</a></p>`
          );
          closeInlinePopover();
        }
      } catch (err) {
        console.error('Popover insert error:', err);
        setPopoverFeedback('Something went wrong while inserting.');
      }
    });
  }

  const insertTableBtn = document.getElementById('insertTableBtn');
  if (insertTableBtn && editor) {
    insertTableBtn.addEventListener('click', () => {
      editor.focus();
      document.execCommand(
        'insertHTML',
        false,
        `<table class="editor-table"><thead><tr><th>Column 1</th><th>Column 2</th></tr></thead><tbody><tr><td>Cell 1</td><td>Cell 2</td></tr></tbody></table><p><br /></p>`
      );
      updateCounter();
    });
  }

  const insertDividerBtn = document.getElementById('insertDividerBtn');
  if (insertDividerBtn && editor) {
    insertDividerBtn.addEventListener('click', () => {
      editor.focus();
      document.execCommand('insertHTML', false, '<hr /><p><br /></p>');
      updateCounter();
    });
  }

  // Inline image control actions
  if (editor) {
    editor.addEventListener('click', (e) => {
      const ctrl = e.target.closest('[data-inline-action]');
      if (!ctrl) return;
      const action = ctrl.dataset.inlineAction;
      const block = ctrl.closest('.inline-media-block');
      const img = block ? block.querySelector('img') : null;

      if (action === 'remove' && block) {
        block.remove();
        updateCounter();
      } else if (action === 'alt' && img) {
        const nextAlt = window.prompt('Edit alt text:', img.alt || '');
        if (nextAlt !== null) img.alt = nextAlt;
      } else if (action === 'replace' && img) {
        const nextUrl = window.prompt('Enter new image URL:', img.src || '');
        if (nextUrl) img.src = nextUrl;
      } else if (action === 'layout' && block) {
        block.classList.toggle('wide-layout');
      }
    });

    editor.addEventListener('input', updateCounter);
  }

  updateCounter();

  // Sync rich text HTML into hidden input before submit
  if (form && editor && hiddenContent) {
    form.addEventListener('submit', (e) => {
      const html = editor.innerHTML.trim();
      const plain = (editor.innerText || '').trim();
      const titleVal = titleInput ? titleInput.value.trim() : '';

      if (!titleVal || !plain) {
        e.preventDefault();
        window.alert('Please enter both a Post Title and Body Content.');
        return;
      }

      hiddenContent.value = html;
    });
  }
})();