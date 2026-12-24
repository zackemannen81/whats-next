const $ = (selector) => document.querySelector(selector);
const elements = {
  intro: $('#intro-view'),
  story: $('#story-view'),
  character: $('#character-input'),
  setting: $('#setting-input'),
  startForm: $('#start-form'),
  startError: $('#start-error'),
  setupNote: $('#setup-note'),
  topRestart: $('#top-restart'),
  storyRestart: $('#story-restart'),
  title: $('#story-title'),
  scene: $('#scene-text'),
  sceneNumber: $('#scene-number'),
  choices: $('#choices'),
  customForm: $('#custom-form'),
  customIdea: $('#custom-idea'),
  storyError: $('#story-error'),
  image: $('#scene-image'),
  imagePlaceholder: $('#image-placeholder'),
  imageError: $('#illustration-error'),
  retryImage: $('#retry-image'),
  loading: $('#loading-veil'),
  loadingTitle: $('#loading-title'),
  loadingCaption: $('#loading-caption')
};

const state = {
  character: '',
  setting: '',
  title: '',
  characterAppearance: '',
  continuitySummary: '',
  history: [],
  currentScene: null,
  lastDirection: '',
  busy: false
};

async function fetchJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('Servern svarade på ett oväntat sätt. Försök igen.');
  }
  if (!response.ok) throw new Error(result.error || 'Något gick fel. Försök igen.');
  return result;
}

function setLoading(visible, mode = 'scene') {
  elements.loading.hidden = !visible;
  state.busy = visible;
  if (!visible) return;
  const messages = mode === 'illustration'
    ? ['Målar om scenen …', 'Letar fram rätt färger …', 'Lägger sista penseldraget …']
    : ['Bläddrar fram en ny värld …', 'Låter berättelsen ta form …', 'Målar upp nästa ögonblick …'];
  let index = 0;
  elements.loadingTitle.textContent = messages[0];
  elements.loadingCaption.textContent = mode === 'illustration' ? 'Illustrationen växer fram.' : 'En saga håller på att ta form.';
  window.clearInterval(setLoading.timer);
  setLoading.timer = window.setInterval(() => {
    index = (index + 1) % messages.length;
    elements.loadingTitle.textContent = messages[index];
  }, 2600);
}

function statePayload() {
  return {
    title: state.title,
    characterAppearance: state.characterAppearance,
    continuitySummary: state.continuitySummary,
    history: state.history.slice(-10)
  };
}

function displayError(container, message, retry) {
  container.replaceChildren(document.createTextNode(message + ' '));
  if (retry) {
    const button = document.createElement('button');
    button.className = 'retry-story-button';
    button.type = 'button';
    button.textContent = 'Försök igen ↗';
    button.addEventListener('click', retry, { once: true });
    container.append(button);
  }
  container.hidden = false;
}

function hideStoryError() {
  elements.storyError.replaceChildren();
  elements.storyError.hidden = true;
}

function updateImage(scene) {
  elements.imageError.hidden = true;
  if (scene.illustration) {
    elements.image.src = scene.illustration;
    elements.image.alt = `Illustration: ${state.title}. ${scene.illustrationDescription || scene.scene}`;
    elements.image.hidden = false;
    elements.imagePlaceholder.hidden = true;
  } else {
    elements.image.removeAttribute('src');
    elements.image.hidden = true;
    elements.imagePlaceholder.hidden = false;
    elements.imageError.hidden = false;
  }
}

function renderChoices(choices) {
  elements.choices.replaceChildren();
  const letters = ['a', 'b', 'c'];
  choices.forEach((choice, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice-button';
    const letter = document.createElement('span');
    letter.className = 'choice-letter';
    letter.textContent = letters[index];
    const label = document.createElement('span');
    label.textContent = choice.label;
    const arrow = document.createElement('span');
    arrow.className = 'choice-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    button.append(letter, label, arrow);
    button.addEventListener('click', () => continueStory(choice.label));
    elements.choices.append(button);
  });
}

function renderScene(scene) {
  state.currentScene = scene;
  state.title = scene.title;
  state.characterAppearance = scene.characterAppearance;
  state.continuitySummary = scene.continuitySummary;
  elements.title.textContent = scene.title;
  elements.scene.textContent = scene.scene;
  elements.sceneNumber.textContent = `SIDA ${String(state.history.length + 1).padStart(2, '0')}`;
  renderChoices(scene.choices);
  updateImage(scene);
  hideStoryError();
  elements.intro.hidden = true;
  elements.story.hidden = false;
  elements.topRestart.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function requestScene(payload, isOpening) {
  setLoading(true, 'scene');
  hideStoryError();
  if (isOpening) elements.startError.hidden = true;
  try {
    const scene = await fetchJson('/api/story', payload);
    state.lastDirection = payload.direction || 'Öppningsscen';
    elements.customIdea.value = '';
    renderScene(scene);
  } catch (error) {
    if (isOpening) {
      displayError(elements.startError, error.message, () => elements.startForm.requestSubmit());
    } else {
      displayError(elements.storyError, error.message, () => requestScene(payload, false));
    }
  } finally {
    window.clearInterval(setLoading.timer);
    setLoading(false);
  }
}

async function beginStory(event) {
  event.preventDefault();
  if (state.busy) return;
  state.character = elements.character.value.trim();
  state.setting = elements.setting.value.trim();
  state.title = '';
  state.characterAppearance = '';
  state.continuitySummary = '';
  state.history = [];
  state.currentScene = null;
  const payload = {
    character: state.character,
    setting: state.setting,
    direction: '',
    state: statePayload()
  };
  await requestScene(payload, true);
}

async function continueStory(direction) {
  if (state.busy || !state.currentScene) return;
  const idea = direction.trim();
  if (!idea || idea.length > 300) return;
  state.history.push({ direction: state.lastDirection, scene: state.currentScene.scene });
  state.history = state.history.slice(-10);
  const payload = {
    character: state.character,
    setting: state.setting,
    direction: idea,
    state: statePayload()
  };
  await requestScene(payload, false);
}

async function retryIllustration() {
  if (state.busy || !state.currentScene) return;
  setLoading(true, 'illustration');
  elements.retryImage.disabled = true;
  try {
    const result = await fetchJson('/api/illustration', {
      character: state.character,
      setting: state.setting,
      characterAppearance: state.characterAppearance,
      continuitySummary: state.continuitySummary,
      scene: state.currentScene.scene,
      illustrationDescription: state.currentScene.illustrationDescription
    });
    state.currentScene.illustration = result.illustration;
    updateImage(state.currentScene);
  } catch (error) {
    const label = elements.imageError.querySelector('span');
    if (label) label.textContent = error.message;
  } finally {
    window.clearInterval(setLoading.timer);
    setLoading(false);
    elements.retryImage.disabled = false;
  }
}

function restart() {
  if (state.busy) return;
  state.character = '';
  state.setting = '';
  state.title = '';
  state.characterAppearance = '';
  state.continuitySummary = '';
  state.history = [];
  state.currentScene = null;
  state.lastDirection = '';
  elements.startForm.reset();
  elements.customIdea.value = '';
  elements.startError.replaceChildren();
  elements.startError.hidden = true;
  hideStoryError();
  elements.story.hidden = true;
  elements.intro.hidden = false;
  elements.topRestart.hidden = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

elements.startForm.addEventListener('submit', beginStory);
elements.customForm.addEventListener('submit', (event) => {
  event.preventDefault();
  continueStory(elements.customIdea.value);
});
elements.storyRestart.addEventListener('click', restart);
elements.topRestart.addEventListener('click', restart);
elements.retryImage.addEventListener('click', retryIllustration);

document.querySelectorAll('.starter-chip').forEach((button) => {
  button.addEventListener('click', () => {
    elements.character.value = button.dataset.character;
    elements.setting.value = button.dataset.setting;
    elements.character.focus();
  });
});

fetch('/api/health')
  .then((response) => response.json())
  .then((health) => { elements.setupNote.hidden = Boolean(health.ready); })
  .catch(() => { elements.setupNote.hidden = false; });
