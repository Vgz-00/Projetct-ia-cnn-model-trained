const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/bmp"
]);

const els = {
  health: document.querySelector("[data-health]"),
  form: document.getElementById("upload-form"),
  fileInput: document.getElementById("image-input"),
  dropzone: document.getElementById("dropzone"),
  browseButton: document.getElementById("browse-button"),
  clearButton: document.getElementById("clear-button"),
  analyzeButton: document.getElementById("analyze-button"),
  fileInfo: document.querySelector("[data-file-info]"),
  uploadMessage: document.querySelector("[data-upload-message]"),
  previewFrame: document.querySelector("[data-preview-frame]"),
  previewImage: document.querySelector("[data-preview-image]"),
  emptyState: document.querySelector("[data-empty-state]"),
  resultStatus: document.querySelector("[data-result-status]"),
  predictedClass: document.querySelector("[data-predicted-class]"),
  predictedIndex: document.querySelector("[data-predicted-index]"),
  confidence: document.querySelector("[data-confidence]"),
  confidenceFill: document.querySelector("[data-confidence-fill]"),
  topPredictions: document.querySelector("[data-top-predictions]"),
  statusBox: document.querySelector("[data-status-box]"),
  statusMessage: document.querySelector("[data-status-message]")
};

let currentFile = null;
let currentPreviewUrl = null;
let lastResult = null;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatPercent(value) {
  const percent = Math.max(0, Math.min(100, value));
  return `${percent.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })}%`;
}

function formatLabel(label, fallback = "Sem nome") {
  if (label === null || label === undefined) {
    return fallback;
  }

  const text = String(label).trim();
  return text ? text.replace(/_/g, " ") : fallback;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function setBadge(el, state, text) {
  el.classList.remove("neutral", "loading", "success", "error");
  el.classList.add(state);
  el.textContent = text;
}

function setStatusBox(state, text) {
  els.statusBox.classList.remove("is-loading", "is-success", "is-error");
  if (state) {
    els.statusBox.classList.add(`is-${state}`);
  }
  els.statusMessage.textContent = text;
}

function setProcessing(isProcessing) {
  els.analyzeButton.disabled = isProcessing || !currentFile;
  els.browseButton.disabled = isProcessing;
  els.clearButton.disabled = isProcessing;
  els.fileInput.disabled = isProcessing;

  if (isProcessing) {
    setBadge(els.resultStatus, "loading", "Analisando");
    setStatusBox("loading", "Enviando a imagem para o modelo...");
    els.uploadMessage.textContent = "Aguarde, a imagem esta sendo processada.";
  } else {
    els.analyzeButton.disabled = !currentFile;
    els.browseButton.disabled = false;
    els.clearButton.disabled = false;
    els.fileInput.disabled = false;
  }
}

function clearPreviewUrl() {
  if (currentPreviewUrl) {
    URL.revokeObjectURL(currentPreviewUrl);
    currentPreviewUrl = null;
  }
}

function renderEmptyPredictions() {
  els.topPredictions.innerHTML = `
    <div class="empty-state">
      <svg class="empty-icon" aria-hidden="true"><use href="#icon-alert"></use></svg>
      <p>As tres melhores previsoes vao aparecer aqui.</p>
    </div>
  `;
}

function resetResultView() {
  lastResult = null;
  setBadge(els.resultStatus, "neutral", "Aguardando imagem");
  els.predictedClass.textContent = "Sem analise ainda";
  els.predictedIndex.textContent = "Envie uma imagem para receber o resultado.";
  els.confidence.textContent = "--";
  els.confidenceFill.style.width = "0%";
  renderEmptyPredictions();
  setStatusBox(null, "Pronto para analisar.");
}

function resetSelection() {
  currentFile = null;
  clearPreviewUrl();
  els.fileInput.value = "";
  els.previewImage.hidden = true;
  els.previewImage.removeAttribute("src");
  els.emptyState.hidden = false;
  els.fileInfo.textContent = "Nenhum arquivo selecionado.";
  els.analyzeButton.disabled = true;
  els.uploadMessage.textContent = "Escolha uma imagem para iniciar.";
  els.dropzone.classList.remove("is-dragover");
  resetResultView();
}

function showPreview(file) {
  clearPreviewUrl();
  currentPreviewUrl = URL.createObjectURL(file);
  els.previewImage.src = currentPreviewUrl;
  els.previewImage.hidden = false;
  els.emptyState.hidden = true;
}

function selectFile(file) {
  if (!file) {
    resetSelection();
    return;
  }

  if (!allowedMimeTypes.has(file.type)) {
    resetSelection();
    setBadge(els.resultStatus, "error", "Arquivo invalido");
    setStatusBox("error", "Envie uma imagem JPEG, PNG, WEBP ou BMP.");
    els.uploadMessage.textContent = "O arquivo escolhido nao e aceito pelo modelo.";
    return;
  }

  currentFile = file;
  showPreview(file);
  resetResultView();

  els.fileInfo.textContent = `${file.name} - ${formatBytes(file.size)}`;
  els.uploadMessage.textContent = "Imagem pronta para analise.";
  els.analyzeButton.disabled = false;
  setBadge(els.resultStatus, "neutral", "Aguardando analise");
  setStatusBox(null, "Clique em analisar para enviar a imagem ao modelo.");
}

function renderPredictionList(items) {
  if (!Array.isArray(items) || items.length === 0) {
    renderEmptyPredictions();
    return;
  }

  els.topPredictions.innerHTML = items.map((item, index) => {
    const confidence = Math.max(0, Math.min(100, Number(item.confidence) * 100 || 0));
    const label = escapeHtml(formatLabel(item.class, `Classe ${index + 1}`));

    return `
      <div class="prediction-row">
        <div class="prediction-topline">
          <div class="prediction-label">${index + 1}. ${label}</div>
          <div class="prediction-score">${formatPercent(confidence)}</div>
        </div>
        <div class="prediction-bar" aria-hidden="true">
          <span style="width:${confidence.toFixed(1)}%"></span>
        </div>
      </div>
    `;
  }).join("");
}

function renderResult(result) {
  lastResult = result;

  const confidenceValue = Number(result.confidence) || 0;
  const confidencePercent = Math.max(0, Math.min(100, confidenceValue * 100));

  els.predictedClass.textContent = formatLabel(result.predictedClass, "Classe sem nome");
  els.predictedIndex.textContent = `Indice previsto: ${result.predictedIndex}`;
  els.confidence.textContent = formatPercent(confidencePercent);
  els.confidenceFill.style.width = `${confidencePercent.toFixed(1)}%`;
  renderPredictionList(result.topPredictions);

  setBadge(els.resultStatus, "success", "Analise concluida");
  setStatusBox("success", "A imagem foi processada com sucesso.");
  els.uploadMessage.textContent = "Resultado atualizado no painel ao lado.";
}

async function loadHealth() {
  try {
    const response = await fetch("/health");
    const data = await response.json();

    if (!response.ok || !data.ok) {
      throw new Error("Servidor indisponivel.");
    }

    const classCount = Array.isArray(data.classes) ? data.classes.length : 0;
    const statusText = data.ready ? `Modelo pronto${classCount ? ` - ${classCount} classes` : ""}` : "Modelo carregando";
    els.health.textContent = statusText;
  } catch (error) {
    els.health.textContent = "Sem resposta";
  }
}

function wireEvents() {
  els.browseButton.addEventListener("click", () => {
    if (!els.fileInput.disabled) {
      els.fileInput.click();
    }
  });

  els.clearButton.addEventListener("click", () => {
    resetSelection();
  });

  els.fileInput.addEventListener("change", (event) => {
    selectFile(event.target.files && event.target.files[0]);
  });

  els.dropzone.addEventListener("dragenter", (event) => {
    event.preventDefault();
    if (!els.fileInput.disabled) {
      els.dropzone.classList.add("is-dragover");
    }
  });

  els.dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    if (!els.fileInput.disabled) {
      els.dropzone.classList.add("is-dragover");
    }
  });

  els.dropzone.addEventListener("dragleave", (event) => {
    event.preventDefault();
    els.dropzone.classList.remove("is-dragover");
  });

  els.dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    els.dropzone.classList.remove("is-dragover");

    if (els.fileInput.disabled) {
      return;
    }

    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    selectFile(file);
  });

  els.form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentFile) {
      setBadge(els.resultStatus, "error", "Nenhuma imagem");
      setStatusBox("error", "Escolha uma imagem antes de analisar.");
      return;
    }

    const formData = new FormData();
    formData.append("image", currentFile);

    setProcessing(true);

    try {
      const response = await fetch("/infer", {
        method: "POST",
        body: formData
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Nao foi possivel analisar a imagem.");
      }

      renderResult(data);
    } catch (error) {
      setBadge(els.resultStatus, "error", "Erro na analise");
      setStatusBox("error", error.message || "Falha ao enviar a imagem.");
      els.uploadMessage.textContent = "A analise nao foi concluida.";
    } finally {
      setProcessing(false);
      els.browseButton.disabled = false;
      els.clearButton.disabled = false;
      els.fileInput.disabled = false;
    }
  });
}

function init() {
  resetResultView();
  resetSelection();
  wireEvents();
  loadHealth();
}

init();
